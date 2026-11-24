import type { MaVille } from '@/services/ville/donnees'
import { compterSceneParlee, scenesRestantes } from '@/services/ville/voixHaute'

// The spoken scenes a tier gives a day, as the phone reads them from ma_ville(): what is left,
// and the count bridged between a play written and the city read again.

const VILLE: MaVille = {
  lieux: [],
  activites: [],
  carrieres: [],
  relations: {},
  victoires: 0,
  affaire_du_jour: null,
  voix_haute: { par_jour: 3, jouees: 2 },
  competences: [],
  reprendre: null,
}

describe('scenesRestantes', () => {
  it('counts what is left of the day', () => {
    expect(scenesRestantes({ par_jour: 3, jouees: 0 })).toBe(3)
    expect(scenesRestantes({ par_jour: 3, jouees: 2 })).toBe(1)
  })

  it('never goes under zero', () => {
    expect(scenesRestantes({ par_jour: 3, jouees: 5 })).toBe(0)
  })

  it('has no limit on a tier without one, nor before the city is read', () => {
    expect(scenesRestantes({ par_jour: 0, jouees: 12 })).toBeNull()
    expect(scenesRestantes(undefined)).toBeNull()
  })
})

describe('compterSceneParlee', () => {
  it('counts the play just written', () => {
    const apres = compterSceneParlee(VILLE)
    expect(scenesRestantes(apres?.voix_haute)).toBe(0)
    expect(VILLE.voix_haute?.jouees).toBe(2)
  })

  it('leaves a city without the count, or none, as it is', () => {
    const { voix_haute: _, ...sans } = VILLE
    expect(compterSceneParlee(sans)).toBe(sans)
    expect(compterSceneParlee(undefined)).toBeUndefined()
  })
})
