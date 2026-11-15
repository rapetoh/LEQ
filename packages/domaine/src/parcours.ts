/**
 * Phase 4: the path. Banks (`modeles_actes`, `defis`, `exercices`), the path of one
 * person (`parcours`, `actes`, `etapes`), `abonnements`, and the JSON answered by
 * `etape_du_jour()`.
 */
import { z } from 'zod'
import { JeuSchema } from './jeux.js'
import { IsoTimestampSchema, PgNumericSchema, UuidSchema } from './primitives.js'

export const FORMATS_DEFI = ['standard', 'texte', 'long', 'jeu'] as const
export const FormatDefiSchema = z.enum(FORMATS_DEFI)
export type FormatDefi = z.infer<typeof FormatDefiSchema>

export const STATUTS_ACTE = ['a_venir', 'en_cours', 'traverse'] as const
export const StatutActeSchema = z.enum(STATUTS_ACTE)
export type StatutActe = z.infer<typeof StatutActeSchema>

export const STATUTS_ETAPE = ['verrouillee', 'disponible', 'validee'] as const
export const StatutEtapeSchema = z.enum(STATUTS_ETAPE)
export type StatutEtape = z.infer<typeof StatutEtapeSchema>

/**
 * The tiers live in `formules`, one row each, so a third one is a setting and not a release
 * (meeting of 12 September 2026). The key is whatever Rebecca named it; `gratuit` is the one
 * everybody has without paying and the only one the code still names.
 */
export const FORMULE_PAR_DEFAUT = 'gratuit'
export const FormuleSchema = z.string().min(1)
export type Formule = z.infer<typeof FormuleSchema>

/** One tier, as the application reads it. */
export const FormuleDetailSchema = z.object({
  cle: z.string().min(1),
  nom: z.string().min(1),
  ordre: z.int(),
  etapes_par_jour: z.int().min(0),
  /** Spoken scenes of La Ville a day; 0 for no limit. A scene played without speaking never counts. */
  scenes_parlees_par_jour: z.int().min(0),
  debats_par_mois: z.int().min(0),
  duree_debat_s: z.int().positive(),
  acces_communaute: z.boolean(),
  produit_store: z.string().nullable(),
  actif: z.boolean(),
})
export type FormuleDetail = z.output<typeof FormuleDetailSchema>

export const RAISONS_RYTHME = [
  'ok',
  'limite_jour',
  'limite_essais',
  'aucune_etape',
  'parcours_termine',
] as const
export const RaisonRythmeSchema = z.enum(RAISONS_RYTHME)
export type RaisonRythme = z.infer<typeof RaisonRythmeSchema>

export const AppuiPlanSchema = z.object({ titre: z.string(), detail: z.string().default('') })
export type AppuiPlan = z.infer<typeof AppuiPlanSchema>

export const ModeleActeSchema = z.object({
  ordre: z.int().positive(),
  titre: z.string().min(1),
  sous_titre: z.string().nullable(),
  /** The goal stated up front. Set, the act is a long-form arc (meeting of 12 September 2026). */
  objectif: z.string().nullable(),
  cree_le: IsoTimestampSchema,
  modifie_le: IsoTimestampSchema,
})
export type ModeleActe = z.output<typeof ModeleActeSchema>

export const DefiSchema = z.object({
  id: UuidSchema,
  cle: z.string().min(1),
  ordre_acte: z.int().positive(),
  ordre: z.int().positive(),
  format: FormatDefiSchema,
  titre: z.string().min(1),
  consigne: z.string().min(1),
  focus: z.string().nullable(),
  plan: z.array(AppuiPlanSchema),
  texte_a_lire: z.string().nullable(),
  duree_lecture_s: z.int().positive().nullable(),
  duree_preparation_s: z.int().positive().nullable(),
  duree_max_s: z.int().positive(),
  points: z.int().min(0),
  competence: z.string().min(1),
  seuil_reussite: PgNumericSchema,
  provisoire: z.boolean(),
  actif: z.boolean(),
  /** For everyone. False: the défi enters a path only when a path rule asks for it. */
  obligatoire: z.boolean().default(true),
  /** The game, for a défi of format `jeu` (2026-10-11); null for every other format. */
  jeu: JeuSchema.nullable().default(null),
  cree_le: IsoTimestampSchema,
  modifie_le: IsoTimestampSchema,
})
export type Defi = z.output<typeof DefiSchema>

