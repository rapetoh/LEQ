import type { ActiviteVue, MaVille } from '@/services/ville/donnees'
import {
  activiteSilencieuse,
  compterSceneParlee,
  sceneParlee,
  scenesRestantes,
} from '@/services/ville/voixHaute'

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

// On 2026-12-24 the home said « Juger · Sans parler » for a « Juger » scene that ends on a sentence
// said aloud, and a place's sheet put « Sans parler » on « Juger » and « Observer », whose scenes
// are all spoken. The database reads it from each scene's steps now.
const JUGER: ActiviteVue = {
  id: 'a1',
  cle: 'juger',
  lieu: 'tribunal',
  titre: 'Juger',
  description: '',
  mecanique: 'juger',
  competences: [],
  ordre: 1,
  scenarios: 3,
  gagnes: 0,
}

describe('sceneParlee', () => {
  it("takes the scene's own word over its activity's mechanic", () => {
    expect(sceneParlee(true, JUGER)).toBe(true)
    expect(sceneParlee(false, { ...JUGER, mecanique: 'plaider' })).toBe(false)
  })

  it('falls back on the mechanic for a city read before the database said it', () => {
    expect(sceneParlee(undefined, JUGER)).toBe(false)
    expect(sceneParlee(undefined, { ...JUGER, mecanique: 'plaider' })).toBe(true)
    expect(sceneParlee(undefined, null)).toBe(false)
  })
})

describe('activiteSilencieuse', () => {
  it('is silent only when none of its scenes is spoken', () => {
    expect(activiteSilencieuse({ ...JUGER, parlees: 3 })).toBe(false)
    expect(activiteSilencieuse({ ...JUGER, mecanique: 'choisir', scenarios: 47, parlees: 6 })).toBe(
      false,
    )
    expect(activiteSilencieuse({ ...JUGER, parlees: 0 })).toBe(true)
  })

  it('reads the mechanic when the count is not there', () => {
    expect(activiteSilencieuse(JUGER)).toBe(true)
    expect(activiteSilencieuse({ ...JUGER, mecanique: 'plaider' })).toBe(false)
  })
})
