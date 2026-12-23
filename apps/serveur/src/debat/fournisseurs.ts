/**
 * The three providers a debate needs, each behind an interface, each with a stub that runs the
 * whole loop without a key (decision 13 of the plan, and the same shape as the batch
 * transcriber of Phase 1).
 *
 * They are separate interfaces because the bench may not pick one company for all three: the
 * best French streaming transcription and the best French voice are not obviously the same
 * supplier. Swapping any of them is a config change, never a rewrite.
 */
import type { Logger } from '../log.js'
import type {
  ConsommationDirect,
  ConsommationTexte,
  ConsommationTranscription,
  ConsommationVoix,
} from './consommation.js'

// --------------------------------------------------------------------------------------------
// Streaming transcription
// --------------------------------------------------------------------------------------------

export interface SegmentTranscrit {
  texte: string
  /** False while the provider may still revise it. */
  definitif: boolean
}

/** What one turn of speech amounted to, once the floor has passed. */
export interface TourTranscrit {
  /** Everything the person said in that turn, pauses included. */
  texte: string
  /** Seconds of speech, silence excluded: the cap of a session counts speech (chapter 10). */
  dureeS: number
}

/**
 * One person speaking, transcribed as they speak.
 *
 * This interface does not decide when a turn ends, and that is the whole point: a provider's
 * endpointing fires on a pause, and a pause in an argument is not the end of a turn. It reports
 * what it hears (`surSegment`) and whether it hears anyone (`surParole`); the conductor decides
 * when the floor moves and calls `terminer` to close the turn it has decided to close.
 */
export interface FluxTranscription {
  /** One chunk of audio from the app. */
  ecrire(octets: Uint8Array): void
  /**
   * Closes the current turn: flushes whatever the provider is still holding and answers what
   * was said since the last turn. The next turn starts empty.
   */
  terminer(): Promise<TourTranscrit>
  fermer(): void
}

export interface OptionsFlux {
  langue: 'fr'
  /** The turn so far, as it grows. `definitif` marks a piece the provider will not revise. */
  surSegment: (segment: SegmentTranscrit) => void
  /**
   * Speech started, or speech stopped, from the provider's own voice detection. The conductor
   * runs its end-of-turn clock on this, and the app draws the countdown from it, so a silence
   * that is about to pass the floor is visible before it does.
   */
  surParole?: (actif: boolean) => void
  /** What the provider consumed, reported as it goes; the session adds it up. */
  surConsommation?: (partie: ConsommationTranscription) => void
}

export interface TranscripteurFlux {
  readonly nom: string
  ouvrir(options: OptionsFlux): FluxTranscription
}

// --------------------------------------------------------------------------------------------
// The opponent
// --------------------------------------------------------------------------------------------

export interface ContexteAdversaire {
  these: string
  ton: string
  /** The debate so far, oldest first. */
  tours: ReadonlyArray<{ numero?: number; locuteur: 'utilisateur' | 'retor'; texte: string }>
  /** What the model consumed for this answer, once per call. */
  surConsommation?: (partie: ConsommationTexte) => void
}

/**
 * Rétor. The cahier is firm on one point: the answer must really answer what was just said. A
 * scripted opponent produces objections that do not match the argument, the person notices at
 * the first turn, and they stop trusting the rest of the application at the same time.
 *
 * Rétor and the debrief are the only French a person reads that this codebase does not write
 * itself, so the system prompt of a real implementation carries the writing rules as a hard
 * constraint, in the model's own instructions: plain French, tutoiement, and none of the
 * constructions banned in docs/STRINGS.md, "How the text must not sound". A model left to its
 * own devices writes exactly the contrastive pairs and aphorisms that section exists to remove
 * ("ce n'est pas un argument, c'est une intuition"), which would undo the pass on every other
 * string in the application. `npm run strings` cannot see runtime text: the prompt is the only
 * place this is enforced, and a sample of real turns is read against the checklist before the
 * provider ships.
 */