/** What the admin writes for a défi (id and timestamps are the database's). */
export const DefiEditableSchema = DefiSchema.omit({ id: true, cree_le: true, modifie_le: true })
export type DefiEditable = z.output<typeof DefiEditableSchema>

export const ExerciceSchema = z.object({
  id: UuidSchema,
  cle: z.string().min(1),
  titre: z.string().min(1),
  consigne: z.string().min(1),
  duree_s: z.int().positive(),
  competence: z.string().min(1),
  provisoire: z.boolean(),
  actif: z.boolean(),
  cree_le: IsoTimestampSchema,
  modifie_le: IsoTimestampSchema,
})
export type Exercice = z.output<typeof ExerciceSchema>
export const ExerciceEditableSchema = ExerciceSchema.omit({
  id: true,
  cree_le: true,
  modifie_le: true,
})
export type ExerciceEditable = z.output<typeof ExerciceEditableSchema>

export const ParcoursSchema = z.object({
  id: UuidSchema,
  utilisateur_id: UuidSchema,
  source: z.enum(['statique', 'genere']),
  version_regles: z.string().nullable(),
  genere_le: IsoTimestampSchema,
})
export type Parcours = z.output<typeof ParcoursSchema>

export const ActeSchema = z.object({
  id: UuidSchema,
  parcours_id: UuidSchema,
  ordre: z.int().positive(),
  titre: z.string(),
  sous_titre: z.string().nullable(),
  statut: StatutActeSchema,
  traverse_le: IsoTimestampSchema.nullable(),
})
export type Acte = z.output<typeof ActeSchema>

export const EtapeSchema = z.object({
  id: UuidSchema,
  parcours_id: UuidSchema,
  acte_id: UuidSchema,
  ordre_global: z.int().positive(),
  ordre: z.int().positive(),
  defi_id: UuidSchema,
  seuil_reussite: PgNumericSchema,
  statut: StatutEtapeSchema,
  nombre_echecs: z.int().min(0),
  rattrapage_propose: z.boolean(),
  validee_le: IsoTimestampSchema.nullable(),
  tentative_validante_id: UuidSchema.nullable(),
})
export type Etape = z.output<typeof EtapeSchema>

export const AbonnementSchema = z.object({
  utilisateur_id: UuidSchema,
  formule: FormuleSchema,
  source: z.enum(['manuel', 'revenuecat']),
  actif_jusqu_a: IsoTimestampSchema.nullable(),
  cree_le: IsoTimestampSchema,
  modifie_le: IsoTimestampSchema,
})
export type Abonnement = z.output<typeof AbonnementSchema>

/** The JSON answered by `etape_du_jour()`. */
export const RythmeSchema = z.object({
  jour: z.string(),
  fuseau_horaire: z.string(),
  etapes_validees_aujourdhui: z.int().min(0),
  essais_aujourdhui: z.int().min(0),
  limite_etapes: z.int().min(0),
  limite_essais: z.int().min(0),
  peut_enregistrer: z.boolean(),
  raison: RaisonRythmeSchema,
})
export type Rythme = z.infer<typeof RythmeSchema>

export const EtapeDuJourSchema = z.object({
  formule: FormuleSchema,
  rythme: RythmeSchema,
  etape: z
    .object({
      id: UuidSchema,
      ordre_global: z.int().positive(),
      ordre: z.int().positive(),
      statut: StatutEtapeSchema,
      nombre_echecs: z.int().min(0),
      rattrapage_propose: z.boolean(),
      seuil_reussite: PgNumericSchema,
      nb_etapes_acte: z.int().min(0),
    })
    .nullable(),
  acte: z
    .object({
      id: UuidSchema,
      ordre: z.int().positive(),
      titre: z.string(),
      sous_titre: z.string().nullable(),
    })
    .nullable(),
  defi: DefiSchema.omit({
    ordre_acte: true,
    ordre: true,
    actif: true,
    obligatoire: true,
    seuil_reussite: true,
    cree_le: true,
    modifie_le: true,
  }).nullable(),
})
export type EtapeDuJour = z.output<typeof EtapeDuJourSchema>

