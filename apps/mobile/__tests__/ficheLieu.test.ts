import { activitesDuLieu } from '@/components/ville/FicheLieu'
import type { ActiviteVue } from '@/services/ville/donnees'

// A place's sheet lists its activities in their order, and never one with no scene to play: a
// game Rebecca has just created in the admin reaches nobody before its first scene.

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }))

const activite = (cle: string, lieu: string, ordre: number, scenarios: number): ActiviteVue => ({
  id: cle,
  cle,
  lieu,
  titre: cle,
  description: '',
  mecanique: 'dialoguer',
  competences: [],
  ordre,
  scenarios,
  gagnes: 0,
})

describe("a place's activities", () => {
  it('keeps the ones of the place that have a scene, in their order', () => {
    const activites = [
      activite('marchander', 'marche', 2, 12),
      activite('criee', 'marche', 1, 4),
      activite('tapis', 'marche', 3, 0),
      activite('plaider', 'tribunal', 1, 9),
    ]
    expect(activitesDuLieu(activites, 'marche').map((a) => a.cle)).toEqual(['criee', 'marchander'])
    expect(activitesDuLieu(activites, 'cafe')).toEqual([])
  })
})