export interface Adversaire {
  readonly nom: string
  repondre(contexte: ContexteAdversaire): Promise<string>
  /** The model that writes the note, kept with what it consumed so its cost reads right. */
  readonly modeleDebrief?: string
  /** The end-of-debate note, written from the transcript and never from the audio (chapter 2). */
  debriefer(contexte: ContexteDebrief): Promise<Debrief>
}

/** A turn as the debrief reads it: numbered, so a moment can point back at it. */
export interface TourDebrief {
  numero: number
  locuteur: 'utilisateur' | 'retor'
  texte: string
}

export interface ContexteDebrief extends ContexteAdversaire {
  tours: readonly TourDebrief[]
}

/** One moment of the debate, quoted from the turn it comes from (DebriefSchema in the domain). */
export interface MomentDebrief {
  genre: 'force' | 'a_reprendre'
  titre: string
  tour: number
  citation: string
  explication: string
}

export interface Debrief {
  /** One sentence on the whole debate. */
  bilan: string
  /** Who argued better, with the reason. Null when the person said too little to judge. */
  verdict: { vainqueur: 'personne' | 'retor' | 'egalite'; raison: string } | null
  /** Two or three moments, each quoted from the transcript. */
  moments: MomentDebrief[]
  /** The one thing to work on next. */
  levier: { titre: string; conseil: string } | null
  /** Written by a stubbed opponent, while the providers are not wired. */
  provisoire: boolean
}

// --------------------------------------------------------------------------------------------
// The voice
// --------------------------------------------------------------------------------------------

/** Who the person hears. The provider's own voice names stay inside the provider. */
export type QuiParle = 'homme' | 'femme'

export interface Voix {
  readonly nom: string
  /**
   * Says a sentence. Chunked, because the app must start playing before the whole answer is
   * synthesised: that is most of the two-second budget.
   */
  dire(
    texte: string,
    surConsommation?: (partie: ConsommationVoix) => void,
    qui?: QuiParle,
  ): AsyncIterable<Uint8Array>
}

// --------------------------------------------------------------------------------------------
// Rétor's live voice
// --------------------------------------------------------------------------------------------

/**
 * Rétor as one speech-to-speech model (ADR-015): he hears the person's turn and answers it out
 * loud, with no transcript and no synthesis in between. The written path (an opponent, then a
 * voice) took two and a half to three seconds from the end of a turn to his first word, and
 * spoke with presets made for English; this one answers in under a second.
 *
 * The conductor still decides who holds the floor. The model never takes a turn on its own: it
 * answers when it is asked to (`repondre`), and the turn it answers is the one the server
 * closed. The person's words are still transcribed apart, for the screen and the debrief.
 */
export interface ContexteRetorDirect {
  these: string
  ton: string
  qui: QuiParle
  /** What was already said, oldest first: a resume, or turns answered on the written path. */
  tours: ReadonlyArray<{ locuteur: 'utilisateur' | 'retor'; texte: string }>
  surConsommation?: (partie: ConsommationDirect) => void
}

/** A piece of an answer as it comes: his voice (24 kHz PCM16 mono), or his words so far. */
export type MorceauReplique =
  { type: 'audio'; octets: Uint8Array } | { type: 'texte'; texte: string }

export interface RepliqueDirecte {
  /**
   * His voice and his words, as the model makes them. Ends when he has finished, or at once when
   * he is cut off. Throws when the provider fails.
   */
  readonly morceaux: AsyncIterable<MorceauReplique>
  /**
   * The person cut in after hearing `entenduMs` of the answer. The rest is not sent, and the
   * model forgets it said it.
   */
  couper(entenduMs: number): void
  /** What he said, set in the app's typography: all of it, or the words heard before the cut. */
  texteDit(): { texte: string; coupe: boolean }
}

