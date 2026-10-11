import { describe, expect, it } from 'vitest'
import type { SujetArene } from '@leq/domaine'

import { jourDeLaSemaine, semaineAMontrer, semaineEnCours } from './semaineEnCours'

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

describe('jourDeLaSemaine', () => {
  const maintenant = new Date('2026-10-11T12:00:00Z')

  it("compte le jour comme la carte de l'application", () => {
    expect(jourDeLaSemaine('2026-10-11T08:00:00Z', 7, maintenant)).toBe(1)
    expect(jourDeLaSemaine('2026-10-08T12:00:00Z', 7, maintenant)).toBe(4)
  })

  it('ne dépasse jamais la durée de la semaine', () => {
    expect(jourDeLaSemaine('2026-09-01T12:00:00Z', 7, maintenant)).toBe(7)
  })

  it('montre le premier jour pour une semaine pas encore ouverte', () => {
    expect(jourDeLaSemaine(null, 7, maintenant)).toBe(1)
  })
})

describe('semaineAMontrer', () => {
  const maintenant = new Date('2026-10-11T12:00:00Z')
  const courante = sujet({ id: 'a', cle: 'courante', actif_le: '2026-10-10T00:00:00Z' })
  const prochaine = sujet({ id: 'b', cle: 'prochaine', ordre: 4, prix: '2 heures avec Rebecca' })
  const plusTard = sujet({ id: 'c', cle: 'plus_tard', ordre: 9, prix: 'Un livre' })

  it('montre la semaine en cours quand elle a un prix', () => {
    const avecPrix = { ...courante, prix: 'Un livre' }
    expect(semaineAMontrer([avecPrix, prochaine], maintenant)).toEqual({
      sujet: avecPrix,
      enCours: true,
    })
  })

  it("montre la prochaine semaine avec un prix quand la semaine en cours n'en a pas", () => {
    expect(semaineAMontrer([courante, plusTard, prochaine], maintenant)).toEqual({
      sujet: prochaine,
      enCours: false,
    })
  })

  it("montre la semaine en cours, sans prix, quand aucune semaine n'en a", () => {
    expect(semaineAMontrer([courante], maintenant)).toEqual({ sujet: courante, enCours: true })
  })
})
