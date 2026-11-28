import { describe, expect, it } from 'vitest'
import { adresseDePersonne, quiEst, signalementsAffiches, type SignalementVu } from './signalements'

// The reports of La Ville's houses: the open ones first, and each person named by their first
// name and their house, written as the phone writes it.

const NB = ' '

const signalement = (
  id: string,
  statut: 'ouvert' | 'traite',
  cree_le: string,
  extra: Partial<SignalementVu> = {},
): SignalementVu => ({
  id,
  motif: 'harcelement',
  detail: null,
  statut,
  cree_le,
  traite_le: statut === 'traite' ? '2026-11-27T10:00:00Z' : null,
  auteur: { id: 'a', prenom: 'Alix', adresse: 1 },
  cible: { id: 'c', prenom: 'Camille', adresse: 14, suspendu_le: null },
  ...extra,
})

describe('signalementsAffiches', () => {
  const lignes = [
    signalement('ancien-traite', 'traite', '2026-11-20T10:00:00Z'),
    signalement('ancien-ouvert', 'ouvert', '2026-11-21T10:00:00Z'),
    signalement('recent-traite', 'traite', '2026-11-26T10:00:00Z'),
    signalement('recent-ouvert', 'ouvert', '2026-11-25T10:00:00Z'),
  ]

  it('keeps the open ones, newest first', () => {
    expect(signalementsAffiches(lignes, 'ouvert').map((s) => s.id)).toEqual([
      'recent-ouvert',
      'ancien-ouvert',
    ])
    expect(signalementsAffiches(lignes, 'traite').map((s) => s.id)).toEqual([
      'recent-traite',
      'ancien-traite',
    ])
  })

  it('puts every open report before the handled ones when showing all', () => {
    expect(signalementsAffiches(lignes, 'tous').map((s) => s.id)).toEqual([
      'recent-ouvert',
      'ancien-ouvert',
      'recent-traite',
      'ancien-traite',
    ])
  })
})

describe('who a report is about', () => {
  it('names the person by first name and house', () => {
    expect(quiEst({ id: 'c', prenom: 'Camille', adresse: 14 })).toBe(
      `Camille · 4${NB}rue Victor-Hugo`,
    )
    expect(adresseDePersonne({ id: 'a', prenom: null, adresse: 1 })).toBe(`2${NB}rue des Tilleuls`)
  })

  it('says when there is no first name, and leaves out a house that does not exist', () => {
    expect(quiEst({ id: 'c', prenom: null, adresse: 13 })).toBe(
      `Sans prénom · 4${NB}rue des Tilleuls`,
    )
    expect(quiEst({ id: 'c', prenom: 'Camille', adresse: null })).toBe('Camille')
    expect(adresseDePersonne(null)).toBeNull()
  })
})
