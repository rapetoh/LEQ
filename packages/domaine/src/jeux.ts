/**
 * Games: a défi of format `jeu` (2026-10-11). Rebecca asked for the promise of the app to be
 * « jouer et apprendre en même temps »: a few game mechanics, each one fed with her content, so
 * the path is fun most of the way and still trains speaking. Five mechanics. Three are played by
 * tapping (they train the ear and the structure: spotting fillers, finding the word, ordering a
 * speech); two are played out loud and scored on what the analysis heard.
 *
 * The rules live here, pure, so the phone shows the result the moment the game ends and the
 * server confirms it with the same code before validating the step and paying its points.
 */
import { z } from 'zod'

export const MECANIQUES_JEU = [
  'mots_tombants',
  'phrase_a_trou',
  'bon_ordre',
  'sans_euh',
  'mots_imposes',
] as const
export const MecaniqueJeuSchema = z.enum(MECANIQUES_JEU)
export type MecaniqueJeu = z.infer<typeof MecaniqueJeuSchema>

/** Played out loud: the take goes through the analysis, and the game reads what it heard. */
export const MECANIQUES_VOCALES: readonly MecaniqueJeu[] = ['sans_euh', 'mots_imposes']

export function estVocale(mecanique: MecaniqueJeu): boolean {
  return MECANIQUES_VOCALES.includes(mecanique)
}

const Texte = z.string().trim().min(1)

/**
 * Words fall down the screen; the person taps the ones a good speaker uses and lets the fillers
 * fall. A filler tapped costs a life. Rebecca's piano game, with words for notes.
 */
export const JeuMotsTombantsSchema = z.object({
  version: z.literal(1),
  mecanique: z.literal('mots_tombants'),
  /** Words worth catching: connectors, precise verbs, what makes a sentence carry. */
  bons: z.array(Texte).min(6),
  /** Words to let fall: the fillers, by default the list the analysis counts. */
  pieges: z.array(Texte).min(3),
  vies: z.int().min(1).max(5).default(3),
  duree_s: z.int().min(20).max(120).default(45),
  /** Good words to catch for the game to count as won. */
  min_attrapes: z.int().min(1).default(10),
})

/** A sentence with a gap, and the word that fits. */
export const QuestionTrouSchema = z.object({
  /** The sentence, with `___` where the gap is. */
  phrase: Texte.refine((p) => p.includes('___'), 'La phrase doit contenir ___ à la place du trou'),
  choix: z.array(Texte).min(2).max(4),
  /** Index of the right answer in `choix`. */
  bonne: z.int().min(0),
  /** One sentence shown after the answer: why this word. */
  explication: Texte,
})
export type QuestionTrou = z.infer<typeof QuestionTrouSchema>

export const JeuPhraseATrouSchema = z
  .object({
    version: z.literal(1),
    mecanique: z.literal('phrase_a_trou'),
    questions: z.array(QuestionTrouSchema).min(3).max(10),
    /** Right answers needed to win. */
    min_bonnes: z.int().min(1),
    /** Seconds per question; 0 for no clock. */
    secondes_par_question: z.int().min(0).max(60).default(15),
  })
  .refine((j) => j.questions.every((q) => q.bonne < q.choix.length), {
    message: 'La bonne réponse doit être un des choix',
    path: ['questions'],
  })
  .refine((j) => j.min_bonnes <= j.questions.length, {
    message: 'Il ne peut pas falloir plus de bonnes réponses que de questions',
    path: ['min_bonnes'],
  })

/** The parts of a short speech, in the right order; the person rebuilds it. */
export const JeuBonOrdreSchema = z.object({
  version: z.literal(1),
  mecanique: z.literal('bon_ordre'),
  /** What the speech is, in one line, shown above the pieces. */
  situation: Texte,
  /** In the right order. Each piece names its role (« L'accroche », « L'exemple »). */
  morceaux: z
    .array(z.object({ texte: Texte, role: Texte }))
    .min(3)
    .max(6),
  /** Wrong taps allowed for the game to count as won. */
  max_erreurs: z.int().min(0).default(2),
})

/** Speak on a subject; every filler the analysis hears costs a life. */
export const JeuSansEuhSchema = z.object({
  version: z.literal(1),
  mecanique: z.literal('sans_euh'),
  sujets: z.array(Texte).min(1),
  duree_s: z.int().min(20).max(180).default(45),
  vies: z.int().min(1).max(5).default(3),
})

