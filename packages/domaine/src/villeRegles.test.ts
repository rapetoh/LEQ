import { describe, expect, it } from 'vitest'

import { EtapePlaiderSchema, ScenarioSchema, type EtapeDe } from './ville.js'
import {
  avancerFoule,
  decouperPauses,
  objectionAuBilan,
  plaidoirieFinissable,
  secondesReflexe,
  verdictCouper,
  verdictPauses,
  verdictPlaider,
  verdictReflexe,
  verdictReponse,
  verdictReperer,
} from './villeRegles.js'

const coq: EtapeDe<'plaider'> = EtapePlaiderSchema.parse({
  mecanique: 'plaider',
  consigne: 'Défends Mme Fontaine.',
  juge: 'president',
  duree_s: 90,
  pieces: [
    {
      cle: 'depuis_2015',
      titre: 'Depuis 2015',
      fait: 'Fernand chante à 6 h 30 depuis 2015.',
      poids: 'decisive',
      explication: 'Il était là avant.',
    },
    {
      cle: 'arrivee_2023',
      titre: 'Arrivée en 2023',
      fait: 'Les voisins sont arrivés en 2023.',
      poids: 'decisive',
      explication: 'Ils sont arrivés après.',
    },
    {
      cle: 'signatures',
      titre: '14 signatures',
      fait: 'Quatorze voisins ont signé.',
      poids: 'faible',
      explication: 'Touchant, sans valeur en droit.',
    },
    {
      cle: 'decibels',
      titre: '62 dB',
      fait: 'Un relevé de 62 décibels.',
      poids: 'adverse',
      explication: 'La mesure adverse.',
    },
  ],
  objection: {
    par: 'retor',
    texte: '62 décibels, c’est une tondeuse.',
    apres_s: 40,
    repond_avec: ['depuis_2015', 'arrivee_2023'],
    delai_s: 20,
  },
  decision: {
    gagnee: 'Le tribunal donne raison à Mme Fontaine.',
    perdue: 'Le tribunal donne raison au voisin.',
  },
  conseil: 'Ouvre sur les deux dates.',
})

describe('plaider', () => {
  it('gagne quand les pièces décisives sont dites et l’objection répondue', () => {
    const v = verdictPlaider(coq, 1, {
      phrases: [
        { t: 8, cites: ['depuis_2015'] },
        { t: 15, cites: ['arrivee_2023'] },
        { t: 48, cites: ['depuis_2015'] },
      ],
      blancs: [],
      objectionLevee: 40,
      t: 90,
    })
    expect(v.gagnee).toBe(true)
    expect(v.etat.objection).toBe('repondue')
    expect(v.etat.balance).toBeGreaterThan(30)
  })

  it('perd quand une pièce décisive manque, et la nomme', () => {
    const v = verdictPlaider(coq, 1, {
      phrases: [{ t: 8, cites: ['depuis_2015'] }],
      blancs: [],
      objectionLevee: null,
      t: 90,
    })
    expect(v.gagnee).toBe(false)
    expect(v.manquees).toEqual(['arrivee_2023'])
  })

  it('perd quand l’objection reste sans réponse, et le dit au moment où elle a été levée', () => {
    const v = verdictPlaider(coq, 1, {
      phrases: [
        { t: 8, cites: ['depuis_2015', 'arrivee_2023'] },
        { t: 50, cites: ['signatures'] },
      ],
      blancs: [],
      objectionLevee: 40,
      t: 90,
    })
    expect(v.etat.objection).toBe('sans_reponse')
    expect(v.etat.moments.find((m) => m.genre === 'objection_sans_reponse')?.t).toBe(40)
    expect(v.gagnee).toBe(false)
  })

  it('compte un blanc plus long que ce que le rang permet, et pas les autres', () => {
    const court = verdictPlaider(coq, 1, {
      phrases: [],
      blancs: [{ t: 10, duree: 3 }],
      objectionLevee: null,
      t: 90,
    })
    expect(court.etat.moments).toHaveLength(0)
    const long = verdictPlaider(coq, 4, {
      phrases: [],
      blancs: [{ t: 10, duree: 3 }],
      objectionLevee: null,
      t: 90,
    })
    expect(long.etat.moments[0]?.genre).toBe('blanc')
  })

  it('ne se termine qu’une fois l’objection levée', () => {
    const entree = (
      objectionLevee: number | null,
      phrases: { t: number; cites: string[] }[],
      t: number,
    ) => verdictPlaider(coq, 1, { phrases, blancs: [], objectionLevee, t }).etat
    const avant = entree(null, [{ t: 8, cites: ['depuis_2015', 'arrivee_2023'] }], 25)
    expect(avant.objection).toBe('a_venir')
    expect(plaidoirieFinissable(avant, 25)).toBe(false)
    // Once raised, the plea may end at once: the answer just said is read before the verdict.
    expect(plaidoirieFinissable(entree(40, [], 45), 45)).toBe(true)
    expect(plaidoirieFinissable(entree(40, [{ t: 48, cites: ['depuis_2015'] }], 49), 49)).toBe(true)
  })

  it('perd une plaidoirie finie avec l’objection encore debout, et la dit sans réponse', () => {
    const v = verdictPlaider(coq, 1, {
      phrases: [{ t: 8, cites: ['depuis_2015', 'arrivee_2023'] }],
      blancs: [],
      objectionLevee: 40,
      t: 45,
    })
    expect(v.etat.objection).toBe('en_cours')
    expect(v.gagnee).toBe(false)
    expect(objectionAuBilan(v.etat.objection)).toBe('sans_reponse')
    expect(objectionAuBilan('repondue')).toBe('repondue')
    expect(objectionAuBilan('a_venir')).toBeNull()
    expect(objectionAuBilan('aucune')).toBeNull()
  })

  it('se termine après vingt secondes quand rien ne vient l’objecter', () => {
    expect(plaidoirieFinissable({ objection: 'aucune' }, 20)).toBe(false)
    expect(plaidoirieFinissable({ objection: 'aucune' }, 21)).toBe(true)
  })
})

