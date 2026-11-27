/**
 * Le quartier (docs/VILLE.md, 2026-11-27): the other players of La Ville, each in a house at a
 * permanent address. The address is a number given once (`profils.adresse`); the street and the
 * house number are read from it here, so the phone and the admin write the same home the same
 * way. The street names are French a person reads, so `npm run strings` checks them.
 */
import { z } from 'zod'

/** The twelve streets of the neighbourhood: `rues[(adresse - 1) % 12]`. */
export const RUES_QUARTIER = [
  'rue des Tilleuls',
  'rue Victor-Hugo',
  'allée des Acacias',
  'rue du Moulin',
  'avenue Jean-Jaurès',
  'rue des Écoles',
  'impasse des Lilas',
  'rue de la Fontaine',
  'chemin des Vignes',
  'rue Pasteur',
  'rue du Lavoir',
  'rue de la Gare',
] as const

export type AdresseQuartier = { numero: number; rue: string }

/**
 * The street and house number of an address: the first twelve players live at number 2 of each
 * street, the next twelve at number 4, and so on, even numbers only, one side of the street.
 */
export function adresseDe(adresse: number): AdresseQuartier {
  const rang = Math.max(1, Math.floor(adresse)) - 1
  return {
    numero: 2 + 2 * Math.floor(rang / RUES_QUARTIER.length),
    rue: RUES_QUARTIER[rang % RUES_QUARTIER.length]!,
  }
}

/** Why a player is reported (`signalements.motif`). */
export const MOTIFS_SIGNALEMENT = ['nom', 'harcelement', 'autre'] as const
export const MotifSignalementSchema = z.enum(MOTIFS_SIGNALEMENT)
export type MotifSignalement = z.infer<typeof MotifSignalementSchema>

/** The longest `signalements.detail` the database keeps. */
export const DETAIL_SIGNALEMENT_MAX = 500

export const STATUTS_SIGNALEMENT = ['ouvert', 'traite'] as const
export const StatutSignalementSchema = z.enum(STATUTS_SIGNALEMENT)
export type StatutSignalement = z.infer<typeof StatutSignalementSchema>