export interface SessionDirecte {
  /** False once the provider has dropped the session. The conductor opens another one. */
  readonly utilisable: boolean
  /** One chunk of the person's 16 kHz PCM, while the floor is theirs. */
  ecouter(octets: Uint8Array): void
  /** Drops what was heard since the last answer: a turn that will not be answered. */
  oublier(): void
  /** Answers what was heard since the last answer. */
  repondre(): RepliqueDirecte
  /** A turn said on the written path, so the next live answer knows about it. */
  memoriser(tour: { locuteur: 'utilisateur' | 'retor'; texte: string }): void
  fermer(): void
}

export interface RetorDirect {
  readonly nom: string
  ouvrir(contexte: ContexteRetorDirect): SessionDirecte
}

/**
 * The words of an answer the person heard, when they cut it off after `entenduMs` of `audioMs`.
 * The model's transcript runs ahead of its voice, so the heard share of the audio picks the heard
 * share of the words, rounded down to a whole word, and the line ends on « … » as a sentence cut
 * off does. Nothing heard is nothing written.
 */
export function motsEntendus(texte: string, entenduMs: number, audioMs: number): string {
  const mots = texte
    .trim()
    .split(/\s+/)
    .filter((mot) => mot !== '')
  if (mots.length === 0 || entenduMs <= 0 || audioMs <= 0) return ''
  if (entenduMs >= audioMs) return texte.trim()
  const nombre = Math.floor((mots.length * entenduMs) / audioMs)
  if (nombre <= 0) return ''
  const garde = mots
    .slice(0, nombre)
    .join(' ')
    .replace(/[\s,;:.!?\u00a0\u202f]+$/u, '')
  return `${garde}\u2026`
}

// --------------------------------------------------------------------------------------------
// Stubs: the whole loop, no key, deterministic
// --------------------------------------------------------------------------------------------

/**
 * Transcribes by counting: every chunk becomes a word. Deterministic, instant, and enough to
 * run the protocol end to end on a simulator before any provider is chosen.
 *
 * It hears a chunk as speech and calls the silence when nothing has arrived for a moment, so a
 * stubbed debate exercises the same floor rules as a real one: the turn ends on the silence or
 * on the button, never on the provider's own idea of a sentence.
 */
export class TranscripteurFluxStub implements TranscripteurFlux {
  readonly nom = 'stub'

  constructor(
    private readonly log?: Logger,
    private readonly silenceMs = 250,
  ) {}

  ouvrir(options: OptionsFlux): FluxTranscription {
    let morceaux = 0
    let ferme = false
    let parle = false
    let minuteur: ReturnType<typeof setTimeout> | null = null
    const texte = () => `Tour transcrit de ${morceaux} morceau${morceaux > 1 ? 'x' : ''}.`
    const taire = () => {
      if (!parle) return
      parle = false
      options.surParole?.(false)
    }
    return {
      ecrire: () => {
        if (ferme) return
        morceaux += 1
        if (!parle) {
          parle = true
          options.surParole?.(true)
        }
        if (minuteur) clearTimeout(minuteur)
        minuteur = setTimeout(taire, this.silenceMs)
        minuteur.unref?.()
        options.surSegment({ texte: texte(), definitif: false })
      },
      terminer: async () => {
        if (minuteur) clearTimeout(minuteur)
        minuteur = null
        taire()
        if (ferme) return { texte: '', dureeS: 0 }
        const dit = texte()
        options.surSegment({ texte: dit, definitif: true })
        options.surConsommation?.({ audio_entree_s: morceaux / 10 })
        // The stub hears every chunk as speech: a hundred milliseconds each, as the phone sends.
        const duree = morceaux / 10
        morceaux = 0
        return { texte: dit, dureeS: duree }
      },
      fermer: () => {
        ferme = true
        if (minuteur) clearTimeout(minuteur)
        minuteur = null
        this.log?.debug({ morceaux }, 'flux de transcription ferme')
      },
    }
  }
}

/** Answers something that names the thesis, so a stubbed debate is still readable on screen. */
export class AdversaireStub implements Adversaire {
  readonly nom = 'stub'

