import { ReponseDicteeSceneSchema, ScenarioSchema, type Scenario } from '@leq/domaine'
import { describe, expect, it, vi } from 'vitest'

import type { Executeur } from '../db.js'
import {
  consignesScene,
  creerScene,
  operationScene,
  problemesContrat,
  problemesEcriture,
  type ContexteScene,
  type MessageChat,
  type RedacteurScene,
  type RelecteurScene,
} from './creer.js'

// Rebecca describes a scene; a model drafts it, the contract checks it and sends it back once, a
// second model rereads it. These run on fake models: what is tested is what the server does with
// their answers.

const CONTEXTE: ContexteScene = {
  lieux: [
    {
      cle: 'marche',
      nom: 'Marché',
      description: 'Vends à la criée et négocie au bon prix.',
      hote: 'mamadou',
    },
    { cle: 'tribunal', nom: 'Tribunal', description: 'Défends une cause.', hote: 'retor' },
  ],
  activites: [
    {
      cle: 'marchander',
      lieu: 'marche',
      titre: 'Marchander',
      description: 'Obtiens le bon prix.',
      mecanique: 'dialoguer',
    },
    {
      cle: 'plaider',
      lieu: 'tribunal',
      titre: 'Plaider',
      description: 'Plaide et réponds à Rétor.',
      mecanique: 'plaider',
    },
  ],
  personnages: [
    { cle: 'mamadou', nom: 'Mamadou', role: 'Primeur du marché' },
    { cle: 'president', nom: 'Le président', role: 'Juge du tribunal de proximité' },
    { cle: 'retor', nom: 'Maître Rétor', role: 'Avocat de la partie adverse' },
  ],
  exemple: null,
  titres: [],
}

const SCENE = {
  version: 1,
  accroche: 'Mamadou vend un vélo trop cher pour toi.',
  situation: "Tu veux le vélo d'occasion de Mamadou. Il en demande 180 €, tu as 150 €.",
  decor: {
    cle: 'marche',
    options: {},
    distribution: [
      { personnage: 'mamadou', place: 'vendeur' },
      { personnage: 'toi', place: 'client' },
    ],
    vue: 'client',
  },
  etapes: [
    {
      mecanique: 'dialoguer',
      consigne: 'Obtiens le vélo pour 150 €.',
      avec: 'mamadou',
      objectif: 'Obtiens le vélo pour 150 €.',
      ouverture: 'Il est beau, hein ? 180, et il est à toi !',
      coulisses: "Mamadou veut vendre avant midi. Il cède si on parle de l'entretien.",
      reussite: 'Mamadou accepte 150 € ou moins.',
      tours_max: 5,
      conseil: 'Parle du vélo avant de parler du prix.',
    },
  ],
}

const reponse = (surcharges: Record<string, unknown> = {}, scenario: unknown = SCENE) =>
  JSON.stringify({
    titre: 'Le vélo de Mamadou.',
    activite: 'marchander',
    scenario,
    questions: [],
    incompris: [],
    ...surcharges,
  })

const avecEtape = (etape: Record<string, unknown>) => ({
  ...SCENE,
  etapes: [{ ...SCENE.etapes[0], ...etape }],
})

function redacteur(...reponses: string[]) {
  const appels: MessageChat[][] = []
  const fake: RedacteurScene = {
    rediger: vi.fn(async (messages: readonly MessageChat[]) => {
      appels.push([...messages])
      const r = reponses[appels.length - 1]
      if (r === undefined) throw new Error('appel de trop')
      return r
    }),
  }
  return { fake, appels }
}

function relecteur(reponse: Record<string, unknown> | Error = { corrections: [], alertes: [] }) {
  const appels: Array<{ systeme: string; utilisateur: string }> = []
  const fake: RelecteurScene = {
    relire: vi.fn(async (systeme: string, utilisateur: string) => {
      appels.push({ systeme, utilisateur })
      if (reponse instanceof Error) throw reponse
      return JSON.stringify(reponse)
    }),
  }
  return { fake, appels }
}

