/**
 * La Ville (docs/VILLE.md): places, characters, activities and scenarios, and the rules every
 * mechanic plays by. A scenario is data in the shape of its steps' mechanics; the phone plays it,
 * the admin drafts and previews it, the server judges what was said. The rules here are pure, so
 * the three read the same verdict from the same signals.
 */
import { z } from 'zod'

import { IsoTimestampSchema, UuidSchema } from './primitives.js'

const Texte = z.string().trim().min(1)
const Cle = z
  .string()
  .regex(/^[a-z0-9][a-z0-9_]*$/, 'Une clé est en minuscules, chiffres et _')
  .max(60)

// ── Mechanics ─────────────────────────────────────────────────────────────────────────────

export const MECANIQUES = [
  'plaider',
  'repondre',
  'tenir',
  'dialoguer',
  'dire',
  'improviser',
  'raconter',
  'debattre',
  'echauffer',
  'choisir',
  'juger',
  'ordonner',
  'reperer',
  'observer',
  'couper',
  'reflexe',
  'ecouter_ton',
  'lire_salle',
  'pauses',
  'memoire',
  'tri',
] as const
export const MecaniqueSchema = z.enum(MECANIQUES)
export type Mecanique = z.infer<typeof MecaniqueSchema>

/** Played in silence: they count for about one step in five. */
export const MECANIQUES_SILENCIEUSES: readonly Mecanique[] = [
  'choisir',
  'juger',
  'ordonner',
  'reperer',
  'observer',
  'couper',
  'reflexe',
  'ecouter_ton',
  'lire_salle',
  'pauses',
  'memoire',
  'tri',
]

export function estParlee(m: Mecanique): boolean {
  return !MECANIQUES_SILENCIEUSES.includes(m)
}

// ── Skills ────────────────────────────────────────────────────────────────────────────────

/**
 * The skills an activity trains, the ones a person sees grow as they win scenes (2026-11-24).
 * `activites.competences` holds these labels and a check constraint keeps it to them: a skill is
 * part of the progression a person reads, so a new one is a migration, never a typo in a form.
 * « Rythme » became « Débit » and « Souffle » became « Voix » (migration 20261124090000).
 */
export const COMPETENCES_VILLE = [
  'Démarrage',
  'Structure',
  'Clarté',
  'Présence',
  'Tenue',
  'Voix',
  'Débit',
  'Silences',
  'Articulation',
] as const
export const CompetenceVilleSchema = z.enum(COMPETENCES_VILLE)
export type CompetenceVille = z.infer<typeof CompetenceVilleSchema>

/** Something a phrase can carry: a piece of evidence, an expected element, a card. */
export const CibleSchema = z.object({
  cle: Cle,
  /** What it is, in one sentence: what the judge of phrases looks for. */
  description: Texte,
})
export type Cible = z.infer<typeof CibleSchema>

export const PieceSchema = z.object({
  cle: Cle,
  /** Short, on the card. */
  titre: Texte,
  /** The fact, one sentence. */
  fait: Texte,
  /** decisive: the case turns on it; utile: it helps; faible: it touches but proves little; adverse: the other side's. */
  poids: z.enum(['decisive', 'utile', 'faible', 'adverse']),
  /** Why it counts or not, said on the result. */
  explication: Texte,
})
export type Piece = z.infer<typeof PieceSchema>

/** An interruption: a character's line the person must answer, with what answers it. */
export const ObjectionSchema = z.object({
  par: Cle,
  texte: Texte,
  /** Seconds into the plea when it comes. */
  apres_s: z.int().min(5).max(240),
  /** The pieces that answer it. */
  repond_avec: z.array(Cle).min(1),
  /** Seconds to answer. */
  delai_s: z.int().min(8).max(60).default(20),
})

const EtapeBase = {
  /** What to do, said to the person (tutoiement): « Défends Mme Fontaine. » */
  consigne: Texte,
}

export const EtapePlaiderSchema = z.object({
  ...EtapeBase,
  mecanique: z.literal('plaider'),
  /** Who decides (a character on stage) and who listens. */
  juge: Cle,
  duree_s: z.int().min(30).max(300),
  pieces: z.array(PieceSchema).min(2).max(8),
  objection: ObjectionSchema.optional(),
  /** The decision, in the judge's words, either way. */
  decision: z.object({ gagnee: Texte, perdue: Texte }),
  /** The one thing to change, when lost and nothing more precise applies. */
  conseil: Texte,
})

