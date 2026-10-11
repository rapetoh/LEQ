import { describe, expect, it } from 'vitest'
import type { SujetArene } from '@leq/domaine'

import { semaineEnCours } from './semaineEnCours'

function sujet(surcharges: Partial<SujetArene>): SujetArene {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    cle: 'un',
    texte: 'Faut-il dire la vérité à tout prix ?',
    consigne: null,
    ordre: 1,
    duree_max_s: 90,
    prevu_le: null,
    prix: null,
    reprise_de: null,
    actif_le: null,
    ferme_le: null,
    provisoire: true,
    actif: true,
    resultat_notifie_le: null,
    cree_le: 'x',
    modifie_le: 'x',
    ...surcharges,
  }
}

describe('semaineEnCours', () => {
  it('is the week opened and not closed', () => {
    const ouverte = sujet({ id: 'b', actif_le: '2026-10-11T12:00:00Z' })
    expect(
      semaineEnCours([
        sujet({ id: 'a', actif_le: '2026-10-01T12:00:00Z', ferme_le: '2026-10-08T12:00:00Z' }),
        ouverte,
        sujet({ id: 'c' }),
      ]),
    ).toBe(ouverte)
  })

  it('is nothing when no week is open', () => {
    expect(semaineEnCours([sujet({})])).toBeNull()
  })
})
