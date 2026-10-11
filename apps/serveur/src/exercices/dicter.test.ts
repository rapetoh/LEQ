import { describe, expect, it } from 'vitest'
import { typographier } from '../openai/client.js'
import { consignesExercices, lireExercices, type ContexteExercices } from './dicter.js'

// What comes back from the model is set in French typography and filed under one of Rebecca's
// compétences before she sees it: the match with the défis is on the exact word.

const CONTEXTE: ContexteExercices = {
  competences: [
    { competence: 'Débit', defis: ['Le rythme'] },
    { competence: 'Présence', defis: ['La fin de phrase', 'Le regard'] },
  ],
  exercices: [
    {
      titre: 'Trois phrases lentes',
      consigne: 'Lis trois phrases en marquant chaque virgule.',
      competence: 'Débit',
    },
  ],
}

const brute = (surcharges: Record<string, unknown>) => ({
  titre: 'La dernière syllabe',
  consigne: 'Lis cinq phrases. Appuie la dernière syllabe de chacune.',
  duree_s: 45,
  competence: 'Présence',
  citation: 'je leur fais appuyer la dernière syllabe',
  ...surcharges,
})

describe('lireExercices', () => {
  it('keeps a draft as the model wrote it when it fits the bank', () => {
    const { propositions } = lireExercices({ propositions: [brute({})], incompris: [] }, CONTEXTE)
    expect(propositions).toEqual([brute({})])
  })

  it('sets a compétence written without its accent back to hers', () => {
    const { propositions } = lireExercices(
      { propositions: [brute({ competence: 'presence' })], incompris: [] },
      CONTEXTE,
    )
    expect(propositions[0]?.competence).toBe('Présence')
  })

  it('keeps a compétence she named that the bank does not have, with a capital', () => {
    const { propositions } = lireExercices(
      { propositions: [brute({ competence: 'articulation' })], incompris: [] },
      CONTEXTE,
    )
    expect(propositions[0]?.competence).toBe('Articulation')
  })

  it('drops a draft that repeats an exercise of the bank or another draft', () => {
    const { propositions } = lireExercices(
      {
        propositions: [brute({ titre: 'Trois phrases lentes' }), brute({}), brute({})],
        incompris: [],
      },
      CONTEXTE,
    )
    expect(propositions).toHaveLength(1)
  })

  it('holds the duration between 10 seconds and 5 minutes', () => {
    const { propositions } = lireExercices(
      {
        propositions: [brute({ duree_s: 3 }), brute({ titre: 'Autre', duree_s: 900 })],
        incompris: [],
      },
      CONTEXTE,
    )
    expect(propositions.map((p) => p.duree_s)).toEqual([10, 300])
  })

  it('drops a draft with no consigne, and quotes what was not an exercise', () => {
    const { propositions, incompris } = lireExercices(
      { propositions: [brute({ consigne: '  ' })], incompris: ['il faudrait un exercice’'] },
      CONTEXTE,
    )
    expect(propositions).toEqual([])
    expect(incompris).toEqual(["il faudrait un exercice'"])
  })
})

describe('typographier', () => {
  it('sets French spacing, straight apostrophes, and no dash or exclamation mark', () => {
    expect(typographier('Dis « un , deux »: c’est tout — vraiment !')).toBe(
      "Dis « un , deux » : c'est tout, vraiment.",
    )
    expect(typographier('Prêt ? Respire ; puis parle.')).toBe('Prêt ? Respire ; puis parle.')
  })
})

describe('consignesExercices', () => {
  it('gives the model her compétences with their défis, and the exercises already there', () => {
    const texte = consignesExercices(CONTEXTE)
    expect(texte).toContain('- Présence : « La fin de phrase », « Le regard »')
    expect(texte).toContain('- « Trois phrases lentes » (Débit)')
  })
})