export const QuestionSchema = z.object({
  texte: Texte,
  /** What a good answer carries; at least one is needed for the answer to count. */
  attendu: z.array(CibleSchema).min(1).max(4),
  duree_max_s: z.int().min(10).max(120).default(45),
  conseil: Texte,
})

export const EtapeRepondreSchema = z.object({
  ...EtapeBase,
  mecanique: z.literal('repondre'),
  par: Cle,
  questions: z.array(QuestionSchema).min(1).max(8),
  /** Answers that must carry their element to win. */
  minimum: z.int().min(1),
})

export const EtapeTenirSchema = z.object({
  ...EtapeBase,
  mecanique: z.literal('tenir'),
  sujet: Texte,
  duree_s: z.int().min(20).max(180),
  /** The share of the decor's crowd to hold at the end, 0 to 1. */
  objectif: z.number().min(0.2).max(1),
  /** Words to place, each one brings people in when said. */
  mots_imposes: z.array(Texte).max(5).default([]),
  conseil: Texte,
})

export const EtapeDialoguerSchema = z.object({
  ...EtapeBase,
  mecanique: z.literal('dialoguer'),
  avec: Cle,
  /** What the person must obtain, shown to them: « Obtiens 30 € de remise. » */
  objectif: Texte,
  /** The character's first line. */
  ouverture: Texte,
  /** Hidden: who the character is here, what they want, what moves them, what puts them off. */
  coulisses: Texte,
  /** Hidden: when the goal counts as reached, for the judge. */
  reussite: Texte,
  tours_max: z.int().min(2).max(10).default(5),
  conseil: Texte,
})

export const EtapeDireSchema = z.object({
  ...EtapeBase,
  mecanique: z.literal('dire'),
  /** The text, with « / » where a pause belongs. */
  texte: Texte,
  duree_cible_s: z.int().min(10).max(180),
  conseil: Texte,
})

export const EtapeImproviserSchema = z.object({
  ...EtapeBase,
  mecanique: z.literal('improviser'),
  /** One is drawn. */
  sujets: z.array(Texte).min(1),
  preparation_s: z.int().min(0).max(120).default(10),
  duree_s: z.int().min(20).max(300),
  /** A plan announced and its connectors (« d'abord », « ensuite », « pour finir »). */
  structure: z.boolean().default(true),
  /** Words that must not be said (jargon for « Explique-le simplement »). */
  interdits: z.array(Texte).default([]),
  /** What a good take carries, judged phrase by phrase. */
  attendu: z.array(CibleSchema).default([]),
  conseil: Texte,
})

export const CarteSchema = z.object({
  /** What the card is: « Une personne », « Un lieu », « Un rebondissement ». */
  genre: Texte,
  /** One is drawn. */
  options: z.array(Texte).min(1),
})

export const EtapeRaconterSchema = z.object({
  ...EtapeBase,
  mecanique: z.literal('raconter'),
  cartes: z.array(CarteSchema).min(1).max(4),
  duree_s: z.int().min(20).max(240),
  /** A pause of a second before the last sentence, the way a story lands. */
  pause_finale: z.boolean().default(true),
  conseil: Texte,
})

export const EtapeDebattreSchema = z.object({
  ...EtapeBase,
  mecanique: z.literal('debattre'),
  these: Texte,
  camp: z.enum(['pour', 'contre']),
  adversaire: Cle,
  tours: z.int().min(2).max(5).default(3),
  duree_tour_s: z.int().min(20).max(120).default(45),
  conseil: Texte,
})

export const ExerciceEchauffementSchema = z.discriminatedUnion('genre', [
  z.object({ genre: z.literal('virelangue'), texte: Texte }),
  z.object({ genre: z.literal('souffle'), duree_s: z.int().min(4).max(30) }),
  z.object({ genre: z.literal('volume') }),
  z.object({ genre: z.literal('sirene') }),
])

export const EtapeEchaufferSchema = z.object({
  mecanique: z.literal('echauffer'),
  consigne: Texte,
  exercices: z.array(ExerciceEchauffementSchema).min(1).max(6),
})

export const OptionSchema = z.object({
  texte: Texte,
  juste: z.boolean(),
  /** Why, shown after the choice. */
  explication: Texte,
})

