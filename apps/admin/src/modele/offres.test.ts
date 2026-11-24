import { describe, expect, it } from 'vitest'

import {
  dateLongue,
  finOffre,
  formuleApresRetrait,
  formulesAOffrir,
  offreDe,
  type LigneAbonnement,
} from './offres'

// A plan offered from the admin: when it ends, which offer a person has, what can be offered,
// and what a person keeps once the offer is removed.

const GRATUIT = { cle: 'gratuit', nom: 'Gratuit', ordre: 1, actif: true }
const COMPLET = { cle: 'complet', nom: 'Complet', ordre: 2, actif: true }
const ANCIENNE = { cle: 'ancienne', nom: 'Ancienne', ordre: 3, actif: false }
const MAINTENANT = new Date(2026, 10, 24, 14, 30)

describe('when an offer ends', () => {
  it('ends the same day months later, at the end of that day', () => {
    expect(finOffre('un_mois', MAINTENANT)).toEqual(new Date(2026, 11, 24, 23, 59, 59, 999))
    expect(finOffre('trois_mois', MAINTENANT)).toEqual(new Date(2027, 1, 24, 23, 59, 59, 999))
    expect(finOffre('un_an', MAINTENANT)).toEqual(new Date(2027, 10, 24, 23, 59, 59, 999))
    expect(finOffre('sans_fin', MAINTENANT)).toBeNull()
  })

  it('ends on the last day of a shorter month', () => {
    expect(finOffre('trois_mois', new Date(2026, 10, 30))).toEqual(
      new Date(2027, 1, 28, 23, 59, 59, 999),
    )
    expect(finOffre('six_mois', new Date(2027, 7, 31))).toEqual(
      new Date(2028, 1, 29, 23, 59, 59, 999),
    )
  })

  it('is written as French writes a date, the first of the month included', () => {
    expect(dateLongue(new Date(2027, 2, 12))).toBe('12 mars 2027')
    expect(dateLongue(new Date(2027, 2, 1))).toBe('1er mars 2027')
  })
})

describe('the offer a person has', () => {
  const lignes: LigneAbonnement[] = [
    { utilisateur_id: 'a', formule: 'complet', source: 'manuel', actif_jusqu_a: null },
    {
      utilisateur_id: 'b',
      formule: 'complet',
      source: 'manuel',
      actif_jusqu_a: '2026-11-01T00:00:00Z',
    },
    {
      utilisateur_id: 'c',
      formule: 'complet',
      source: 'revenuecat',
      actif_jusqu_a: '2027-01-01T00:00:00Z',
    },
    {
      utilisateur_id: 'c',
      formule: 'complet',
      source: 'manuel',
      actif_jusqu_a: '2027-03-12T22:59:59Z',
    },
  ]

  it('is the offer in force, never one that has ended nor a store subscription', () => {
    expect(offreDe(lignes, 'a', MAINTENANT)).toEqual({ formule: 'complet', jusquA: null })
    expect(offreDe(lignes, 'b', MAINTENANT)).toBeNull()
    expect(offreDe(lignes, 'c', MAINTENANT)).toEqual({
      formule: 'complet',
      jusquA: new Date('2027-03-12T22:59:59Z'),
    })
    expect(offreDe(lignes, 'z', MAINTENANT)).toBeNull()
  })

  it('offers the active tiers, the free one aside', () => {
    expect(formulesAOffrir([COMPLET, ANCIENNE, GRATUIT])).toEqual([COMPLET])
  })

  it('says what is kept once the offer goes: the store plan, or the free tier', () => {
    const formules = [GRATUIT, COMPLET]
    expect(formuleApresRetrait(lignes, 'c', formules, MAINTENANT)).toEqual({
      formule: COMPLET,
      parAbonnement: true,
    })
    expect(formuleApresRetrait(lignes, 'a', formules, MAINTENANT)).toEqual({
      formule: GRATUIT,
      parAbonnement: false,
    })
    expect(formuleApresRetrait(lignes, 'c', formules, new Date(2027, 1, 1))).toEqual({
      formule: GRATUIT,
      parAbonnement: false,
    })
  })
})