/** French labels of the formats, for the brief and the admin. */
export const NOMS_FORMAT: Readonly<Record<FormatDefi, string>> = {
  standard: 'Défi',
  texte: 'Défi texte',
  long: 'Grand format',
  jeu: 'Jeu',
}

// ---------------------------------------------------------------------------------------------
// Table `regles_parcours`: Rebecca's path rules (cahier chapter 4). If an onboarding answer, or a
// measure of the diagnostic, then add a défi to the path, or add it and put it first in its act.
// ---------------------------------------------------------------------------------------------

/** The diagnostic measures a rule may read. A subset of CHEMINS_MESURES_V1, checked in SQL too. */
export const MESURES_REGLE = [
  'debit.mots_par_minute',
  'debit.stabilite',
  'mots_bequilles.par_minute',
  'silences.tenus',
  'volume.ratio_chutes',
  'hauteur.plage_demi_tons',
  'repetitions.total',
  'phrases.longueur_moyenne_mots',
  'temps_avant_demarrage_s',
] as const
export const MesureRegleSchema = z.enum(MESURES_REGLE)
export type MesureRegle = z.infer<typeof MesureRegleSchema>

export const QUESTIONS_REGLE = ['contexte', 'blocage', 'objectif'] as const
export const QuestionRegleSchema = z.enum(QUESTIONS_REGLE)
export type QuestionRegle = z.infer<typeof QuestionRegleSchema>

export const EFFETS_REGLE = ['inclure', 'avancer'] as const
export const EffetRegleSchema = z.enum(EFFETS_REGLE)
export type EffetRegle = z.infer<typeof EffetRegleSchema>

export const COMPARAISONS_REGLE = ['au_dessus', 'en_dessous'] as const
export const ComparaisonRegleSchema = z.enum(COMPARAISONS_REGLE)
export type ComparaisonRegle = z.infer<typeof ComparaisonRegleSchema>

const RegleBase = {
  id: UuidSchema,
  defi_id: UuidSchema,
  effet: EffetRegleSchema,
  actif: z.boolean(),
  cree_le: IsoTimestampSchema,
  modifie_le: IsoTimestampSchema,
}

export const RegleParcoursSchema = z.discriminatedUnion('source', [
  z.object({
    ...RegleBase,
    source: z.literal('reponse'),
    question: QuestionRegleSchema,
    valeur: z.string().min(1),
    mesure: z.null(),
    comparaison: z.null(),
    seuil: z.null(),
  }),
  z.object({
    ...RegleBase,
    source: z.literal('mesure'),
    question: z.null(),
    valeur: z.null(),
    mesure: MesureRegleSchema,
    comparaison: ComparaisonRegleSchema,
    seuil: PgNumericSchema,
  }),
])
export type RegleParcours = z.output<typeof RegleParcoursSchema>

/** What the admin writes for a rule. */
export type RegleParcoursEditable =
  | {
      defi_id: string
      source: 'reponse'
      question: QuestionRegle
      valeur: string
      mesure: null
      comparaison: null
      seuil: null
      effet: EffetRegle
      actif: boolean
    }
  | {
      defi_id: string
      source: 'mesure'
      question: null
      valeur: null
      mesure: MesureRegle
      comparaison: ComparaisonRegle
      seuil: number
      effet: EffetRegle
      actif: boolean
    }

/** One line of `apercu_parcours`: the path a person would get, act by act. */
export const LigneApercuParcoursSchema = z.object({
  ordre_acte: z.int().positive(),
  titre_acte: z.string(),
  defi_id: UuidSchema,
  titre: z.string(),
  rang: z.int().positive(),
  obligatoire: z.boolean(),
  regles: z.array(UuidSchema),
})
export type LigneApercuParcours = z.output<typeof LigneApercuParcoursSchema>

// ---------------------------------------------------------------------------------------------
// Dictation: Rebecca says what she knows out loud, the server turns it into suggested rules, and
// she keeps the ones she agrees with. Nothing is saved before she does.
// ---------------------------------------------------------------------------------------------