describe('répondre', () => {
  it('ne compte pas une réponse commencée après 5 s en Difficile, ni une réponse vide', () => {
    expect(verdictReponse({ demarrageS: 6, paroleS: 10, elements: ['a'] }, 3).raison).toBe(
      'demarrage',
    )
    expect(verdictReponse({ demarrageS: null, paroleS: 0, elements: [] }, 3).raison).toBe('silence')
    expect(verdictReponse({ demarrageS: 1, paroleS: 9, elements: [] }, 3).raison).toBe('element')
    expect(verdictReponse({ demarrageS: 1, paroleS: 9, elements: ['a'] }, 3).compte).toBe(true)
  })
})

describe('tenir', () => {
  it('fait venir du monde quand la voix porte, et partir sur un blanc', () => {
    let part = 0.3
    for (let i = 0; i < 50; i++)
      part = avancerFoule(part, { parle: true, silenceS: 0, volumeDb: -22, melodie: 5 }, 0.1, 3)
    expect(part).toBeCloseTo(0.6, 5)
    for (let i = 0; i < 20; i++)
      part = avancerFoule(
        part,
        { parle: false, silenceS: 4, volumeDb: null, melodie: null },
        0.1,
        3,
      )
    expect(part).toBeLessThan(0.4)
  })
})

describe('repérer', () => {
  it('attrape une béquille touchée dans la seconde, sans compter deux fois le même tap', () => {
    const etape = {
      mecanique: 'reperer' as const,
      consigne: 'Touche chaque « du coup ».',
      voix: 'sam',
      texte: 'Du coup on part, euh, du coup.',
      cibles: ['du coup'],
      minimum: 2,
    }
    const v = verdictReperer(etape, 3, [{ t: 0.5 }, { t: 3.0 }], [0.9, 3.4, 8])
    expect(v.attrapees).toBe(2)
    expect(v.fausses).toBe(1)
    expect(v.gagnee).toBe(true)
  })
})

describe('ScenarioSchema', () => {
  it('lit un scénario de plaidoirie avec son dossier', () => {
    const s = ScenarioSchema.parse({
      version: 1,
      accroche: 'Le voisin veut faire taire le coq de Mme Fontaine.',
      situation: 'Mme Fontaine passe au tribunal.',
      decor: { cle: 'tribunal', distribution: [{ personnage: 'president', place: 'president' }] },
      etapes: [
        {
          mecanique: 'choisir',
          consigne: 'Prends deux pièces.',
          manches: [
            {
              question: 'Lesquelles ?',
              nombre: 2,
              options: [
                { texte: 'A', juste: true, explication: 'oui' },
                { texte: 'B', juste: false, explication: 'non' },
              ],
            },
          ],
        },
        coq,
      ],
    })
    expect(s.etapes).toHaveLength(2)
  })
})

describe('the silent mechanics of 2026-11-05', () => {
  it('cuts what a speech can do without', () => {
    const etape = {
      mecanique: 'couper' as const,
      consigne: 'Coupe.',
      max_erreurs: 0,
      passages: [
        {
          explication: 'Le reste répète.',
          segments: [
            { texte: 'Bonjour à tous,', superflu: false },
            { texte: 'en fait,', superflu: true },
            { texte: 'je suis là', superflu: false },
            { texte: 'pour vous dire que', superflu: true },
          ],
        },
      ],
    }
    expect(verdictCouper(etape, 2, [[1, 3]]).gagnee).toBe(true)
    const v = verdictCouper(etape, 2, [[0, 1]])
    expect(v).toMatchObject({ gagnee: false, utilesRetires: 1, oublies: 1, erreurs: 2 })
  })

  it('places pauses with a word of slack', () => {
    expect(decouperPauses('Bonjour à tous, / ce soir / nous fêtons Léa. /')).toEqual({
      mots: ['Bonjour', 'à', 'tous,', 'ce', 'soir', 'nous', 'fêtons', 'Léa.'],
      marques: [2, 4],
    })
    expect(decouperPauses('Il dit\u00a0: / « Bonjour\u00a0! » / Puis rien.')).toEqual({
      mots: ['Il', 'dit\u00a0:', '«\u00a0Bonjour\u00a0!\u00a0»', 'Puis', 'rien.'],
      marques: [1, 2],
    })
    const etape = {
      mecanique: 'pauses' as const,
      consigne: 'Place.',
      texte: 'Bonjour à tous, / ce soir / nous fêtons Léa.',
      tolerance: 1,
      max_erreurs: 0,
    }
    expect(verdictPauses(etape, 2, [3, 4]).gagnee).toBe(true)
    expect(verdictPauses(etape, 2, [2, 4, 6])).toMatchObject({ gagnee: false, enTrop: 1 })
  })

  it('counts quick answers and runs out of time', () => {
    const carte = {
      situation: 'On te coupe.',
      bonne: 'Je finis ma phrase.',
      mauvaise: 'Pardon.',
      pourquoi: 'Garde la parole.',
    }
    const etape = {
      mecanique: 'reflexe' as const,
      consigne: 'Vite.',
      secondes: 7,
      minimum: 3,
      cartes: [carte, carte, carte, carte],
    }
    expect(verdictReflexe(etape, [true, true, null, true])).toMatchObject({
      gagnee: true,
      ratees: 1,
    })
    // Short cards: the step's own seconds, shortened by the difficulty.
    expect(secondesReflexe(etape, 4)).toEqual({ min: 4.9, max: 4.9 })
  })
})
