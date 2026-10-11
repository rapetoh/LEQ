import { choisirExercice } from '@/services/parcours'

jest.mock('@/services/supabase', () => ({ supabase: {} }))

// X5 · Two défis of one compétence, failed twice each: the second gets the next exercise of that
// compétence, not the one already done.

describe('choisirExercice', () => {
  it('gives each step of a compétence the next exercise, in turn', () => {
    const exercices = ['lent', 'virgules', 'souffle']
    expect([0, 1, 2, 3].map((avant) => choisirExercice(exercices, avant))).toEqual([
      'lent',
      'virgules',
      'souffle',
      'lent',
    ])
  })

  it('has nothing to give when the compétence has no exercise', () => {
    expect(choisirExercice([], 2)).toBeNull()
  })
})
