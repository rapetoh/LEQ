/**
 * The journal (docs/DATA-MODEL.md « Le journal »): the rows answered by `mon_journal()`, one per
 * performance of the caller, newest first, and the families its filter chips are made of.
 */
import { z } from 'zod'
import { IsoTimestampSchema, PgNumericSchema, UuidSchema } from './primitives.js'

/** A recorded take (four kinds), a scene of La Ville, a face-à-face, a duel. */
export const GENRES_JOURNAL = [
  'diagnostic',
  'defi',
  'jeu',
  'arene',
  'partie',
  'debat',
  'duel',
] as const
export const GenreJournalSchema = z.enum(GENRES_JOURNAL)
export type GenreJournal = z.infer<typeof GenreJournalSchema>

/** What a performance gave, when it gave something to show. */
export const ISSUES_JOURNAL = [
  'gagnee',
  'perdue',
  'reussie',
  'manquee',
  'egalite',
  'sans_verdict',
  'expiree',
  'en_attente',
  'publiee',
  'echec',
] as const
export const IssueJournalSchema = z.enum(ISSUES_JOURNAL)
export type IssueJournal = z.infer<typeof IssueJournalSchema>

/** The filter chips, in the order they are drawn. */
export const FAMILLES_JOURNAL = ['ville', 'defis', 'arene', 'debats'] as const
export const FamilleJournalSchema = z.enum(FAMILLES_JOURNAL)
export type FamilleJournal = z.infer<typeof FamilleJournalSchema>

export function familleDuGenre(genre: GenreJournal): FamilleJournal {
  switch (genre) {
    case 'partie':
      return 'ville'
    case 'arene':
    case 'duel':
      return 'arene'
    case 'debat':
      return 'debats'
    case 'diagnostic':
    case 'defi':
    case 'jeu':
      return 'defis'
  }
}

const EntierSchema = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() !== '' ? Number(v) : v),
  z.number().int(),
)

/** One row of `mon_journal()`. */
export const LigneJournalSchema = z.object({
  genre: GenreJournalSchema,
  /** The take, the play, the debate or the duel: what the row opens. */
  id: UuidSchema,
  quand: IsoTimestampSchema,
  /** The défi, the scenario, the thesis, the subject; null for the diagnostic. */
  titre: z.string().nullable(),
  /** The act of a défi, the place of a scene, the other side of a duel. */
  sous_titre: z.string().nullable(),
  /** A value a newer server may add reads as nothing rather than dropping the row. */
  issue: IssueJournalSchema.nullable().catch(null),
  /** A duel's own take. */
  tentative_id: UuidSchema.nullable(),
  /** The take's status (abandon_technique opens the failure screen), the debate's status. */
  statut: z.string().nullable(),
  /** The difficulty a scene was played at, 1 to 4. */
  rang: EntierSchema.nullable(),
  mecanique: z.string().nullable(),
  parlee: z.boolean().nullable(),
  mots_par_minute: PgNumericSchema.nullable(),
  bequilles: EntierSchema.nullable(),
  duree_parole_s: PgNumericSchema.nullable(),
})
export type LigneJournal = z.output<typeof LigneJournalSchema>

/**
 * Reads a page: a row this build does not know (a genre added later) is left out, never the
 * whole page.
 */
export function lireLignesJournal(donnees: unknown): LigneJournal[] {
  if (!Array.isArray(donnees)) return []
  const lignes: LigneJournal[] = []
  for (const brut of donnees) {
    const lu = LigneJournalSchema.safeParse(brut)
    if (lu.success) lignes.push(lu.data)
  }
  return lignes
}

/** The answer of `mon_journal_familles()`, unknown families dropped, in chip order. */
export function lireFamillesJournal(donnees: unknown): FamilleJournal[] {
  if (!Array.isArray(donnees)) return []
  return FAMILLES_JOURNAL.filter((famille) => donnees.includes(famille))
}
