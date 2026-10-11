/**
 * Phase 8: the face-à-face against Rétor (cahier chapter 10). Shipped off behind the
 * `face_a_face` flag.
 *
 * Two rules of that chapter are visible in these types. The quota is a ledger, not a counter:
 * one row per session carrying its own outcome, and a session cut on our side keeps its row
 * while the month ignores it. And a debate is text, never audio: `tours_debat` holds the
 * written transcript the debrief reads, and nothing is ever stored of the voice itself.
 */
import { z } from 'zod'
import { IsoTimestampSchema, PgNumericSchema, UuidSchema } from './primitives.js'

export const TONS_ADVERSAIRE = ['ferme', 'provocateur', 'academique', 'bienveillant'] as const
export const TonAdversaireSchema = z.enum(TONS_ADVERSAIRE)
export type TonAdversaire = z.infer<typeof TonAdversaireSchema>

/**
 * Who the person hears. Two voices, kept as what they are rather than as the provider's own
 * names, so changing supplier or voice is a line of code and no data migration.
 */
export const VOIX_ADVERSAIRE = ['homme', 'femme'] as const
export const VoixAdversaireSchema = z.enum(VOIX_ADVERSAIRE)
export type VoixAdversaire = z.infer<typeof VoixAdversaireSchema>

export const TheseSchema = z.object({
  id: UuidSchema,
  cle: z.string().min(1),
  texte: z.string().min(1),
  ton_suggere: TonAdversaireSchema,
  ordre: z.int().positive(),
  actif: z.boolean(),
  provisoire: z.boolean(),
  cree_le: IsoTimestampSchema,
  modifie_le: IsoTimestampSchema,
})
export type These = z.output<typeof TheseSchema>

export const TheseEditableSchema = TheseSchema.omit({
  id: true,
  cree_le: true,
  modifie_le: true,
})
export type TheseEditable = z.output<typeof TheseEditableSchema>

export const ORIGINES_THESE = ['banque', 'personnelle'] as const
export const OrigineTheseSchema = z.enum(ORIGINES_THESE)
export type OrigineThese = z.infer<typeof OrigineTheseSchema>

export const STATUTS_DEBAT = ['ouverte', 'terminee', 'interrompue', 'abandonnee'] as const
export const StatutDebatSchema = z.enum(STATUTS_DEBAT)
export type StatutDebat = z.infer<typeof StatutDebatSchema>

/** What a finished session did to the monthly quota. `interrompue_par_nous` costs nothing. */
export const ISSUES_DEBAT = ['terminee', 'interrompue_par_nous', 'abandonnee'] as const
export const IssueDebatSchema = z.enum(ISSUES_DEBAT)
export type IssueDebat = z.infer<typeof IssueDebatSchema>

/** The one outcome that does not consume a session: our cut, our cost (chapter 10). */
export function consommeUneSession(issue: IssueDebat | null): boolean {
  return issue !== null && issue !== 'interrompue_par_nous'
}

/** A moment that worked, or one to take again. */
export const GENRES_MOMENT_DEBRIEF = ['force', 'a_reprendre'] as const
export const GenreMomentDebriefSchema = z.enum(GENRES_MOMENT_DEBRIEF)
export type GenreMomentDebrief = z.infer<typeof GenreMomentDebriefSchema>

/**
 * One moment of the debate: what kind it is, a short title, the words quoted from the
 * transcript with the number of the turn they come from, and one sentence on why it counted.
 */
export const MomentDebriefSchema = z.object({
  genre: GenreMomentDebriefSchema,
  titre: z.string(),
  tour: z.int().positive(),
  citation: z.string(),
  explication: z.string(),
})
export type MomentDebrief = z.output<typeof MomentDebriefSchema>

/**
 * Who argued better, read from the transcript by the model. The person contradicts the thesis,
 * Rétor defends it. Automatic, and the screen says so (chapter 11 on automatic verdicts).
 */
export const VAINQUEURS_DEBAT = ['personne', 'retor', 'egalite'] as const
export const VainqueurDebatSchema = z.enum(VAINQUEURS_DEBAT)
export type VainqueurDebat = z.infer<typeof VainqueurDebatSchema>

