// What Rebecca dictates for the community pages of the admin (Annonces, Ateliers, Récompenses):
// one draft per call, the shape the page's form takes. The server checks the model's answer
// against these before it leaves; the admin checks it again when it arrives, then fills the
// form she corrects and saves. Nothing here is a row: the row is what she saves.
import { z } from 'zod'

import { TypeRecompenseSchema } from './progres.js'

export const BrouillonAnnonceSchema = z.object({
  titre: z.string().max(80),
  corps: z.string().max(240),
})
export type BrouillonAnnonce = z.output<typeof BrouillonAnnonceSchema>

export const ReponseDicteeAnnonceSchema = z.object({
  texte: z.string(),
  brouillon: BrouillonAnnonceSchema,
})
export type ReponseDicteeAnnonce = z.output<typeof ReponseDicteeAnnonceSchema>

/**
 * A workshop as she describes it. The date and the hour are apart and may each be empty: she
 * often gives one without the other, and an hour the model made up is worse than a field left
 * for her to fill.
 */
export const BrouillonAtelierSchema = z.object({
  titre: z.string(),
  /** `YYYY-MM-DD`, or empty. */
  date: z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
  /** `HH:MM`, or empty. */
  heure: z.union([z.literal(''), z.string().regex(/^\d{2}:\d{2}$/)]),
  en_ligne: z.boolean(),
  lieu: z.string(),
  places: z.int().positive().nullable(),
  description: z.string(),
  lien: z.string().nullable(),
})
export type BrouillonAtelier = z.output<typeof BrouillonAtelierSchema>

export const ReponseDicteeAtelierSchema = z.object({
  texte: z.string(),
  brouillon: BrouillonAtelierSchema,
})
export type ReponseDicteeAtelier = z.output<typeof ReponseDicteeAtelierSchema>

/** A reward as she describes it. A cost or a cap she did not say stays null. */
export const BrouillonRecompenseSchema = z.object({
  titre: z.string(),
  type: TypeRecompenseSchema,
  sous_titre: z.string(),
  description: z.string(),
  cout_points: z.int().positive().nullable(),
  plafond_par_mois: z.int().positive().nullable(),
})
export type BrouillonRecompense = z.output<typeof BrouillonRecompenseSchema>

export const ReponseDicteeRecompenseSchema = z.object({
  texte: z.string(),
  brouillon: BrouillonRecompenseSchema,
})
export type ReponseDicteeRecompense = z.output<typeof ReponseDicteeRecompenseSchema>