const entree = (surcharges: Partial<Parameters<typeof creerScene>[0]> = {}) => ({
  texte: 'Au marché, un client qui veut faire baisser le prix du vélo de Mamadou.',
  brouillon: null,
  activite: null,
  ...surcharges,
})

describe('creerScene', () => {
  it('drafts a scene with the city typography, and keeps the activity she chose', async () => {
    const r = redacteur(reponse({ activite: 'plaider', questions: ['Combien as-tu ?'] }))
    const l = relecteur()
    const resultat = await creerScene(entree({ activite: 'marchander' }), CONTEXTE, r.fake, l.fake)

    expect(resultat.brouillon.activite).toBe('marchander')
    expect(resultat.brouillon.titre).toBe('Le vélo de Mamadou')
    expect(resultat.brouillon.scenario.situation).toContain('180 €')
    const etape = resultat.brouillon.scenario.etapes[0]
    expect(etape?.mecanique === 'dialoguer' && etape.ouverture).toBe(
      'Il est beau, hein ? 180, et il est à toi !',
    )
    expect(resultat.questions).toEqual(['Combien as-tu ?'])
    expect(r.appels).toHaveLength(1)
    expect(r.appels[0]?.[0]?.content).toContain("Elle a choisi l'activité « Marchander »")
    expect(l.appels).toHaveLength(1)
    expect(l.appels[0]?.utilisateur).toContain('Le lieu : Marché')
    expect(l.appels[0]?.utilisateur).toContain('Mamadou (Primeur du marché)')
    expect(() => ReponseDicteeSceneSchema.parse({ texte: '', ...resultat })).not.toThrow()
  })

  it('sends a draft that breaks the contract back once, with what is wrong', async () => {
    const sansConsigne = avecEtape({ consigne: undefined })
    const r = redacteur(reponse({}, sansConsigne), reponse())
    const resultat = await creerScene(entree(), CONTEXTE, r.fake, relecteur().fake)

    expect(r.appels).toHaveLength(2)
    const retour = r.appels[1]!
    expect(retour[2]).toEqual({ role: 'assistant', content: reponse({}, sansConsigne) })
    expect(retour[3]?.content).toContain('scenario.etapes.0.consigne')
    expect(resultat.brouillon.scenario.etapes[0]?.consigne).toBe('Obtiens le vélo pour 150 €.')
  })

  it('refuses a scene still unplayable after the second attempt', async () => {
    const inconnu = avecEtape({ avec: 'inconnu' })
    const r = redacteur(reponse({}, inconnu), reponse({}, inconnu))
    await expect(creerScene(entree(), CONTEXTE, r.fake, relecteur().fake)).rejects.toThrow(
      /hors contrat/,
    )
  })

  it('sends a dash back as a problem to correct', async () => {
    const tiret = { ...SCENE, accroche: 'Mamadou vend un vélo — trop cher.' }
    const r = redacteur(reponse({}, tiret), reponse())
    const resultat = await creerScene(entree(), CONTEXTE, r.fake, relecteur().fake)

    expect(r.appels[1]?.[3]?.content).toMatch(/accroche : tiret/)
    expect(resultat.brouillon.scenario.accroche).toBe('Mamadou vend un vélo trop cher pour toi.')
  })

  it('refuses a dash that neither the second attempt nor the reading removed', async () => {
    const tiret = { ...SCENE, situation: 'Tu veux le vélo – il coûte 180 €.' }
    const r = redacteur(reponse({}, tiret), reponse({}, tiret))
    const l = relecteur()
    await expect(creerScene(entree(), CONTEXTE, r.fake, l.fake)).rejects.toThrow(/tiret/)
    expect(l.appels[0]?.utilisateur).toContain('situation : tiret')
  })

  it('applies the corrections of the reading that keep the scene valid, to texts only', async () => {
    const l = relecteur({
      corrections: [
        { chemin: 'accroche', texte: 'Mamadou vend son vélo trop cher.', raison: 'plus court' },
        { chemin: 'titre', texte: 'Le vélo du marché', raison: 'plus clair' },
        { chemin: 'etapes.0.avec', texte: 'retor', raison: 'autre personnage' },
        { chemin: 'etapes.0.conseil', texte: 'Parle — du vélo.', raison: 'tiret' },
        { chemin: 'etapes.4.consigne', texte: 'Négocie.', raison: 'absente' },
        { chemin: 'decor.vue', texte: 'large', raison: 'vue' },
      ],
      alertes: ['Vérifie le prix !'],
    })
    const resultat = await creerScene(entree(), CONTEXTE, redacteur(reponse()).fake, l.fake)

    expect(resultat.corrections).toEqual([
      { chemin: 'accroche', raison: 'plus court' },
      { chemin: 'titre', raison: 'plus clair' },
    ])
    expect(resultat.brouillon.titre).toBe('Le vélo du marché')
    expect(resultat.brouillon.scenario.accroche).toBe('Mamadou vend son vélo trop cher.')
    const etape = resultat.brouillon.scenario.etapes[0]
    expect(etape?.mecanique === 'dialoguer' && etape.avec).toBe('mamadou')
    expect(resultat.brouillon.scenario.decor.vue).toBe('client')
    expect(resultat.alertes).toEqual(['Vérifie le prix.'])
  })

  it('keeps the draft as written when the reading fails', async () => {
    const resultat = await creerScene(
      entree(),
      CONTEXTE,
      redacteur(reponse()).fake,
      relecteur(new Error('HTTP 500')).fake,
    )
    expect(resultat.alertes).toEqual([])
    expect(resultat.corrections).toEqual([])
    expect(resultat.brouillon.scenario.accroche).toBe(SCENE.accroche)
  })
})