export const VerdictDebatSchema = z.object({
  vainqueur: VainqueurDebatSchema,
  raison: z.string(),
})
export type VerdictDebat = z.output<typeof VerdictDebatSchema>

/** The one thing to work on: a short title, then how. */
export const LevierDebriefSchema = z.object({
  titre: z.string(),
  conseil: z.string(),
})
export type LevierDebrief = z.output<typeof LevierDebriefSchema>

/**
 * The note at the end of a debate (E4), written from the transcript and never from audio.
 *
 * Two shapes are stored. The first (until 2026-10-11) wrote each moment as one sentence and the
 * thing to work on as `axe`; it read as the debate played back, with nothing on what worked or
 * who won. The second adds `bilan`, `verdict`, `moments_cites` (titled and quoted) and `levier`,
 * and still fills `moments` and `axe` with plain sentences: a phone has no update but a new
 * build, and one that only knows the first shape keeps showing a readable note.
 */
export const DebriefSchema = z.object({
  /** One sentence on the whole debate. Empty on the first shape. */
  bilan: z.string().default(''),
  /** Null on the first shape, and when the person said too little to judge. */
  verdict: VerdictDebatSchema.nullable().default(null),
  /** One sentence per moment, on both shapes. */
  moments: z.array(z.string()),
  /** The same moments, titled and quoted. Empty on the first shape. */
  moments_cites: z.array(MomentDebriefSchema).default([]),
  /** The thing to work on, as one sentence, on both shapes. */
  axe: z.string().default(''),
  /** The thing to work on, titled. Null on the first shape. */
  levier: LevierDebriefSchema.nullable().default(null),
  provisoire: z.boolean().default(false),
})
export type Debrief = z.output<typeof DebriefSchema>

export const DebatSchema = z.object({
  id: UuidSchema,
  utilisateur_id: UuidSchema,
  these_id: UuidSchema.nullable(),
  these_texte: z.string().min(1),
  origine_these: OrigineTheseSchema,
  ton_adversaire: z.string().min(1),
  voix_adversaire: VoixAdversaireSchema,
  duree_max_s: z.int().positive(),
  statut: StatutDebatSchema,
  issue: IssueDebatSchema.nullable(),
  secondes_parlees: PgNumericSchema,
  commence_le: IsoTimestampSchema,
  derniere_activite_le: IsoTimestampSchema,
  termine_le: IsoTimestampSchema.nullable(),
  debrief: DebriefSchema.nullable(),
  cree_le: IsoTimestampSchema,
  modifie_le: IsoTimestampSchema,
})
export type Debat = z.output<typeof DebatSchema>

export const LOCUTEURS = ['utilisateur', 'retor'] as const
export const LocuteurSchema = z.enum(LOCUTEURS)
export type Locuteur = z.infer<typeof LocuteurSchema>

export const TourDebatSchema = z.object({
  numero: z.int().positive(),
  locuteur: LocuteurSchema,
  texte: z.string(),
  duree_s: PgNumericSchema.nullable(),
})
export type TourDebat = z.output<typeof TourDebatSchema>

export const TranscriptionDebatSchema = z.array(TourDebatSchema)
export type TranscriptionDebat = z.output<typeof TranscriptionDebatSchema>

/** What `quota_debats()` answers: where the person stands this month. */
export const QuotaDebatsSchema = z.object({
  formule: z.string(),
  plafond: z.int().min(0),
  utilises: z.int().min(0),
  restants: z.int().min(0),
})
export type QuotaDebats = z.output<typeof QuotaDebatsSchema>

/** Reasons the database refuses to open a debate, carried in the error message. */
export const REFUS_DEBAT = [
  'compte_requis',
  'compte_suspendu',
  'face_a_face_eteint',
  'quota_epuise',
  'these_introuvable',
  'these_requise',
  'debat_en_cours',
] as const
export type RefusDebat = (typeof REFUS_DEBAT)[number]

export function lireRefusDebat(message: string): RefusDebat | null {
  return REFUS_DEBAT.find((refus) => message.includes(refus)) ?? null
}
