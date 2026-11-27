import { describe, expect, it } from 'vitest'
import { adresseDe, RUES_QUARTIER } from './quartier.js'

// A home that never moves: the same number gives the same street and house number on the phone
// and in the admin, for everyone who reads it.

describe('adresseDe', () => {
  it('puts the first twelve players at number 2, one per street, in order', () => {
    expect(adresseDe(1)).toEqual({ numero: 2, rue: 'rue des Tilleuls' })
    expect(adresseDe(2)).toEqual({ numero: 2, rue: 'rue Victor-Hugo' })
    expect(adresseDe(12)).toEqual({ numero: 2, rue: 'rue de la Gare' })
  })

  it('goes on at number 4, then 6, on the same twelve streets', () => {
    expect(adresseDe(13)).toEqual({ numero: 4, rue: 'rue des Tilleuls' })
    expect(adresseDe(24)).toEqual({ numero: 4, rue: 'rue de la Gare' })
    expect(adresseDe(25)).toEqual({ numero: 6, rue: 'rue des Tilleuls' })
    expect(adresseDe(1000)).toEqual({ numero: 168, rue: RUES_QUARTIER[(1000 - 1) % 12] })
  })

  it('holds twelve different streets', () => {
    expect(new Set(RUES_QUARTIER).size).toBe(12)
  })
})
