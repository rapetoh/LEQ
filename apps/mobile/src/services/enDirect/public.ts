/**
 * The audience of « En direct » (docs/JEUX.md): the life bar of a segment. It grows while the
 * voice holds it and leaves when the voice loses it, and every move has a cause the result can
 * name (« À 0:12, 3 s de blanc : 410 spectateurs partis »). Pure: the screen feeds it what the
 * listening measured, ten times a second, and draws what it answers.
 */

/** What a segment judges. Each chapter adds rules; a segment turns on the ones it teaches. */
export type Regle = 'blanc' | 'volume' | 'pauses' | 'bequilles' | 'prompteur'

export interface ReglesSegment {
  regles: readonly Regle[]
  /** Silence allowed before the air goes dead, in seconds. */
  blancMaxS: number
  /** The green of the meter, in dBFS of the voice. */
  volume: { min: number; max: number }
}

/** The green of the meter, in dBFS: a voice at arm's length, neither murmured nor shouted. */
export const VOLUME_VERT = { min: -38, max: -12 } as const

export const REGLES_PAR_DEFAUT: ReglesSegment = {
  regles: ['blanc'],
  blancMaxS: 2,
  volume: VOLUME_VERT,
}

/** What the listening measured since the last step. */
export interface Signaux {
  /** Seconds since the light went red. */
  t: number
  parle: boolean
  /** The silence going on, in seconds; the wait before the first word counts too. */
  silenceS: number
  /** Median loudness of the voice over the last second and a half, or null. */
  volumeDb: number | null
  /** Filler words heard since the last step. */
  bequilles: readonly string[]
  /** A pause that just ended, in seconds, and the speech before it. */
  pauseFinie?: { dureeS: number; paroleAvantS: number }
  /** Seconds of speech since the last pause of half a second or more. */
  tiradeS: number
  /** Words of the prompter text skipped since the last step. */
  motsSautes?: number
}

export type Reaction =
  | { type: 'blanc'; dureeS: number }
  | { type: 'retour' }
  | { type: 'bequille'; mot: string; total: number }
  | { type: 'tropBas' }
  | { type: 'tropFort' }
  | { type: 'bellePause' }
  | { type: 'respire' }
  | { type: 'motSaute' }
  | { type: 'bien' }

export type Cause = 'blanc' | 'bequille' | 'volume' | 'tirade' | 'prompteur'

/** A loss, kept for the result: when, why, how many. */
export interface Moment {
  t: number
  cause: Cause
  perte: number
  /** The length of the dead air, the filler word said, or which way the voice left the green. */
  detail?: number | string
}

/** Per second, as a share of the audience. */
const CROISSANCE = 0.012
const FUITE_BLANC = 0.05
const ACCELERATION_BLANC = 0.03
const FUITE_BLANC_MAX = 0.25
const FUITE_VOLUME = 0.02
const FUITE_TIRADE = 0.015
const TIRADE_MAX_S = 10
/** Instant moves. */
const PERTE_BEQUILLE = 0.05
const PERTE_MOT_SAUTE = 0.02
const GAIN_BELLE_PAUSE = 0.02
/** The chat says « 🔥 » at most this often while things go well. */
const BIEN_TOUTES_LES_S = 3

export class Public {
  private spectateursExacts: number
  private readonly moments: Moment[] = []
  private blancEnCours: Moment | null = null
  private volumeEnCours: Moment | null = null
  private tiradeEnCours: Moment | null = null
  private dernierBien = 0
  private dernierVolume: 'bas' | 'fort' | null = null
  private bequillesDites = 0
  private respireDit = false

  constructor(
    readonly depart: number,
    private readonly reglesSegment: ReglesSegment = REGLES_PAR_DEFAUT,
  ) {
    this.spectateursExacts = depart
  }

  get spectateurs(): number {
    return Math.round(this.spectateursExacts)
  }

  /** Every loss, in order. */
  pertes(): readonly Moment[] {
    return this.moments
  }

  private juge(regle: Regle): boolean {
    return this.reglesSegment.regles.includes(regle)
  }

