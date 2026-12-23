import type { RetourPartie } from '@leq/domaine'

import type { ResultatEtape } from '@/components/ville/etapes/commun'
import { t } from '@/i18n/fr'
import {
  demandeRetour,
  lienRetour,
  ligneBequilles,
  lignesAffichees,
  lignesMesures,
  lirePartie,
  resultatAStocker,
  resumer,
  revueDe,
} from '@/services/ville/partie'

// A play of La Ville: what its result shows, what its row keeps, what is sent for the written
// retour, and how a row is read back, the ones written before the retour included.

const NB = ' '
const NN = ' '

function plaider(champs: Partial<ResultatEtape> = {}): ResultatEtape {
  return {
    mecanique: 'plaider',
    gagnee: false,
    parlee: true,
    moments: [
      { t: 55, genre: 'blanc', detail: '4.1', effet: -1 },
      { t: 12, genre: 'bequille', detail: 'du coup', effet: -1 },
      { t: 30, genre: 'bequille', detail: 'en fait', effet: -1 },
      { t: 70, genre: 'bequille', detail: 'du coup', effet: -1 },
    ],
    lignes: [{ texte: 'Manquée : Fernand depuis 2015', ok: false, detail: 'Il était là avant.' }],
    conseil: 'Commence par la date.',
    decision: { par: 'president', texte: 'Le coq se taira.' },
    mesures: { paroleS: 61, blancs: 1, motsParMinute: 128, bequilles: 3 },
    parole: {
      phrases: [
        { t: 4.2, texte: 'je défends Mme Fontaine' },
        { t: 42.4, texte: 'quatorze voisins ont signé' },
      ],
      silences: [{ t: 55, duree: 4.1 }],
      bequilles: [{ t: 12, mot: 'du coup' }],
      paroleS: 61,
      motsParMinute: 128,
      cites: ['signatures'],
    },
    resultat: { balance: -5, citees: ['signatures'], objection: 'aucune' },
    ...champs,
  }
}

const choisir: ResultatEtape = {
  mecanique: 'choisir',
  gagnee: true,
  parlee: false,
  moments: [],
  lignes: [{ texte: '2 bonnes réponses sur 2', ok: true }],
  conseil: null,
  resultat: { justes: 2 },
}

const nom = (cle: string) => (cle === 'president' ? 'Le président' : cle)

describe('the result of a play', () => {
  it('is decided by the last judged step, with the decision and the advice it showed', () => {
    const r = resumer([choisir, plaider()], nom)
    expect(r.gagnee).toBe(false)
    expect(r.decision).toEqual({ par: 'president', nom: 'Le président', texte: 'Le coq se taira.' })
    expect(r.conseil).toBe('Commence par la date.')
    expect(r.lignes.map((l) => l.texte)).toEqual([
      '2 bonnes réponses sur 2',
      'Manquée : Fernand depuis 2015',
    ])
    expect(r.parle).toBe(true)
  })

  it('shows no advice when the scene is won', () => {
    expect(resumer([plaider({ gagnee: true, conseil: null })], nom).conseil).toBeNull()
  })

  it('says the silences past the limit and the filler words heard, in one line each kind', () => {
    const lignes = lignesAffichees([], plaider().moments, 2)
    expect(lignes).toEqual([
      { texte: t('ville.resultat.silence', { temps: '0:55', duree: '4,1' }), ok: false },
      {
        texte: `Mots béquilles${NB}: 2 «${NN}du coup${NN}», 1 «${NN}en fait${NN}»`,
        ok: null,
      },
    ])
  })

  it('says a silence once, even when it was recorded twice (2026-12-23)', () => {
    const blanc = { t: 1, genre: 'blanc' as const, detail: '4.0', effet: -9 }
    const lignes = lignesAffichees([], [blanc, { ...blanc, effet: -1 }], 2)
    expect(lignes).toEqual([
      { texte: t('ville.resultat.silence', { temps: '0:01', duree: '4' }), ok: false },
    ])
  })

  it('has no filler line when none was heard', () => {
    expect(ligneBequilles([{ t: 3, genre: 'blanc', detail: '5', effet: -1 }])).toBeNull()
  })
})

