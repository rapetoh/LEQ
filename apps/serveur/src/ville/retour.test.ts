import { ScenarioSchema, type Scenario } from '@leq/domaine'
import { Hono } from 'hono'
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import type { Executeur } from '../db.js'
import {
  assemblerRetour,
  CONSIGNE_RETOUR,
  ecrireRetour,
  numeroter,
  retrouverPhrase,
  RetourVide,
  transcriptionRetour,
  type EntreeRetour,
  type EtapeDite,
  type MessageRetour,
  type RedacteurRetour,
} from './retour.js'
import { PLAFONDS, routesVille } from './routes.js'

// The retour after a spoken scene. These run on fake models: what is tested is what the server
// does with their answers (quotes checked word for word, banned shapes rewritten once, the
// verdict and the content never taken from the phone) and how the route fails.

const SCENARIO: Scenario = ScenarioSchema.parse({
  version: 1,
  accroche: 'Le voisin de Mme Fontaine veut faire taire son coq.',
  situation: 'M. Garnier a acheté la maison voisine en 2023. Tu défends Mme Fontaine.',
  decor: {
    cle: 'tribunal',
    options: {},
    distribution: [
      { personnage: 'president', place: 'president' },
      { personnage: 'toi', place: 'barre' },
    ],
  },
  etapes: [
    {
      mecanique: 'choisir',
      consigne: 'Prends les deux pièces qui gagnent ce procès.',
      manches: [
        {
          question: 'Lesquelles ?',
          nombre: 1,
          options: [
            {
              texte: 'Fernand chante depuis 2015.',
              juste: true,
              explication: 'Il était là avant.',
            },
            { texte: 'Mme Fontaine aime son coq.', juste: false, explication: 'Sans effet.' },
          ],
        },
      ],
      minimum: 1,
    },
    {
      mecanique: 'plaider',
      consigne: 'Défends Mme Fontaine. Montre que Fernand était là avant.',
      juge: 'president',
      duree_s: 90,
      pieces: [
        {
          cle: 'depuis_2015',
          titre: 'Fernand depuis 2015',
          fait: 'Fernand chante chaque matin depuis 2015.',
          poids: 'decisive',
          explication: 'Le coq était là avant les voisins.',
        },
        {
          cle: 'signatures',
          titre: 'Quatorze signatures',
          fait: 'Quatorze voisins ont signé une lettre.',
          poids: 'faible',
          explication: 'Un soutien ne compte pas en droit.',
        },
      ],
      decision: { gagnee: 'Le coq peut chanter.', perdue: 'Le coq se taira.' },
      conseil: 'Commence par la date : elle gagne le procès.',
    },
  ],
})

function etape(champs: Partial<EtapeDite> = {}): EtapeDite {
  return {
    index: 1,
    mecanique: 'plaider',
    gagnee: true,
    phrases: [
      { t: 4.2, texte: 'Monsieur le président je défends Mme Fontaine' },
      { t: 42.4, texte: "Fernand chante chaque matin depuis 2015 c'est-à-dire" },
      { t: 47, texte: 'bien avant que M. Garnier arrive' },
      { t: 70.1, texte: 'du coup quatorze voisins ont signé' },
    ],
    cites: ['depuis_2015'],
    tirage: [],
    parole_s: 61.5,
    mots_par_minute: 128,
    silences: [{ t: 55, duree: 4.1 }],
    bequilles: [{ t: 70.1, mot: 'du coup' }],
    ...champs,
  }
}

function entree(champs: Partial<EntreeRetour> = {}): EntreeRetour {
  return {
    titre: "L'affaire du coq",
    scenario: SCENARIO,
    rang: 2,
    issue: 'gagnee',
    lignes: [{ texte: 'Citée : Fernand depuis 2015', ok: true }],
    etapes: [etape()],
    noms: new Map([['president', 'Le président']]),
    ...champs,
  }
}

function moment(champs: Record<string, unknown> = {}) {
  return {
    titre: 'Tu as cité la date au bon moment',
    phrase: 2,
    citation: 'Fernand chante chaque matin depuis 2015',
    explication: "C'est la pièce qui a fait pencher le président.",
    ...champs,
  }
}

const LEVIER = { titre: 'Citer la date dès le début', conseil: 'Ouvre sur 2015 : le reste suit.' }