/** Three words drawn; speak on a subject and use all three. */
export const JeuMotsImposesSchema = z.object({
  version: z.literal(1),
  mecanique: z.literal('mots_imposes'),
  /** Each series is a subject and the three words to slip into it. */
  series: z.array(z.object({ sujet: Texte, mots: z.array(Texte).length(3) })).min(1),
  duree_s: z.int().min(20).max(180).default(45),
})

export const JeuSchema = z.discriminatedUnion('mecanique', [
  JeuMotsTombantsSchema,
  JeuPhraseATrouSchema,
  JeuBonOrdreSchema,
  JeuSansEuhSchema,
  JeuMotsImposesSchema,
])
export type Jeu = z.output<typeof JeuSchema>
export type JeuDe<M extends MecaniqueJeu> = Extract<Jeu, { mecanique: M }>

/** What the phone sends at the end of a game played by tapping. */
export const ReponsesJeuSchema = z.discriminatedUnion('mecanique', [
  z.object({
    mecanique: z.literal('mots_tombants'),
    attrapes: z.int().min(0),
    pieges_touches: z.int().min(0),
    /** Good words that fell without being caught. */
    manques: z.int().min(0),
  }),
  z.object({
    mecanique: z.literal('phrase_a_trou'),
    /** The index chosen for each question, null when the clock ran out. */
    choix: z.array(z.int().min(0).nullable()),
  }),
  z.object({
    mecanique: z.literal('bon_ordre'),
    /** Every piece tapped, in the order tapped, by index in the right order. */
    touches: z.array(z.int().min(0)),
  }),
  // Played out loud: the phone only says which subject was drawn.
  z.object({ mecanique: z.literal('sans_euh'), sujet: z.int().min(0) }),
  z.object({ mecanique: z.literal('mots_imposes'), serie: z.int().min(0) }),
])
export type ReponsesJeu = z.infer<typeof ReponsesJeuSchema>

export const ResultatJeuSchema = z.object({
  reussi: z.boolean(),
  /** 0 to 3. */
  etoiles: z.int().min(0).max(3),
  score: z.number().min(0),
  max: z.number().min(0),
  /** Lives left, for the games that have lives. */
  vies_restantes: z.int().min(0).nullable().default(null),
  /** What the screen shows under the stars: the words used, the fillers heard, the mistakes. */
  details: z.record(z.string(), z.unknown()).default({}),
})
export type ResultatJeu = z.output<typeof ResultatJeuSchema>

/** `tentatives.jeu`: what was played, and once evaluated, what it gave. */
export const JeuTentativeSchema = z.object({
  reponses: ReponsesJeuSchema,
  resultat: ResultatJeuSchema.nullable().default(null),
})
export type JeuTentative = z.output<typeof JeuTentativeSchema>

/** The score of a game played by tapping, from the answers the phone sent. */
export function evaluerJeuTactile(jeu: Jeu, reponses: ReponsesJeu): ResultatJeu {
  if (jeu.mecanique !== reponses.mecanique) {
    throw new Error(`Réponses de ${reponses.mecanique} pour un jeu ${jeu.mecanique}`)
  }
  switch (jeu.mecanique) {
    case 'mots_tombants': {
      const r = reponses as Extract<ReponsesJeu, { mecanique: 'mots_tombants' }>
      const vies = Math.max(0, jeu.vies - r.pieges_touches)
      const reussi = vies > 0 && r.attrapes >= jeu.min_attrapes
      return {
        reussi,
        etoiles: reussi ? Math.min(3, vies) : 0,
        score: r.attrapes,
        max: r.attrapes + r.manques,
        vies_restantes: vies,
        details: { pieges_touches: r.pieges_touches, manques: r.manques },
      }
    }
    case 'phrase_a_trou': {
      const r = reponses as Extract<ReponsesJeu, { mecanique: 'phrase_a_trou' }>
      const bonnes = jeu.questions.filter((q, i) => r.choix[i] === q.bonne).length
      const reussi = bonnes >= jeu.min_bonnes
      return {
        reussi,
        // Three for a clean sheet, two past the middle of what was left above the bar, one
        // for just enough.
        etoiles: !reussi
          ? 0
          : bonnes === jeu.questions.length
            ? 3
            : bonnes >= (jeu.min_bonnes + jeu.questions.length) / 2
              ? 2
              : 1,
        score: bonnes,
        max: jeu.questions.length,
        vies_restantes: null,
        details: { erreurs: jeu.questions.map((q, i) => r.choix[i] !== q.bonne) },
      }
    }
    case 'bon_ordre': {
      const r = reponses as Extract<ReponsesJeu, { mecanique: 'bon_ordre' }>
      // Replays the taps: a tap is right when it is the next piece still to place.
      let place = 0
      let erreurs = 0
      for (const touche of r.touches) {
        if (touche === place) place += 1
        else erreurs += 1
        if (place === jeu.morceaux.length) break
      }
      const complet = place === jeu.morceaux.length
      const reussi = complet && erreurs <= jeu.max_erreurs
      return {
        reussi,
        etoiles: !reussi ? 0 : erreurs === 0 ? 3 : erreurs === 1 ? 2 : 1,
        score: place,
        max: jeu.morceaux.length,
        vies_restantes: null,
        details: { erreurs },
      }
    }
    case 'sans_euh':
    case 'mots_imposes':
      throw new Error(`${jeu.mecanique} se joue à voix haute et se note sur l'analyse`)
  }
}