export const EtapeChoisirSchema = z.object({
  ...EtapeBase,
  mecanique: z.literal('choisir'),
  manches: z
    .array(
      z.object({
        question: Texte,
        options: z.array(OptionSchema).min(2).max(6),
        /** How many to pick. */
        nombre: z.int().min(1).default(1),
      }),
    )
    .min(1)
    .max(5),
  /** The picks to get right for the step to count. */
  minimum: z.int().min(1).default(1),
})

export const EtapeJugerSchema = z.object({
  ...EtapeBase,
  mecanique: z.literal('juger'),
  plaidoiries: z
    .array(z.object({ par: Cle, texte: Texte }))
    .min(1)
    .max(3),
  question: Texte,
  options: z
    .array(z.object({ texte: Texte, faible: z.boolean(), explication: Texte }))
    .min(2)
    .max(5),
})

export const EtapeOrdonnerSchema = z.object({
  ...EtapeBase,
  mecanique: z.literal('ordonner'),
  /** In the right order. */
  morceaux: z
    .array(z.object({ role: Texte, texte: Texte }))
    .min(3)
    .max(8),
  max_erreurs: z.int().min(0).max(5).default(2),
})

export const EtapeRepererSchema = z.object({
  ...EtapeBase,
  mecanique: z.literal('reperer'),
  /** Who speaks the recording. */
  voix: Cle,
  /** The recording's words, fillers included, as said. */
  texte: Texte,
  /** What to tap: the filler words to catch. */
  cibles: z.array(Texte).min(1),
  minimum: z.int().min(1),
})

/** A decor and who stands in it: the scenario's stage, or an observation's own. */
export const MiseEnSceneSchema = z.object({
  cle: Cle,
  options: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
  distribution: z.array(z.object({ personnage: Cle, place: Texte })).max(16),
  /** The camera's first view. */
  vue: Texte.optional(),
})

export const EtapeObserverSchema = z.object({
  ...EtapeBase,
  mecanique: z.literal('observer'),
  /** Where the scene to remember happens, when it is not the scenario's stage. */
  decor: MiseEnSceneSchema.optional(),
  duree_s: z.int().min(5).max(30).default(15),
  /** What there is to see: the next step asks about it. */
  details: z.array(CibleSchema).min(2).max(6),
})

// ── The silent mechanics of 2026-11-05: half of the city is played without speaking ──────

/** A piece of a passage to cut, and for a superfluous one, why it can go. */
export const SegmentCouperSchema = z.object({
  texte: Texte,
  superflu: z.boolean(),
  /**
   * Why this very piece can go, said at the reveal and on the result (2026-11-24): « « Je
   * pense » fait douter de ton miel. » Written on superfluous pieces only, 120 characters at most
   * (`LONGUEURS_SCENARIO.pourquoi`); the bank's generator and the scene creator check both.
   * Optional so a scene written before stays readable.
   */
  pourquoi: Texte.optional(),
})

/** « Va à l'essentiel »: tap the words a speech can do without (brevity, after Elevate's kind). */
export const EtapeCouperSchema = z.object({
  ...EtapeBase,
  mecanique: z.literal('couper'),
  passages: z
    .array(
      z.object({
        /** The passage in order, cut where a tap can remove a piece. */
        segments: z.array(SegmentCouperSchema).min(3).max(24),
        /** What made those pieces superfluous, shown after. */
        explication: Texte,
      }),
    )
    .min(1)
    .max(4),
  /** Needed pieces removed, or superfluous ones left, that still win, at Moyen (`erreursAuRang`). */
  max_erreurs: z.int().min(0).max(5).default(1),
})

/** « Du tac au tac »: a situation, two answers, a few seconds to pick the right one. */
export const EtapeReflexeSchema = z.object({
  ...EtapeBase,
  mecanique: z.literal('reflexe'),
  cartes: z
    .array(
      z.object({
        /** What happens or what is said to the person. */
        situation: Texte,
        bonne: Texte,
        mauvaise: Texte,
        pourquoi: Texte,
      }),
    )
    .min(4)
    .max(12),
  /**
   * Seconds per card at the first difficulty, at least: a card with more to read gets the time to
   * read it (`secondesCarte`), and the next difficulties are shorter.
   */
  secondes: z.int().min(3).max(15).default(7),
  /** Cards to get right to win. */
  minimum: z.int().min(1),
})