describe('consignesScene', () => {
  it('gives the draft being corrected, the example of the activity and its titles', () => {
    const brouillon = {
      titre: 'Le vélo de Mamadou',
      activite: 'marchander',
      scenario: SCENE as Scenario,
    }
    const texte = consignesScene(
      { ...CONTEXTE, exemple: { titre: 'Les tomates', contenu: SCENE }, titres: ['Les tomates'] },
      { texte: '', brouillon, activite: 'plaider' },
    )
    expect(texte).toContain('Tu corriges une scène déjà écrite')
    expect(texte).toContain(JSON.stringify(brouillon))
    expect(texte).toContain("Elle a changé d'activité")
    expect(texte).toContain('« Les tomates »')
    // The list of existing scenes never overrides what she named (a bike became mangoes).
    expect(texte).toContain(
      "Ce qu'elle a nommé (l'objet, la personne, l'enjeu) reste dans la scène",
    )
    expect(texte).toContain('- marche : places vendeur, client ; vues large, client')
  })

  it('asks a reason on every superfluous piece to cut, and holds it to 120 characters', () => {
    const texte = consignesScene(CONTEXTE, { texte: '', brouillon: null, activite: null })
    expect(texte).toContain('Chaque segment superflu porte un `pourquoi`')
    expect(texte).toContain("- pourquoi d'un segment superflu (couper) : 120")
    expect(texte).toContain('"pourquoi"')
  })
})