/** What the analysis gives a game played out loud. */
export interface Ecoute {
  /** Seconds of speech, from the first word to the last, pauses removed. */
  duree_parole_s: number
  /** Every filler heard, in order. */
  bequilles: readonly { mot: string; debut_s: number }[]
  mots_bequilles_par_minute: number | null
  /** The words of the transcript, in order. */
  mots: readonly string[]
}

/** Below this share of the asked time, the take is too short to count, whatever it holds. */
export const PART_MIN_PAROLE = 0.6

/** Lowercase, no accents, no punctuation: « Liberté, » meets « liberte ». */
export function normaliserMotJeu(mot: string): string {
  return mot
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9'-]/g, '')
}

/** True when the word (or its plural) is among the words said. */
export function motDit(cible: string, mots: readonly string[]): boolean {
  const morceaux = cible
    .split(/\s+/)
    .map(normaliserMotJeu)
    .filter((m) => m !== '')
  if (morceaux.length === 0) return false
  const dits = mots.map(normaliserMotJeu)
  const egal = (dit: string | undefined, voulu: string) =>
    dit !== undefined &&
    (dit === voulu || dit === `${voulu}s` || dit === `${voulu}x` || `${dit}s` === voulu)
  // A target of several words must be said in a row.
  for (let i = 0; i + morceaux.length <= dits.length; i += 1) {
    if (morceaux.every((m, k) => egal(dits[i + k], m))) return true
  }
  return false
}

/** The score of a game played out loud, from what the analysis heard. */
export function evaluerJeuVocal(jeu: Jeu, reponses: ReponsesJeu, ecoute: Ecoute): ResultatJeu {
  const assezLong = ecoute.duree_parole_s >= dureeJeu(jeu) * PART_MIN_PAROLE
  switch (jeu.mecanique) {
    case 'sans_euh': {
      const fautes = ecoute.bequilles.length
      const vies = Math.max(0, jeu.vies - fautes)
      const reussi = assezLong && vies > 0
      return {
        reussi,
        etoiles: reussi ? Math.min(3, vies) : 0,
        score: vies,
        max: jeu.vies,
        vies_restantes: vies,
        details: {
          bequilles: ecoute.bequilles.map((b) => b.mot),
          trop_court: !assezLong,
          duree_parole_s: Math.round(ecoute.duree_parole_s),
        },
      }
    }
    case 'mots_imposes': {
      const r = reponses as Extract<ReponsesJeu, { mecanique: 'mots_imposes' }>
      const serie = jeu.series[r.serie] ?? jeu.series[0]
      const mots = serie?.mots ?? []
      const utilises = mots.map((mot) => motDit(mot, ecoute.mots))
      const nombre = utilises.filter(Boolean).length
      const reussi = assezLong && nombre === mots.length
      const fluide = (ecoute.mots_bequilles_par_minute ?? 0) < 2
      return {
        reussi,
        etoiles: !reussi ? 0 : fluide ? 3 : 2,
        score: nombre,
        max: mots.length,
        vies_restantes: null,
        details: {
          mots,
          utilises,
          trop_court: !assezLong,
          duree_parole_s: Math.round(ecoute.duree_parole_s),
        },
      }
    }
    default:
      throw new Error(`${jeu.mecanique} se joue en touchant l'écran`)
  }
}

/** How long the game asks the person to speak or play, in seconds. */
export function dureeJeu(jeu: Jeu): number {
  switch (jeu.mecanique) {
    case 'mots_tombants':
    case 'sans_euh':
    case 'mots_imposes':
      return jeu.duree_s
    case 'phrase_a_trou':
      return jeu.questions.length * Math.max(jeu.secondes_par_question, 10)
    case 'bon_ordre':
      return 60
  }
}
