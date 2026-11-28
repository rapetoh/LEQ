/**
 * Le quartier (docs/VILLE.md, « Le quartier », 2026-11-27): the other players of La Ville. Their
 * houses as `voisins_ville()` answers them, the blocks and the reports, and what the database
 * refuses. Shown only with the flags `ville` and `quartier` on. The twelve street names are here
 * too, French a person reads (`npm run strings` checks them): the phone and the admin's
 * « Signalements » both write a house's address, and must write it the same way.
 */
import { z } from 'zod'

import { IsoTimestampSchema, UuidSchema } from './primitives.js'
import { ApparenceSchema } from './ville.js'

/** Houses in one city at most: the people with a duel open first, then the latest players. */
export const VOISINS_PAR_VILLE = 24

/** The streets of the outer ring, in the order addresses are given along them. */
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

export const NOMBRE_RUES_QUARTIER = RUES_QUARTIER.length

/**
 * Where an address stands: the street, as an index into the twelve names, and the number on it,
 * even from 2. Addresses 1 to 12 are number 2 of each street, 13 to 24 number 4, and so on, so
 * the same address reads the same for everyone who sees it.
 */
export function rueEtNumero(adresse: number): { rue: number; numero: number } {
  const rang = Math.max(1, Math.floor(adresse)) - 1
  return {
    rue: rang % NOMBRE_RUES_QUARTIER,
    numero: 2 + 2 * Math.floor(rang / NOMBRE_RUES_QUARTIER),
  }
}

/** The street by its name and the number on it: « 4 » and « rue Victor-Hugo » for 14. */
export function adresseDe(adresse: number): { numero: number; rue: string } {
  const { rue, numero } = rueEtNumero(adresse)
  return { numero, rue: RUES_QUARTIER[rue]! }
}

export const AccordSchema = z.enum(['il', 'elle'])

/** The best career a player reached: the key of `carrieres` and the rank, 1 to 5. */
export const CarriereVoisinSchema = z.object({
  cle: z.string().min(1),
  rang: z.int().min(1).max(5),
})

export const CompetenceVoisinSchema = z.object({
  competence: z.string().min(1),
  /** The distinct scenes won with it, each worth the best difficulty won (1 to 4). */
  points: z.int().min(0),
})

/** A scene won lately. A private scene (« Ton vrai rendez-vous ») never appears here. */
export const SceneGagneeVoisinSchema = z.object({
  scenario_id: UuidSchema,
  titre: z.string(),
  /** The key of the place it is played in. */
  lieu: z.string(),
  rang: z.int().min(1).max(4),
  joue_le: IsoTimestampSchema,
})

/** One house of the caller's city, as `voisins_ville()` answers it. */
export const VoisinVilleSchema = z.object({
  /** The player. `voisin:` followed by it is the house's key on the map. */
  id: UuidSchema,
  /** Only under « Publier sous mon prénom et ma photo »; otherwise the house shows its address. */
  prenom: z.string().nullable(),
  adresse: z.int().positive(),
  /** The player's character, standing at the door. There is never a photo. */
  apparence: ApparenceSchema,
  accord: AccordSchema.nullable(),
  /** Null before any reputation in any career. */
  carriere: CarriereVoisinSchema.nullable(),
  /** The distinct scenes won, a private one counted. */
  victoires: z.int().min(0),
  /** The three strongest skills, strongest first. */
  competences: z.array(CompetenceVoisinSchema).max(3),
  /** The last three scenes won, latest first. */
  recentes: z.array(SceneGagneeVoisinSchema).max(3),
  /** The duel open between the caller and this player, if there is one. */
  duel_en_cours: UuidSchema.nullable(),
})
export type VoisinVille = z.output<typeof VoisinVilleSchema>

/**
 * Reads what `voisins_ville()` answers. A house the phone could not draw is left out, never the
 * whole neighbourhood; anything that is not a list reads as an empty one. Never throws.
 */
export function lireVoisinsVille(donnees: unknown): VoisinVille[] {
  if (!Array.isArray(donnees)) return []
  return donnees.flatMap((ligne) => {
    const voisin = VoisinVilleSchema.safeParse(ligne)
    return voisin.success ? [voisin.data] : []
  })
}

/** Someone the caller blocked, as `mes_blocages()` answers it, named as their house names them. */
export const BlocageVuSchema = z.object({
  id: UuidSchema,
  prenom: z.string().nullable(),
  adresse: z.int().positive().nullable(),
  apparence: ApparenceSchema.nullable(),
  bloque_le: IsoTimestampSchema,
})
export type BlocageVu = z.output<typeof BlocageVuSchema>

/** `nom`: the first name on the house is offensive. */
export const MOTIFS_SIGNALEMENT = ['nom', 'harcelement', 'autre'] as const
export const MotifSignalementSchema = z.enum(MOTIFS_SIGNALEMENT)
export type MotifSignalement = z.infer<typeof MotifSignalementSchema>

export const STATUTS_SIGNALEMENT = ['ouvert', 'traite'] as const
export const StatutSignalementSchema = z.enum(STATUTS_SIGNALEMENT)
export type StatutSignalement = z.infer<typeof StatutSignalementSchema>

export const LONGUEUR_MAX_DETAIL_SIGNALEMENT = 500
/** What the person adds to a report, before it is sent: trimmed, 500 characters at most. */
export const DetailSignalementSchema = z.string().trim().max(LONGUEUR_MAX_DETAIL_SIGNALEMENT)

/** A row of `signalements`, as the admin reads it. */
export const SignalementSchema = z.object({
  id: UuidSchema,
  /** Null once the author's account is deleted: the report stays for Rebecca. */
  auteur_id: UuidSchema.nullable(),
  cible_id: UuidSchema,
  motif: MotifSignalementSchema,
  detail: z.string().max(LONGUEUR_MAX_DETAIL_SIGNALEMENT).nullable(),
  statut: StatutSignalementSchema,
  /** Written by the database when `statut` becomes `traite`, whatever the update sent. */
  traite_par: UuidSchema.nullable(),
  traite_le: IsoTimestampSchema.nullable(),
  cree_le: IsoTimestampSchema,
})
export type Signalement = z.output<typeof SignalementSchema>

/**
 * Reasons the neighbourhood's functions refuse, carried in the error message. `defier_joueur`
 * also answers the duel refusals of `REFUS_ARENE` (`compte_requis`, `compte_suspendu`,
 * `sujet_requis`, `duel_sur_soi`) and `duels_eteints`.
 *
 * - `joueur_introuvable`: the player is not in the caller's city (hidden, blocked either way,
 *   suspended, no finished play, or no such account), said the same way for all of them;
 * - `hors_du_quartier`: the caller has no house the other could reach (no character, no finished
 *   play, or « Apparaître dans la ville » off), so they challenge nobody;
 * - `duel_en_cours`: a duel is already open between the two.
 */
export const REFUS_QUARTIER = [
  'quartier_eteint',
  'joueur_introuvable',
  'hors_du_quartier',
  'duel_en_cours',
  'trop_de_defis',
  'blocage_sur_soi',
  'signalement_sur_soi',
  'motif_inconnu',
  'detail_trop_long',
  'deja_signale',
] as const
export type RefusQuartier = (typeof REFUS_QUARTIER)[number]

export function lireRefusQuartier(message: string): RefusQuartier | null {
  return REFUS_QUARTIER.find((refus) => message.includes(refus)) ?? null
}
