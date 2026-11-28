// A report a player sent from a house of La Ville (docs/DATA-MODEL.md, `signalements`), with the
// two people it is about: who sent it and who it is about, each with their first name and the
// address of their house, written the way the phone writes it.

import { adresseDe, MotifSignalementSchema, StatutSignalementSchema } from '@leq/domaine'
import { z } from 'zod'
import { fr } from '../fr'

const PersonneSchema = z.object({
  id: z.string(),
  prenom: z.string().nullable(),
  adresse: z.number().int().positive().nullable().optional(),
  suspendu_le: z.string().nullable().optional(),
})
export type PersonneSignalement = z.infer<typeof PersonneSchema>

export const SignalementVuSchema = z.object({
  id: z.string(),
  motif: MotifSignalementSchema,
  detail: z.string().nullable(),
  statut: StatutSignalementSchema,
  cree_le: z.string(),
  traite_le: z.string().nullable(),
  /** Null when the account that sent it is gone. */
  auteur: PersonneSchema.nullable(),
  cible: PersonneSchema.nullable(),
})
export type SignalementVu = z.infer<typeof SignalementVuSchema>

export type FiltreSignalements = 'ouvert' | 'traite' | 'tous'

/** The reports of a filter: the open ones first, the newest first within each. */
export function signalementsAffiches(
  lignes: readonly SignalementVu[],
  filtre: FiltreSignalements,
): SignalementVu[] {
  return lignes
    .filter((s) => filtre === 'tous' || s.statut === filtre)
    .sort(
      (a, b) =>
        Number(a.statut === 'traite') - Number(b.statut === 'traite') ||
        Date.parse(b.cree_le) - Date.parse(a.cree_le),
    )
}

/** « 4 rue Victor-Hugo », or null for a person who has no house yet. */
export function adresseDePersonne(p: PersonneSignalement | null): string | null {
  if (!p?.adresse) return null
  const { numero, rue } = adresseDe(p.adresse)
  return fr.signalements.adresse(numero, rue)
}

/** « Camille · 4 rue Victor-Hugo »: the first name the profile carries, and the house. */
export function quiEst(p: PersonneSignalement | null): string {
  return [p?.prenom?.trim() || fr.signalements.sansPrenom, adresseDePersonne(p)]
    .filter(Boolean)
    .join(' · ')
}