describe('the contract a draft is held to', () => {
  const contrat = (scenario: unknown, activite = 'marchander') =>
    problemesContrat(activite, scenario as Scenario, CONTEXTE)

  it('accepts the scene as written', () => {
    expect(contrat(SCENE)).toEqual([])
  })

  it('names an unknown place, a view the decor lacks, and someone off stage', () => {
    const mise = {
      ...SCENE,
      decor: { ...SCENE.decor, distribution: [{ personnage: 'toi', place: 'barre' }], vue: 'juge' },
    }
    expect(contrat(mise)).toEqual([
      "decor.distribution.0.place : « barre » n'est pas une place du décor marche",
      "decor.vue : « juge » n'est pas une vue du décor marche",
      "etapes.0.avec : « mamadou » n'est pas dans la distribution du décor",
    ])
  })

  it('asks for the mechanic of the activity', () => {
    expect(contrat(SCENE, 'plaider')).toEqual([
      "etapes : aucune étape n'utilise la mécanique de l'activité (plaider)",
    ])
  })

  it('checks that an objection is answered by a piece of the file', () => {
    const plaidoirie = {
      ...SCENE,
      decor: {
        cle: 'tribunal',
        options: { cage: false },
        distribution: [
          { personnage: 'president', place: 'president' },
          { personnage: 'retor', place: 'adverse' },
          { personnage: 'toi', place: 'barre' },
        ],
      },
      etapes: [
        {
          mecanique: 'plaider',
          consigne: 'Défends ta cliente.',
          juge: 'president',
          duree_s: 90,
          pieces: [
            {
              cle: 'bail',
              titre: 'Le bail',
              fait: 'Signé en 2020.',
              poids: 'decisive',
              explication: 'x',
            },
            {
              cle: 'photos',
              titre: 'Les photos',
              fait: 'Prises à la sortie.',
              poids: 'utile',
              explication: 'x',
            },
          ],
          objection: {
            par: 'retor',
            texte: 'Objection !',
            apres_s: 30,
            repond_avec: ['facture'],
            delai_s: 20,
          },
          decision: { gagnee: 'Demande rejetée.', perdue: 'Demande accordée.' },
          conseil: 'Cite le bail.',
        },
      ],
    }
    expect(contrat(plaidoirie, 'plaider')).toEqual([
      "etapes.0.objection.repond_avec : la pièce « facture » n'existe pas",
    ])
  })
})