/**
 * How a version of « Le ton juste » must sound, checked on the spoken take: `vif` moves a lot
 * (a wide pitch range: lively, loud, excited, angry), `pose` is calm and slower with a moderate
 * melody, `plat` barely moves (monotone, tired, administrative). The server measures each take
 * against its register and says it again until it gets there (apps/serveur/src/ville/registres.ts),
 * so the versions of a round are heard apart; the easier difficulties keep the versions whose
 * registers are furthest from the right one (`versionsJouees`).
 */
export const REGISTRES_TON = ['vif', 'pose', 'plat'] as const
export const RegistreTonSchema = z.enum(REGISTRES_TON)
export type RegistreTon = z.infer<typeof RegistreTonSchema>

/** « Le ton juste »: the same words said in several tones; the person picks the one that works. */
export const EtapeEcouterTonSchema = z.object({
  ...EtapeBase,
  mecanique: z.literal('ecouter_ton'),
  manches: z
    .array(
      z.object({
        /** Who says it (a character's voice). */
        par: Cle,
        /** The words, the same in every version. */
        phrase: Texte,
        /** « Laquelle rassure le client ? » */
        question: Texte,
        versions: z
          .array(
            z.object({
              /** Hidden: how the voice says it (an instruction to the speech model, in French). */
              ton: Texte,
              /** Hidden: the register the take is measured against. */
              registre: RegistreTonSchema.optional(),
              juste: z.boolean(),
              explication: Texte,
            }),
          )
          .min(2)
          .max(4),
      }),
    )
    .min(1)
    .max(4),
  minimum: z.int().min(1).default(1),
})

export const EXPRESSIONS_PUBLIC = ['neutre', 'joie', 'doute', 'ennui', 'colere'] as const
/** What a body says in a room: arms, eyes, a phone. */
export const GESTES_PUBLIC = [
  'aucun',
  'main_levee',
  'detourne',
  'tete_baissee',
  'bras_croises',
] as const

/** « Lis la salle »: an audience in 3D; the person taps who has dropped out, or who wants to speak. */
export const EtapeLireSalleSchema = z.object({
  ...EtapeBase,
  mecanique: z.literal('lire_salle'),
  manches: z
    .array(
      z.object({
        /** Each listener by their place in the decor, with a face and a gesture. */
        public: z
          .array(
            z.object({
              place: Texte,
              personnage: Cle.optional(),
              expression: z.enum(EXPRESSIONS_PUBLIC),
              geste: z.enum(GESTES_PUBLIC).default('aucun'),
            }),
          )
          .min(3)
          .max(16),
        /** « Qui décroche ? » */
        question: Texte,
        /** The places to tap. */
        cibles: z.array(Texte).min(1),
        /** What to do about it, picked after. */
        ensuite: z
          .object({ question: Texte, options: z.array(OptionSchema).min(2).max(4) })
          .optional(),
        explication: Texte,
      }),
    )
    .min(1)
    .max(3),
  minimum: z.int().min(1).default(1),
})

/** « Place les pauses »: tap between the words where a speaker breathes. */
export const EtapePausesSchema = z.object({
  ...EtapeBase,
  mecanique: z.literal('pauses'),
  /** The text with « / » where a pause belongs; the person sees it without them. */
  texte: Texte,
  /** Words of slack around each pause. */
  tolerance: z.int().min(0).max(2).default(1),
  /** Pauses misplaced or missing that still win. */
  max_erreurs: z.int().min(0).max(6).default(2),
})

/** « Sans notes »: a plan read for a few seconds, then put back in order from memory. */
export const EtapeMemoireSchema = z.object({
  ...EtapeBase,
  mecanique: z.literal('memoire'),
  /** What the plan is for: « Ton discours de témoin ». */
  titre_plan: Texte,
  /** In order. */
  points: z.array(Texte).min(3).max(7),
  /** Points that were not in the plan, mixed in when it is rebuilt. */
  leurres: z.array(Texte).max(4).default([]),
  /** Seconds to read the plan at the first difficulty. */
  secondes: z.int().min(5).max(40).default(15),
})

/** « Trie les idées »: each idea goes in its box (introduction, example, figure, for, against). */
export const EtapeTriSchema = z.object({
  ...EtapeBase,
  mecanique: z.literal('tri'),
  categories: z
    .array(z.object({ cle: Cle, nom: Texte }))
    .min(2)
    .max(4),
  elements: z
    .array(z.object({ texte: Texte, categorie: Cle, explication: Texte.optional() }))
    .min(4)
    .max(10),
  max_erreurs: z.int().min(0).max(4).default(1),
})