describe('what the row keeps', () => {
  it('keeps each step with its lines and the phrases said, the advice and the decision', () => {
    const liste = [choisir, plaider()]
    const r = resultatAStocker(liste, resumer(liste, nom)) as {
      etapes: Record<string, unknown>[]
      conseil: string
      decision: unknown
    }
    expect(r.etapes[0]).toEqual({
      mecanique: 'choisir',
      gagnee: true,
      justes: 2,
      lignes: choisir.lignes,
    })
    expect(r.etapes[1]).toMatchObject({
      mecanique: 'plaider',
      balance: -5,
      phrases: [
        { t: 4.2, texte: 'je défends Mme Fontaine' },
        { t: 42.4, texte: 'quatorze voisins ont signé' },
      ],
    })
    expect(r.conseil).toBe('Commence par la date.')
    expect(r.decision).toEqual({ par: 'president', nom: 'Le président', texte: 'Le coq se taira.' })
  })
})

describe('the request for the written retour', () => {
  it('carries the spoken steps only, at their index in the scene', () => {
    const corps = demandeRetour('s1', 2, [choisir, plaider()], false, [
      { texte: 'Manquée : Fernand depuis 2015', ok: false },
    ])
    expect(corps?.issue).toBe('perdue')
    expect(corps?.etapes).toHaveLength(1)
    expect(corps?.etapes[0]).toMatchObject({
      index: 1,
      mecanique: 'plaider',
      cites: ['signatures'],
      parole_s: 61,
      silences: [{ t: 55, duree: 4.1 }],
    })
  })

  it('is not made for a scene played without a word, or for a warm-up alone', () => {
    expect(demandeRetour('s1', 1, [choisir], true, [])).toBeNull()
    const echauffement = plaider({ mecanique: 'echauffer' })
    expect(demandeRetour('s1', 1, [echauffement], true, [])).toBeNull()
    const muet = plaider({ parole: { ...plaider().parole!, phrases: [] } })
    expect(demandeRetour('s1', 1, [muet], true, [])).toBeNull()
  })
})

const RETOUR: RetourPartie = {
  version: 1,
  bilan: 'Tu as perdu sur la date.',
  forces: [],
  a_reprendre: [
    {
      titre: 'Tu as appuyé sur les signatures',
      citation: 'quatorze voisins ont signé',
      t: 42.4,
      etape: 1,
      explication: 'Un soutien ne prouve rien.',
    },
  ],
  levier: { titre: 'Citer la date', conseil: 'Ouvre sur 2015.' },
}

describe('saving the retour on the row', () => {
  it('waits for both the row and the retour, in either order, and saves once', async () => {
    const sauver = jest.fn(async () => true)
    const a = lienRetour(sauver)
    a.retour(RETOUR)
    expect(sauver).not.toHaveBeenCalled()
    a.ligne('p1')
    a.ligne('p1')
    expect(sauver).toHaveBeenCalledTimes(1)
    expect(sauver).toHaveBeenCalledWith('p1', RETOUR)

    const b = lienRetour(sauver)
    b.ligne('p2')
    b.retour(RETOUR)
    expect(sauver).toHaveBeenLastCalledWith('p2', RETOUR)
  })
})

function ligne(champs: Record<string, unknown> = {}) {
  return {
    id: 'p1',
    scenario_id: 's1',
    rang: 2,
    issue: 'perdue',
    duree_s: '93.40',
    mesures: { duree_parole_s: 72.5, blancs: 2, mots_par_minute: 131, bequilles: 1 },
    moments: [{ t: 55, genre: 'blanc', detail: '4.1', effet: -1 }],
    resultat: {
      etapes: [
        {
          mecanique: 'plaider',
          gagnee: false,
          lignes: [{ texte: 'Manquée : Fernand depuis 2015', ok: false }],
          phrases: [{ t: 42.4, texte: 'quatorze voisins ont signé' }],
        },
      ],
      conseil: 'Commence par la date.',
      decision: { par: 'president', nom: 'Le président', texte: 'Le coq se taira.' },
      retour: RETOUR,
    },
    parlee: true,
    joue_le: '2026-11-12T18:20:00Z',
    scenario: { titre: "L'affaire du coq" },
    activite: { titre: 'Plaider', lieu: { nom: 'Tribunal' } },
    ...champs,
  }
}