describe('the silent mechanics of 2026-11-05', () => {
  const avec = (etape: Record<string, unknown>) =>
    ({ ...SCENE, etapes: [...SCENE.etapes, etape] }) as unknown as Scenario
  const contrat = (etape: Record<string, unknown>) =>
    problemesContrat('marchander', ScenarioSchema.parse(avec(etape)), CONTEXTE)

  it('puts every idea in a box that exists', () => {
    expect(
      contrat({
        mecanique: 'tri',
        consigne: 'Range chaque idée.',
        categories: [
          { cle: 'pour', nom: 'Pour' },
          { cle: 'contre', nom: 'Contre' },
        ],
        elements: [
          { texte: 'Le prix baisse.', categorie: 'pour' },
          { texte: 'Le pneu est lisse.', categorie: 'contre' },
          { texte: 'Il est léger.', categorie: 'pour' },
          { texte: 'Il grince.', categorie: 'peut_etre' },
        ],
      }),
    ).toEqual(["etapes.1.elements.3.categorie : « peut_etre » n'est pas une catégorie"])
  })

  it('reads a room from the places of the decor, and taps only who is in it', () => {
    const personne = (place: string, expression = 'neutre') => ({ place, expression })
    expect(
      contrat({
        mecanique: 'lire_salle',
        consigne: 'Trouve qui décroche.',
        manches: [
          {
            public: [personne('vendeur'), personne('client', 'ennui'), personne('estrade')],
            question: 'Qui décroche ?',
            cibles: ['client', 'balcon'],
            explication: "L'ennui se voit avant le bâillement.",
          },
        ],
      }),
    ).toEqual([
      "etapes.1.manches.0.public.2.place : « estrade » n'est pas une place du décor marche",
      "etapes.1.manches.0.cibles : « balcon » n'est pas dans le public",
    ])
  })

  it('asks for exactly one right tone', () => {
    const version = (juste: boolean) => ({
      ton: juste ? 'Voix posée.' : 'Voix criée.',
      registre: juste ? 'pose' : 'vif',
      juste,
      explication: 'Rassure.',
    })
    expect(
      contrat({
        mecanique: 'ecouter_ton',
        consigne: 'Choisis le ton qui rassure.',
        manches: [
          {
            par: 'mamadou',
            phrase: 'Le train aura du retard.',
            question: 'Laquelle rassure le quai ?',
            versions: [version(true), { ...version(true), registre: 'vif' }],
          },
        ],
      }),
    ).toEqual(['etapes.1.manches.0.versions : exactement une version juste'])
  })

  it('asks a register on every tone, and two of them at least in a round', () => {
    const etape = (registres: Array<string | undefined>) => ({
      mecanique: 'ecouter_ton',
      consigne: 'Choisis le ton qui rassure.',
      manches: [
        {
          par: 'mamadou',
          phrase: 'Le train aura du retard.',
          question: 'Laquelle rassure le quai ?',
          versions: registres.map((registre, k) => ({
            ton: `Voix ${k}.`,
            ...(registre ? { registre } : {}),
            juste: k === 0,
            explication: 'Rassure.',
          })),
        },
      ],
    })
    expect(contrat(etape(['pose', 'vif', 'plat']))).toEqual([])
    expect(contrat(etape(['pose', undefined]))).toEqual([
      'etapes.1.manches.0.versions.1.registre : vif, pose ou plat',
    ])
    expect(contrat(etape(['vif', 'vif']))).toEqual([
      'etapes.1.manches.0.versions : au moins deux registres différents',
    ])
  })

  it('never lets the reading change a face, a gesture or a box', async () => {
    const salle = {
      mecanique: 'tri',
      consigne: 'Range chaque idée.',
      categories: [
        { cle: 'pour', nom: 'Pour' },
        { cle: 'contre', nom: 'Contre' },
      ],
      elements: [
        { texte: 'Le prix baisse.', categorie: 'pour' },
        { texte: 'Le pneu est lisse.', categorie: 'contre' },
        { texte: 'Il est léger.', categorie: 'pour' },
        { texte: 'Il grince.', categorie: 'contre' },
      ],
    }
    const l = relecteur({
      corrections: [
        { chemin: 'etapes.1.elements.0.categorie', texte: 'contre', raison: 'mauvaise boîte' },
        { chemin: 'etapes.1.categories.0.nom', texte: 'Ce qui plaide pour', raison: 'plus clair' },
      ],
      alertes: [],
    })
    const resultat = await creerScene(
      entree(),
      CONTEXTE,
      redacteur(reponse({}, avec(salle))).fake,
      l.fake,
    )
    expect(resultat.corrections).toEqual([
      { chemin: 'etapes.1.categories.0.nom', raison: 'plus clair' },
    ])
    const etape = resultat.brouillon.scenario.etapes[1]
    expect(etape?.mecanique === 'tri' && etape.elements[0]?.categorie).toBe('pour')
  })
})

describe('the writing a machine can check', () => {
  it('lets a character exclaim, and nobody else', () => {
    expect(problemesEcriture('Le vélo', SCENE as Scenario)).toEqual([])
    const consigne = avecEtape({ consigne: 'Obtiens le vélo !' }) as Scenario
    expect(problemesEcriture('Le vélo', consigne)).toEqual([
      "etapes.0.consigne : point d'exclamation hors d'une réplique",
    ])
  })

  it('finds the contrastive pair and the fields too long', () => {
    const s = { ...SCENE, accroche: 'Mamadou vend un vélo, pas une voiture.' } as Scenario
    expect(problemesEcriture('x'.repeat(45), s)).toEqual([
      'accroche : phrase qui affirme puis nie son contraire, à réécrire',
      'titre : 45 caractères, 40 au plus, à raccourcir',
    ])
  })

  it('asks why each superfluous piece of « Va à l’essentiel » can go, and nothing on a needed one', () => {
    const couper = avecEtape({
      mecanique: 'couper',
      consigne: 'Touche ce que ton boniment peut perdre.',
      passages: [
        {
          segments: [
            { texte: 'Bonjour,', superflu: false, pourquoi: 'Un bonjour.' },
            { texte: 'alors, euh,', superflu: true },
            { texte: "c'est un bon vélo, je pense,", superflu: true, pourquoi: 'y'.repeat(121) },
            { texte: 'à 150 €.', superflu: false },
          ],
          explication: 'Les précautions font douter du vélo.',
        },
      ],
    }) as Scenario
    expect(problemesEcriture('Le vélo', couper)).toEqual([
      'etapes.0.passages.0.segments.2.pourquoi : 121 caractères, 120 au plus, à raccourcir',
      'etapes.0.passages.0.segments.0.pourquoi : à retirer, un morceau utile ne dit pas pourquoi le couper',
      'etapes.0.passages.0.segments.1.pourquoi : manquant, dis pourquoi ce morceau superflu peut partir',
    ])
  })
})