export const EtapeSceneSchema = z.discriminatedUnion('mecanique', [
  EtapePlaiderSchema,
  EtapeRepondreSchema,
  EtapeTenirSchema,
  EtapeDialoguerSchema,
  EtapeDireSchema,
  EtapeImproviserSchema,
  EtapeRaconterSchema,
  EtapeDebattreSchema,
  EtapeEchaufferSchema,
  EtapeChoisirSchema,
  EtapeJugerSchema,
  EtapeOrdonnerSchema,
  EtapeRepererSchema,
  EtapeObserverSchema,
  EtapeCouperSchema,
  EtapeReflexeSchema,
  EtapeEcouterTonSchema,
  EtapeLireSalleSchema,
  EtapePausesSchema,
  EtapeMemoireSchema,
  EtapeTriSchema,
])
export type EtapeScene = z.infer<typeof EtapeSceneSchema>
export type EtapeDe<M extends Mecanique> = Extract<EtapeScene, { mecanique: M }>

export const ScenarioSchema = z
  .object({
    version: z.literal(1),
    /** One line on the card: « Le voisin veut faire taire le coq de Mme Fontaine. » */
    accroche: Texte,
    /** The situation, read before playing. */
    situation: Texte,
    decor: MiseEnSceneSchema,
    etapes: z.array(EtapeSceneSchema).min(1).max(4),
  })
  .refine((s) => s.etapes.some((e) => e.mecanique !== 'observer'), {
    message: 'Un scénario ne se limite pas à observer',
    path: ['etapes'],
  })
export type Scenario = z.infer<typeof ScenarioSchema>

// ── Ranks ─────────────────────────────────────────────────────────────────────────────────

export const RANGS = [1, 2, 3, 4] as const
export type Rang = (typeof RANGS)[number]

/**
 * What a rank changes on a step, never its content: less time, less patience, an objection that
 * comes sooner. Silences over `blancMaxS` cost; `duree` multiplies the step's time.
 */
export const REGLAGES_RANG: Record<
  Rang,
  { duree: number; blancMaxS: number; objection: number; foule: number }
> = {
  1: { duree: 1, blancMaxS: 3.5, objection: 1, foule: 1 },
  2: { duree: 0.9, blancMaxS: 3, objection: 0.85, foule: 1.15 },
  3: { duree: 0.8, blancMaxS: 2.5, objection: 0.7, foule: 1.3 },
  4: { duree: 0.7, blancMaxS: 2, objection: 0.6, foule: 1.5 },
}

/** Reputation a won scenario brings to its career, by rank. */
export function reputationDe(rang: Rang): number {
  return rang
}

// ── Rows ──────────────────────────────────────────────────────────────────────────────────

export const CONTEXTES = ['travail', 'etudes', 'public', 'quotidien'] as const

export const OuvertureSchema = z.discriminatedUnion('genre', [
  z.object({ genre: z.literal('toujours') }),
  /** Opens after n scenarios won anywhere in the city. */
  z.object({ genre: z.literal('victoires'), n: z.int().min(1) }),
  /** Opens at a rank of a career. */
  z.object({ genre: z.literal('rang'), carriere: Cle, rang: z.int().min(1).max(5) }),
])
export type Ouverture = z.infer<typeof OuvertureSchema>

export const ApparenceSchema = z.object({
  peau: z.string(),
  cheveux: z.object({
    style: z.enum([
      'court',
      'plaque',
      'afro',
      'chignon',
      'long',
      'tresses',
      'queue',
      'couronne',
      'chauve',
    ]),
    couleur: z.string(),
  }),
  tenue: z.enum(['pull', 'chemise', 'robe', 'tablier', 'tailleur']),
  haut: z.string().optional(),
  bas: z.string().optional(),
  chaussures: z.string().optional(),
  tablier: z.string().optional(),
  cravate: z.string().optional(),
  revers: z.string().optional(),
  lunettes: z.string().optional(),
  barbe: z.boolean().optional(),
  sourcils: z.enum(['doux', 'malin', 'severe']).optional(),
  levres: z.string().optional(),
})
export type ApparenceVille = z.infer<typeof ApparenceSchema>