  async repondre(contexte: ContexteAdversaire): Promise<string> {
    contexte.surConsommation?.({ jetons_entree: 0, jetons_caches: 0, jetons_sortie: 0, appels: 1 })
    const these = contexte.these.trim().replace(/\.$/, '')
    return `Je maintiens la thèse\u00a0: «\u202f${these}\u202f». Donne-moi un exemple précis qui prouve le contraire.`
  }

  async debriefer(_contexte: ContexteDebrief): Promise<Debrief> {
    // No invented moments: they would be the stub's own transcript, which reads as a bug. The
    // screen says the debrief is provisional and shows nothing it would have to make up.
    return { bilan: '', verdict: null, moments: [], levier: null, provisoire: true }
  }
}

/** Says nothing, in chunks. Lets the app exercise its player without a voice provider. */
export class VoixStub implements Voix {
  readonly nom = 'stub'

  async *dire(
    texte: string,
    surConsommation?: (partie: ConsommationVoix) => void,
  ): AsyncIterable<Uint8Array> {
    const morceaux = Math.max(1, Math.ceil(texte.length / 40))
    for (let i = 0; i < morceaux; i += 1) yield new Uint8Array(0)
    surConsommation?.({ caracteres: texte.length, audio_s: 0, appels: 1 })
  }
}

/**
 * Rétor's live voice with no provider: three chunks of silence and a sentence, answered at once.
 * Enough for the conductor's tests to run a whole live debate, cuts included.
 */
export class RetorDirectStub implements RetorDirect {
  readonly nom = 'stub'
  /** The sessions opened, newest last, so a test can look at what each one heard. */
  readonly sessions: SessionDirecteStub[] = []

  constructor(private readonly options: { echouer?: boolean; attenteMs?: number } = {}) {}

  ouvrir(contexte: ContexteRetorDirect): SessionDirecte {
    const session = new SessionDirecteStub(contexte, this.options)
    this.sessions.push(session)
    return session
  }
}

export class SessionDirecteStub implements SessionDirecte {
  utilisable = true
  octetsEntendus = 0
  reponses = 0
  memoire: Array<{ locuteur: 'utilisateur' | 'retor'; texte: string }>
  coupures: number[] = []

  constructor(
    contexte: ContexteRetorDirect,
    private readonly options: { echouer?: boolean; attenteMs?: number },
  ) {
    this.memoire = [...contexte.tours]
  }

  ecouter(octets: Uint8Array): void {
    this.octetsEntendus += octets.byteLength
  }

  oublier(): void {
    this.octetsEntendus = 0
  }

  repondre(): RepliqueDirecte {
    this.reponses += 1
    const texte = 'Je maintiens ma position. Donne-moi un exemple précis.'
    const echouer = this.options.echouer === true
    const attenteMs = this.options.attenteMs ?? 0
    let coupeA: number | null = null
    let reveil: (() => void) | null = null
    const session = this
    // One second of voice per chunk, 48,000 bytes of 24 kHz PCM16.
    const morceaux = (async function* (): AsyncIterable<MorceauReplique> {
      if (echouer) throw new Error('stub: voix en direct indisponible')
      for (let i = 0; i < 3; i += 1) {
        if (attenteMs > 0) {
          await new Promise<void>((resoudre) => {
            reveil = resoudre
            setTimeout(resoudre, attenteMs).unref?.()
          })
          reveil = null
        }
        if (coupeA !== null) return
        yield {
          type: 'texte',
          texte: texte
            .split(' ')
            .slice(0, (i + 1) * 3)
            .join(' '),
        }
        yield { type: 'audio', octets: new Uint8Array(48_000) }
      }
    })()
    return {
      morceaux,
      couper: (entenduMs) => {
        coupeA = entenduMs
        session.coupures.push(entenduMs)
        ;(reveil as (() => void) | null)?.()
      },
      texteDit: () =>
        coupeA === null
          ? { texte, coupe: false }
          : { texte: motsEntendus(texte, coupeA, 3000), coupe: true },
    }
  }

  memoriser(tour: { locuteur: 'utilisateur' | 'retor'; texte: string }): void {
    this.memoire.push(tour)
  }

  fermer(): void {
    this.utilisable = false
  }
}