function brut(champs: Record<string, unknown> = {}) {
  return {
    bilan: 'Tu as gagné sur la date de 2015.',
    forces: [moment()],
    a_reprendre: [
      moment({
        titre: 'Tu as appuyé sur les signatures',
        phrase: 4,
        citation: 'quatorze voisins ont signé',
        explication: 'Un soutien ne prouve rien devant le président.',
      }),
    ],
    levier: LEVIER,
    ...champs,
  }
}

describe('retrouverPhrase', () => {
  const phrases = numeroter([etape()])

  it('numbers the phrases across the scene and keeps their step and time', () => {
    expect(phrases.map((p) => [p.numero, p.etape, p.t])).toEqual([
      [1, 1, 4.2],
      [2, 1, 42.4],
      [3, 1, 47],
      [4, 1, 70.1],
    ])
  })

  it('keeps the phrase the model named when the words are in it', () => {
    expect(retrouverPhrase('chaque matin depuis 2015', phrases, 2)?.numero).toBe(2)
  })

  it('finds the right phrase when the model named the wrong one', () => {
    expect(retrouverPhrase('quatorze voisins ont signé', phrases, 1)?.numero).toBe(4)
  })

  it('accepts words that ran over a cut between two phrases, at the first one', () => {
    expect(retrouverPhrase("c'est-à-dire bien avant que M. Garnier", phrases, null)?.t).toBe(42.4)
  })

  it('reads through accents, case, apostrophes and punctuation', () => {
    expect(retrouverPhrase('« Monsieur le Président, je défends »', phrases, 1)?.numero).toBe(1)
  })

  it('answers null for words nobody said', () => {
    expect(retrouverPhrase('le coq est malade', phrases, 2)).toBeNull()
  })
})

describe('assemblerRetour', () => {
  const phrases = numeroter([etape()])

  it('keeps a well-formed retour, with times and steps read from the phrases', () => {
    const r = assemblerRetour(brut(), phrases)
    expect(r.version).toBe(1)
    expect(r.bilan).toBe('Tu as gagné sur la date de 2015.')
    expect(r.forces).toEqual([
      {
        titre: 'Tu as cité la date au bon moment',
        citation: 'Fernand chante chaque matin depuis 2015',
        t: 42.4,
        etape: 1,
        explication: "C'est la pièce qui a fait pencher le président.",
      },
    ])
    expect(r.a_reprendre[0]?.t).toBe(70.1)
    // The app's typography: a no-break space before the colon.
    expect(r.levier).toEqual({
      titre: 'Citer la date dès le début',
      conseil: 'Ouvre sur 2015 : le reste suit.',
    })
  })

  it('drops a moment whose quote nobody said', () => {
    const r = assemblerRetour(
      brut({ forces: [moment({ citation: 'le coq est innocent', phrase: 2 })] }),
      phrases,
    )
    expect(r.forces).toEqual([])
  })

  it('drops a moment whose explanation still carries a contrastive pair', () => {
    const r = assemblerRetour(
      brut({ forces: [moment({ explication: 'Tu as cité un fait, pas un sentiment.' })] }),
      phrases,
    )
    expect(r.forces).toEqual([])
  })

  it('drops a moment that talks about itself, the transcript or the app', () => {
    const r = assemblerRetour(
      brut({
        forces: [moment({ explication: "J'ai noté que tu cites la date au bon moment." })],
        a_reprendre: [
          moment({
            titre: 'Tu as appuyé sur les signatures',
            phrase: 4,
            citation: 'quatorze voisins ont signé',
            explication: 'La transcription montre une hésitation.',
          }),
        ],
      }),
      phrases,
    )
    expect(r.forces).toEqual([])
    expect(r.a_reprendre).toEqual([])
  })

  it('sets dashes and exclamation marks in the app typography instead of dropping', () => {
    const r = assemblerRetour(brut({ bilan: 'Tu as gagné \u2014 sur la date !' }), phrases)
    expect(r.bilan).toBe('Tu as gagné, sur la date.')
  })

  it('drops the levier when it still carries a banned shape, so the written advice shows', () => {
    const r = assemblerRetour(
      brut({
        levier: { titre: 'Citer la date', conseil: "Ce n'est pas le soutien, c'est la date." },
      }),
      phrases,
    )
    expect(r.levier).toBeNull()
  })

  it('keeps two moments of each kind at most, and never the same words twice', () => {
    const r = assemblerRetour(
      brut({
        forces: [moment(), moment(), moment({ phrase: 1, citation: 'je défends Mme Fontaine' })],
      }),
      phrases,
    )
    expect(r.forces.map((f) => f.citation)).toEqual([
      'Fernand chante chaque matin depuis 2015',
      'je défends Mme Fontaine',
    ])
  })
})

