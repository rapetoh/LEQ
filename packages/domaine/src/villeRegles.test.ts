import { describe, expect, it } from 'vitest'

import { EtapePlaiderSchema, ScenarioSchema, type EtapeDe } from './ville.js'
import { avancerFoule, verdictPlaider, verdictReponse, verdictReperer } from './villeRegles.js'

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
})

describe('répondre', () => {
  it('ne compte pas une réponse commencée après 5 s, ni une réponse vide', () => {
    expect(verdictReponse({ demarrageS: 6, paroleS: 10, elements: ['a'] }).raison).toBe('demarrage')
    expect(verdictReponse({ demarrageS: null, paroleS: 0, elements: [] }).raison).toBe('silence')
    expect(verdictReponse({ demarrageS: 1, paroleS: 9, elements: [] }).raison).toBe('element')
    expect(verdictReponse({ demarrageS: 1, paroleS: 9, elements: ['a'] }).compte).toBe(true)
  })
})

describe('tenir', () => {
  it('fait venir du monde quand la voix porte, et partir sur un blanc', () => {
    let part = 0.3
    for (let i = 0; i < 50; i++)
      part = avancerFoule(part, { parle: true, silenceS: 0, volumeDb: -22, melodie: 5 }, 0.1, 1)
    expect(part).toBeCloseTo(0.6, 5)
    for (let i = 0; i < 20; i++)
      part = avancerFoule(
        part,
        { parle: false, silenceS: 4, volumeDb: null, melodie: null },
        0.1,
        1,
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
    const v = verdictReperer(etape, [{ t: 0.5 }, { t: 3.0 }], [0.9, 3.4, 8])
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