describe('a play read back', () => {
  it('reads a row with its lines, its decision, its advice and its retour', () => {
    const p = lirePartie(ligne())
    expect(p.titreScene).toBe("L'affaire du coq")
    expect(p.lieu).toBe('Tribunal')
    expect(p.issue).toBe('perdue')
    expect(p.lignes).toEqual([{ texte: 'Manquée : Fernand depuis 2015', ok: false }])
    expect(p.decision?.nom).toBe('Le président')
    expect(p.conseil).toBe('Commence par la date.')
    expect(p.retour).toEqual(RETOUR)
    expect(p.moments).toHaveLength(1)
  })

  it('reads a row written before the retour, and says its measures', () => {
    const p = lirePartie(
      ligne({
        resultat: { etapes: [{ mecanique: 'plaider', gagnee: false, balance: -5 }] },
        scenario: null,
      }),
    )
    expect(p.lignes).toEqual([])
    expect(p.retour).toBeNull()
    expect(p.conseil).toBeNull()
    expect(p.titreScene).toBeNull()
    expect(lignesMesures(p).map((l) => l.texte)).toEqual([
      `1${NB}min 13${NB}s de parole`,
      '131 mots par minute',
      '2 silences trop longs',
      '1 mot béquille',
    ])
  })

  it('ignores a retour it cannot read, and survives a malformed row', () => {
    const p = lirePartie(
      ligne({ resultat: { etapes: 'non', retour: { version: 2 } }, moments: 'non', mesures: null }),
    )
    expect(p.retour).toBeNull()
    expect(p.lignes).toEqual([])
    expect(p.moments).toEqual([])
    expect(lignesMesures(p)).toEqual([])
  })

  it('says nothing of measures for a silent play', () => {
    expect(lignesMesures(lirePartie(ligne({ parlee: false })))).toEqual([])
  })
})

describe('revueDe', () => {
  const scene = {
    version: 1,
    accroche: 'Une scène.',
    situation: 'Tu es au tribunal.',
    decor: { cle: 'tribunal', distribution: [] },
    etapes: [
      {
        mecanique: 'reflexe',
        consigne: 'Réponds vite.',
        cartes: [
          {
            situation: 'Rétor : « Prouvez-le. »',
            bonne: 'La facture.',
            mauvaise: 'Euh.',
            pourquoi: 'Une preuve.',
          },
          { situation: 'Carte trois.', bonne: 'Oui.', mauvaise: 'Non.', pourquoi: 'Trois.' },
          { situation: 'Carte quatre.', bonne: 'Oui.', mauvaise: 'Non.', pourquoi: 'Quatre.' },
          {
            situation: 'Le juge : « Et ensuite ? »',
            bonne: 'Il a payé.',
            mauvaise: 'Je sais pas.',
            pourquoi: 'Un fait.',
          },
        ],
        secondes: 7,
        minimum: 1,
      },
    ],
  }

  it('lists the cards missed, with the right reply and why', () => {
    const r = revueDe(scene, [
      { mecanique: 'reflexe', gagnee: true, reponses: [true, true, true, null] },
    ])
    expect(r).toEqual([
      {
        consigne: 'Réponds vite.',
        elements: [
          {
            question: 'Le juge : « Et ensuite ? »',
            reponse: 'Il a payé.',
            explication: 'Un fait.',
          },
        ],
      },
    ])
  })

  it('adds nothing for a step done right, and nothing without the scene', () => {
    expect(revueDe(scene, [{ mecanique: 'reflexe', reponses: [true, true, true, true] }])).toEqual(
      [],
    )
    expect(revueDe(null, [{ mecanique: 'reflexe', reponses: [false, false] }])).toEqual([])
  })
})