describe('the transcript the model reads', () => {
  const texte = transcriptionRetour(entree(), numeroter([etape()]))

  it('carries the verdict the phone showed, its lines and the advice written for the scene', () => {
    expect(texte).toContain('Résultat affiché : gagnée.')
    expect(texte).toContain('- [réussi] Citée : Fernand depuis 2015')
    expect(texte).toContain('« Commence par la date : elle gagne le procès. »')
  })

  it('reads the pieces from the scenario, with what was cited', () => {
    expect(texte).toContain('« Fernand depuis 2015 » (décisive)')
    expect(texte).toContain('Citée.')
    expect(texte).toContain('« Quatorze signatures » (faible')
    expect(texte).toContain('Pas citée.')
    expect(texte).toContain('Le président')
  })

  it('numbers the phrases with their moment, and gives the measures with theirs', () => {
    expect(texte).toContain('[2] 0:42 : Fernand chante chaque matin depuis 2015')
    expect(texte).toContain('Silences trop longs : à 0:55 (4,1 s).')
    expect(texte).toContain('« du coup » à 1:10')
  })

  it('tells the model the verdict is not its to change', () => {
    expect(CONSIGNE_RETOUR).toContain('tu ne le discutes jamais')
    // The shared writing rules name the two dashes to ban them; the instructions above them use none.
    expect(CONSIGNE_RETOUR.split('Tu écris en français')[0]).not.toMatch(/[\u2013\u2014]/u)
  })
})

function redacteur(...reponses: Array<string | Error>) {
  const appels: MessageRetour[][] = []
  const f: RedacteurRetour = async (messages) => {
    appels.push(messages)
    const r = reponses.shift()
    if (r === undefined) throw new Error('plus de réponse')
    if (r instanceof Error) throw r
    return r
  }
  return { f, appels }
}

describe('ecrireRetour', () => {
  it('writes once when the answer is clean', async () => {
    const { f, appels } = redacteur(JSON.stringify(brut()))
    const r = await ecrireRetour(f, entree())
    expect(appels).toHaveLength(1)
    expect(r.forces).toHaveLength(1)
  })

  it('sends the answer back once when it carries a banned shape, and ships the rewrite', async () => {
    const { f, appels } = redacteur(
      JSON.stringify(brut({ bilan: 'Tu as gagné grâce aux faits, pas aux émotions.' })),
      JSON.stringify(brut({ bilan: 'Tu as gagné grâce à la date de 2015.' })),
    )
    const r = await ecrireRetour(f, entree())
    expect(appels).toHaveLength(2)
    expect(appels[1]?.at(-1)?.content).toContain('Ne touche pas aux citations')
    expect(r.bilan).toBe('Tu as gagné grâce à la date de 2015.')
  })

  it('keeps the first answer, checked, when the rewrite fails', async () => {
    const { f } = redacteur(
      JSON.stringify(brut({ bilan: 'Tu as gagné grâce aux faits, pas aux émotions.' })),
      new Error('délai dépassé'),
    )
    const r = await ecrireRetour(f, entree())
    expect(r.bilan).toBe('')
    expect(r.forces).toHaveLength(1)
  })

  it('skips the rewrite when the first answer took the whole budget', async () => {
    const { f, appels } = redacteur(
      JSON.stringify(brut({ bilan: 'Tu as gagné grâce aux faits, pas aux émotions.' })),
    )
    await ecrireRetour(f, entree(), { budgetMs: 1000 })
    expect(appels).toHaveLength(1)
  })

  it('fails when nothing survives the checks, so the phone keeps the written advice', async () => {
    const { f } = redacteur(
      JSON.stringify({
        bilan: '',
        forces: [],
        a_reprendre: [moment({ citation: 'rien de tout cela' })],
        levier: { titre: '', conseil: '' },
      }),
    )
    await expect(ecrireRetour(f, entree())).rejects.toBeInstanceOf(RetourVide)
  })

  it('never calls the model when nothing was said', async () => {
    const { f, appels } = redacteur(JSON.stringify(brut()))
    await expect(
      ecrireRetour(f, entree({ etapes: [etape({ phrases: [] })] })),
    ).rejects.toBeInstanceOf(RetourVide)
    expect(appels).toHaveLength(0)
  })
})