  private perdre(part: number, moment: Moment | null, cause: Cause, t: number): Moment {
    const perte = this.spectateursExacts * part
    this.spectateursExacts -= perte
    if (moment) {
      moment.perte += perte
      return moment
    }
    const nouveau: Moment = { t, cause, perte }
    this.moments.push(nouveau)
    return nouveau
  }

  /** One step of `dt` seconds. Answers what the chat and the screen react to. */
  avancer(dt: number, s: Signaux): Reaction[] {
    const reactions: Reaction[] = []
    let enFaute = false

    // Dead air: past the limit, the audience leaves, faster each second.
    const limite = this.reglesSegment.blancMaxS
    if (this.juge('blanc') && !s.parle && s.silenceS > limite) {
      enFaute = true
      const au_dela = s.silenceS - limite
      const taux = Math.min(FUITE_BLANC + ACCELERATION_BLANC * au_dela, FUITE_BLANC_MAX)
      if (!this.blancEnCours) reactions.push({ type: 'blanc', dureeS: s.silenceS })
      // The moment is dated from the start of the silence: « À 0:12, 3 s de blanc ».
      this.blancEnCours = this.perdre(taux * dt, this.blancEnCours, 'blanc', s.t - s.silenceS)
      this.blancEnCours.detail = s.silenceS
    } else if (this.blancEnCours && s.parle) {
      this.blancEnCours = null
      reactions.push({ type: 'retour' })
    }

    if (this.juge('bequilles')) {
      for (const mot of s.bequilles) {
        this.bequillesDites += 1
        const moment = this.perdre(PERTE_BEQUILLE, null, 'bequille', s.t)
        moment.detail = mot
        reactions.push({ type: 'bequille', mot, total: this.bequillesDites })
      }
    }

    // The meter: only while speaking, and only once the voice has been measured.
    if (this.juge('volume') && s.parle && s.volumeDb !== null) {
      const { min, max } = this.reglesSegment.volume
      const hors = s.volumeDb < min ? 'bas' : s.volumeDb > max ? 'fort' : null
      if (hors) {
        enFaute = true
        if (hors !== this.dernierVolume)
          reactions.push({ type: hors === 'bas' ? 'tropBas' : 'tropFort' })
        this.volumeEnCours = this.perdre(FUITE_VOLUME * dt, this.volumeEnCours, 'volume', s.t)
        this.volumeEnCours.detail = hors
      } else {
        this.volumeEnCours = null
      }
      this.dernierVolume = hors
    }

    if (this.juge('pauses')) {
      if (s.pauseFinie && s.pauseFinie.dureeS >= 0.5 && s.pauseFinie.dureeS <= limite) {
        if (s.pauseFinie.paroleAvantS >= 1.5) {
          this.spectateursExacts *= 1 + GAIN_BELLE_PAUSE
          reactions.push({ type: 'bellePause' })
        }
      }
      if (s.parle && s.tiradeS > TIRADE_MAX_S) {
        enFaute = true
        if (!this.respireDit) reactions.push({ type: 'respire' })
        this.respireDit = true
        this.tiradeEnCours = this.perdre(FUITE_TIRADE * dt, this.tiradeEnCours, 'tirade', s.t)
      } else if (s.tiradeS <= TIRADE_MAX_S) {
        this.tiradeEnCours = null
        this.respireDit = false
      }
    }

    if (this.juge('prompteur') && s.motsSautes) {
      for (let i = 0; i < s.motsSautes; i += 1) {
        this.perdre(PERTE_MOT_SAUTE, null, 'prompteur', s.t)
        reactions.push({ type: 'motSaute' })
      }
    }

    // A voice that holds the air brings people in.
    if (s.parle && !enFaute) {
      this.spectateursExacts *= 1 + CROISSANCE * dt
      if (s.t - this.dernierBien >= BIEN_TOUTES_LES_S) {
        this.dernierBien = s.t
        reactions.push({ type: 'bien' })
      }
    }
    return reactions
  }
}