export const PersonnageSchema = z.object({
  cle: Cle,
  nom: Texte,
  /** One line: who they are in the city. */
  role: Texte,
  apparence: ApparenceSchema,
  /** The voice the lines are spoken with (the speech provider's name for it). */
  voix: z.string(),
  /** How they speak and behave, for the characters played by a model. */
  caractere: Texte,
  provisoire: z.boolean(),
  actif: z.boolean(),
})
export type Personnage = z.infer<typeof PersonnageSchema>

export const LieuSchema = z.object({
  cle: Cle,
  nom: Texte,
  description: Texte,
  contexte: z.enum(CONTEXTES),
  carriere: Cle.nullable(),
  hote: Cle.nullable(),
  /** A created place's lot and building; null for the twelve built into the city. */
  bloc: z.tuple([z.int(), z.int()]).nullable(),
  reglages: z.record(z.string(), z.unknown()).nullable(),
  ouverture: OuvertureSchema,
  /** Open from the start for whoever gave its context at onboarding (2026-11-24). */
  porte: z.boolean().default(false),
  ordre: z.int(),
  provisoire: z.boolean(),
  actif: z.boolean(),
})
export type Lieu = z.infer<typeof LieuSchema>

export const CarriereSchema = z.object({
  cle: Cle,
  nom: Texte,
  lieu: Cle,
  /** Five ranks, the reputation each needs; titles in both agreements. */
  rangs: z
    .array(
      z.object({
        rang: z.int().min(1).max(5),
        titre_f: Texte,
        titre_m: Texte,
        seuil: z.int().min(0),
      }),
    )
    .length(5),
})
export type Carriere = z.infer<typeof CarriereSchema>

export const ActiviteSchema = z.object({
  id: UuidSchema,
  cle: Cle,
  lieu: Cle,
  titre: Texte,
  description: Texte,
  /** The mechanic its scenarios are mostly played with: the card's icon and its spoken mark. */
  mecanique: MecaniqueSchema,
  competences: z.array(z.string()),
  ordre: z.int(),
  provisoire: z.boolean(),
  actif: z.boolean(),
})
export type Activite = z.infer<typeof ActiviteSchema>

export const ORIGINES_SCENARIO = ['banque', 'rebecca', 'generateur', 'personnel'] as const

export const ScenarioRowSchema = z.object({
  id: UuidSchema,
  cle: z.string(),
  activite_id: UuidSchema,
  titre: Texte,
  contenu: ScenarioSchema,
  origine: z.enum(ORIGINES_SCENARIO),
  proprietaire_id: UuidSchema.nullable(),
  publie_le: IsoTimestampSchema.nullable(),
  provisoire: z.boolean(),
  actif: z.boolean(),
})
export type ScenarioRow = z.infer<typeof ScenarioRowSchema>

export const ISSUES_PARTIE = ['gagnee', 'perdue', 'interrompue'] as const

/** A moment that cost or helped: when, what, and the line the result reads. */
export const MomentSchema = z.object({
  t: z.number().min(0),
  genre: z.enum([
    'blanc',
    'bequille',
    'piece',
    'piece_manquee',
    'objection_repondue',
    'objection_sans_reponse',
    'element',
    'element_manque',
    'demarrage',
    'foule',
    'interdit',
    'carte',
    'texte',
    'tour',
  ]),
  /** What it concerns: the piece's key, the word, the question's index. */
  detail: z.string().optional(),
  /** Positive helped, negative cost. */
  effet: z.number(),
})
export type Moment = z.infer<typeof MomentSchema>

export const PartieSchema = z.object({
  id: UuidSchema,
  utilisateur_id: UuidSchema,
  scenario_id: UuidSchema,
  activite_id: UuidSchema,
  rang: z.int().min(1).max(4),
  issue: z.enum(ISSUES_PARTIE),
  duree_s: z.number().min(0),
  mesures: z.object({
    duree_parole_s: z.number().min(0),
    blancs: z.int().min(0),
    mots_par_minute: z.number().nullable(),
    bequilles: z.int().min(0),
  }),
  moments: z.array(MomentSchema),
  /** Per mechanic: the pieces cited, the answers that counted, the crowd at the end. */
  resultat: z.record(z.string(), z.unknown()),
  joue_le: IsoTimestampSchema,
  fuseau_horaire: z.string(),
})
export type Partie = z.infer<typeof PartieSchema>