// ── The route ─────────────────────────────────────────────────────────────────────────────

const SCENARIO_ID = '7d0a7a9e-1d2b-4c3d-8e9f-0a1b2c3d4e5f'

function application(f: RedacteurRetour, scenario: Scenario | null = SCENARIO) {
  const requetes: string[] = []
  const db: Executeur = {
    query: vi.fn(async (texte: string) => {
      requetes.push(texte)
      if (texte.includes('from public.scenarios'))
        return { rows: scenario ? [{ titre: "L'affaire du coq", contenu: scenario }] : [] }
      if (texte.includes('from public.personnages'))
        return { rows: [{ cle: 'president', nom: 'Le président' }] }
      return { rows: [] }
    }) as unknown as Executeur['query'],
  }
  const app = new Hono()
  routesVille(app, {
    utilisateurDuJeton: async (jeton) => (jeton === 'bon' ? 'uid-1' : null),
    db,
    openai: { cle: 'test' },
    supabase: {} as SupabaseClient,
    retour: f,
  })
  return { app, requetes }
}

function corps(champs: Record<string, unknown> = {}) {
  return {
    scenario_id: SCENARIO_ID,
    rang: 2,
    issue: 'gagnee',
    lignes: [{ texte: 'Citée : Fernand depuis 2015', ok: true }],
    etapes: [
      {
        index: 1,
        mecanique: 'plaider',
        gagnee: true,
        phrases: etape().phrases,
        cites: ['depuis_2015'],
        parole_s: 61.5,
        mots_par_minute: 128,
        silences: [{ t: 55, duree: 4.1 }],
        bequilles: [{ t: 70.1, mot: 'du coup' }],
      },
    ],
    ...champs,
  }
}

function poster(app: Hono, body: unknown, jeton = 'bon') {
  return app.request('/ville/retour', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
    body: JSON.stringify(body),
  })
}

describe('POST /ville/retour', () => {
  it('answers the checked retour', async () => {
    const { f } = redacteur(JSON.stringify(brut()))
    const { app } = application(f)
    const r = await poster(app, corps())
    expect(r.status).toBe(200)
    const lu = (await r.json()) as { ok: boolean; retour: { forces: { t: number }[] } }
    expect(lu.ok).toBe(true)
    expect(lu.retour.forces[0]?.t).toBe(42.4)
  })

  it('refuses a request without a session', async () => {
    const { f } = redacteur()
    const { app } = application(f)
    expect((await poster(app, corps(), 'mauvais')).status).toBe(401)
  })

  it('refuses a step that is not the scenario’s own, or a silent one', async () => {
    const { f, appels } = redacteur()
    const { app } = application(f)
    const autre = corps({ etapes: [{ ...corps().etapes[0], mecanique: 'tenir' }] })
    expect((await poster(app, autre)).status).toBe(400)
    const silencieuse = corps({
      etapes: [{ ...corps().etapes[0], index: 0, mecanique: 'choisir' }],
    })
    expect((await poster(app, silencieuse)).status).toBe(400)
    const vide = corps({ etapes: [{ ...corps().etapes[0], phrases: [] }] })
    expect((await poster(app, vide)).status).toBe(400)
    expect((await poster(app, { ...corps(), issue: 'interrompue' })).status).toBe(400)
    expect(appels).toHaveLength(0)
  })

  it('answers 404 for a scenario the person may not read', async () => {
    const { f } = redacteur()
    const { app } = application(f, null)
    expect((await poster(app, corps())).status).toBe(404)
  })

  it('fails quietly when the model fails, so the phone keeps the written advice', async () => {
    const { f } = redacteur(new Error('OpenAI HTTP 500'))
    const { app } = application(f)
    const r = await poster(app, corps())
    expect(r.status).toBe(502)
    expect(await r.json()).toEqual({ ok: false, erreur: 'modele' })
  })

  it('holds a person to the day’s ceiling', async () => {
    const { f } = redacteur()
    const { app } = application(f)
    for (let i = 0; i < PLAFONDS.retourJour; i += 1)
      expect((await poster(app, { scenario_id: 'x' })).status).toBe(400)
    expect((await poster(app, corps())).status).toBe(429)
  })
})