describe('operationScene', () => {
  it('reads the city and the scenes of the activity, and writes nothing', async () => {
    const requetes: Array<{ sql: string; valeurs: unknown[] | undefined }> = []
    const db: Executeur = {
      query: vi.fn(async (sql: string, valeurs?: unknown[]) => {
        requetes.push({ sql, valeurs })
        const rows = sql.includes('from public.lieux')
          ? CONTEXTE.lieux
          : sql.includes('from public.activites')
            ? CONTEXTE.activites
            : sql.includes('from public.personnages')
              ? CONTEXTE.personnages
              : [{ titre: 'Les tomates', contenu: SCENE }]
        return { rows, rowCount: rows.length, command: 'SELECT', oid: 0, fields: [] }
      }) as Executeur['query'],
    }
    const r = redacteur(reponse())
    const operation = operationScene(db, r.fake, relecteur().fake)
    const resultat = (await operation.executer({
      texte: 'Raccourcis la situation.',
      parametres: {
        brouillon: { titre: 'Le vélo', activite: 'marchander', scenario: SCENE },
      },
    })) as { brouillon: { activite: string } }

    expect(resultat.brouillon.activite).toBe('marchander')
    expect(requetes.every((q) => /^\s*select\b/i.test(q.sql))).toBe(true)
    expect(requetes.find((q) => q.sql.includes('public.scenarios'))?.valeurs).toEqual([
      'marchander',
    ])
    expect(r.appels[0]?.[0]?.content).toContain('« Les tomates »')
  })

  it('moves a draft to another activity without words, and refuses an empty request', async () => {
    const db: Executeur = {
      query: vi.fn(async (sql: string) => {
        const rows = sql.includes('from public.lieux')
          ? CONTEXTE.lieux
          : sql.includes('from public.activites')
            ? CONTEXTE.activites
            : sql.includes('from public.personnages')
              ? CONTEXTE.personnages
              : []
        return { rows, rowCount: rows.length, command: 'SELECT', oid: 0, fields: [] }
      }) as Executeur['query'],
    }
    const brouillon = { titre: 'Le vélo', activite: 'marchander', scenario: SCENE }
    const r = redacteur(reponse())
    const operation = operationScene(db, r.fake, relecteur().fake)
    expect(operation.accepteVide).toBe(true)

    await expect(operation.executer({ texte: '', parametres: {} })).rejects.toThrow('vide')
    await expect(
      operation.executer({ texte: '', parametres: { brouillon, activite: 'marchander' } }),
    ).rejects.toThrow('vide')
    expect(r.appels).toHaveLength(0)

    // The fake writes a market scene for the tribunal, so the contract may send it back: only
    // the request matters here.
    await operation
      .executer({ texte: '', parametres: { brouillon, activite: 'plaider' } })
      .catch(() => null)
    expect(r.appels[0]?.[0]?.content).toContain("Elle a changé d'activité")
  })
})