const RegleProposeeSchema = z.discriminatedUnion('source', [
  z.object({
    defi_id: UuidSchema,
    source: z.literal('reponse'),
    question: QuestionRegleSchema,
    valeur: z.string().min(1),
    mesure: z.null(),
    comparaison: z.null(),
    seuil: z.null(),
    effet: EffetRegleSchema,
    actif: z.literal(true),
  }),
  z.object({
    defi_id: UuidSchema,
    source: z.literal('mesure'),
    question: z.null(),
    valeur: z.null(),
    mesure: MesureRegleSchema,
    comparaison: ComparaisonRegleSchema,
    seuil: z.number().min(0),
    effet: EffetRegleSchema,
    actif: z.literal(true),
  }),
])

export const PropositionRegleSchema = z.discriminatedUnion('type', [
  /** A rule to add. `citation` is her own words, as transcribed. */
  z.object({ type: z.literal('regle'), regle: RegleProposeeSchema, citation: z.string() }),
  /** A défi to take off « Pour tout le monde », because she said only some people need it. */
  z.object({ type: z.literal('reserver'), defi_id: UuidSchema, citation: z.string() }),
])
export type PropositionRegle = z.output<typeof PropositionRegleSchema>

export const ReponseDicteeSchema = z.object({
  /** What she said, as transcribed, so she can check it was heard right. */
  texte: z.string(),
  propositions: z.array(PropositionRegleSchema),
  /** Her sentences that no rule can express, quoted as she said them. */
  incompris: z.array(z.string()),
})
export type ReponseDictee = z.output<typeof ReponseDicteeSchema>

/** The admin pages where Rebecca can dictate instead of typing, one server route each. */
export const BANQUES_DICTEE = ['regles', 'exercices', 'defi'] as const
export type BanqueDictee = (typeof BANQUES_DICTEE)[number]

/** A remediation exercise drafted from what Rebecca said, for her to edit, keep or drop. */
export const PropositionExerciceSchema = z.object({
  titre: z.string().min(1),
  consigne: z.string().min(1),
  duree_s: z.int().min(10).max(300),
  /** One of the bank's compétences when one fits, else the one she named. */
  competence: z.string().min(1),
  /** Her own words, as transcribed. */
  citation: z.string(),
})
export type PropositionExercice = z.output<typeof PropositionExerciceSchema>

export const ReponseDicteeExercicesSchema = z.object({
  texte: z.string(),
  propositions: z.array(PropositionExerciceSchema),
  incompris: z.array(z.string()),
})
export type ReponseDicteeExercices = z.output<typeof ReponseDicteeExercicesSchema>

/**
 * A challenge drafted from what Rebecca said (admin, « Dicter un défi »). Every field may still be
 * missing: the admin shows what is there, asks for the rest, and only a draft the regular checks
 * accept can be created. The game is the game being drafted, shaped for its mechanic, possibly
 * still incomplete; the admin's checks say what it lacks.
 */
export const BrouillonDefiSchema = z.object({
  format: FormatDefiSchema.nullable(),
  ordre_acte: z.int().positive().nullable(),
  titre: z.string().nullable(),
  consigne: z.string().nullable(),
  focus: z.string().nullable(),
  texte_a_lire: z.string().nullable(),
  duree_lecture_s: z.int().positive().nullable(),
  duree_preparation_s: z.int().positive().nullable(),
  duree_max_s: z.int().positive().nullable(),
  points: z.int().min(0).nullable(),
  competence: z.string().nullable(),
  seuil_reussite: z.number().nullable(),
  jeu: z.record(z.string(), z.unknown()).nullable(),
})
export type BrouillonDefi = z.output<typeof BrouillonDefiSchema>

export const ReponseDicteeDefiSchema = z.object({
  /** Everything she said so far, as transcribed. */
  texte: z.string(),
  brouillon: BrouillonDefiSchema,
  /** What the draft still needs from her, as questions to answer by voice or text. */
  questions: z.array(z.string()),
  /** What she said that the draft could not use, quoted. */
  incompris: z.array(z.string()),
  /** What a second reading of the game could not fix, for her to check: one line each. */
  alertes: z.array(z.string()).default([]),
  /**
   * What the second reading changed, and why: a sentence by its index, or the order of the
   * pieces (index null). The preview marks those, so she reviews only what changed.
   */
  corrections: z.array(z.object({ index: z.int().nullable(), raison: z.string() })).default([]),
})
export type ReponseDicteeDefi = z.output<typeof ReponseDicteeDefiSchema>
