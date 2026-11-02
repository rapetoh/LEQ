/**
 * Live listening for the voice games: the microphone's frames in, what the voice is doing out,
 * every 10 ms, on the phone. Pure on purpose, like pcm.ts: it runs on every frame, it is tested
 * on synthetic signals, and nothing in it needs the network.
 *
 * What it can tell at once, and was checked on real French speech on 2026-10-24 (radio
 * interviews, word times from Whisper as the reference): whether the person is speaking, how
 * long the current silence is, how loud the voice is, its pitch and how much it moves, and the
 * syllables as they come, which give the speaking rate. What it cannot tell is « euh »: a filled
 * pause lasts about 0.2 s on real speech and looks like any syllable (0 out of 20 found by
 * shape), so hesitations are judged sentence by sentence elsewhere, never here.
 *
 * The signal is brought down to 8 kHz first: pitch lives under 400 Hz and the syllables in the
 * loudness curve, so a quarter of the samples is enough and keeps a frame well under a
 * millisecond of Hermes.
 */

/** The analysis rate. Pitch up to 400 Hz and syllables need nothing more. */
const ANALYSE_HZ = 8000
/** 10 ms between two frames. */
const PAS = 80
/** 32 ms window for pitch and loudness. */
const FENETRE = 256
/** Pitch search range: 400 Hz down to 70 Hz. */
const TAU_MIN = 20
const TAU_MAX = 115
const DUREE_TRAME_S = PAS / ANALYSE_HZ
/** Frames spent learning the room before anything counts as a voice: 0.3 s. */
const TRAMES_CALIBRAGE = 30

export interface ReglagesEcoute {
  /** dB above the room's noise for a frame to count as voice. */
  margeParoleDb: number
  /** Never voice under this, whatever the room: a silent room is not a quiet voice. */
  plancherParoleDb: number
  /** Frames of voice in a row before speech is said to start (30 ms). */
  tramesDebut: number
  /** Frames without voice before speech is said to stop (250 ms): shorter is a breath. */
  tramesFin: number
  /** YIN threshold: under it the frame is voiced. */
  seuilVoisement: number
  /** A syllable needs its loudness peak this far above the dip before it. */
  creuxSyllabeDb: number
  /** Two syllables are never closer than this. */
  ecartSyllabeS: number
  /** Seconds of speech the rate and the melody are measured over. */
  fenetreMesureS: number
  /** Samples (at 8 kHz) of the short loudness window the syllables are read on. */
  fenetreSyllabe: number
  /** Frames the syllable loudness is averaged over. */
  lissageSyllabe: number
}

export const REGLAGES_ECOUTE: ReglagesEcoute = {
  margeParoleDb: 10,
  plancherParoleDb: -55,
  tramesDebut: 3,
  tramesFin: 25,
  seuilVoisement: 0.3,
  creuxSyllabeDb: 3,
  ecartSyllabeS: 0.09,
  fenetreMesureS: 4,
  fenetreSyllabe: 160,
  lissageSyllabe: 2,
}

export type EvenementEcoute =
  /** Speech starts; `apresSilenceS` is the silence it ends (the wait, the first time). */
  | { type: 'parole'; t: number; apresSilenceS: number }
  /** Speech stops: the silence starts at `t`. */
  | { type: 'silence'; t: number }
  /** A syllable, at its loudness peak. */
  | { type: 'syllabe'; t: number }

export interface EtatVoix {
  /** Seconds of audio listened to. */
  t: number
  /** Loudness for a meter: rises at once, falls slowly. dBFS. */
  niveauDb: number
  /** Median loudness of the voice over the last second and a half of speech. dBFS, or null. */
  volumeParoleDb: number | null
  parle: boolean
  /** Length of the silence going on, 0 while speaking. */
  silenceS: number
  /** Seconds of speech since the start. */
  paroleS: number
  /** Pitch of the last voiced frame, if the voice is voiced right now. */
  hauteurHz: number | null
  /** Syllables per second of speech, pauses left out, over the last few seconds. Null at first. */
  syllabesParS: number | null
  /** How much the pitch moves, in semitones (10th to 90th percentile), over the last seconds. */
  melodieDemiTons: number | null
}

export class Ecoute {
  private readonly reglages: ReglagesEcoute
  private readonly facteur: number
  private readonly fenetre = new Float32Array(FENETRE)
  private readonly diff = new Float32Array(TAU_MAX + 1)
  private remplie = 0
  private depuisPas = 0
  private accu = 0
  private accuN = 0
  private trame = 0
  private bruitDb = -60
  private sourd = false
  private readonly calibrage: number[] = []
  private actives = 0
  private inactives = 0
  private parle = false
  private debutSilence = 0
  private paroleS = 0
  private niveau = -100
  private hauteur: number | null = null
  /** Loudness, smoothed over three frames, for the syllable peaks. */
  private lisse: number[] = []
  private dernierPic = -1
  private creuxDepuisPic = Infinity
  private montee = false
  /** Times of syllables, and of each frame of speech, kept over the measuring window. */
  private syllabes: number[] = []
  private tramesParole: { t: number; db: number; demiTons: number | null }[] = []
  private readonly ecouteurs = new Set<(e: EvenementEcoute) => void>()

  constructor(frequence: number, reglages: Partial<ReglagesEcoute> = {}) {
    this.reglages = { ...REGLAGES_ECOUTE, ...reglages }
    this.facteur = Math.max(1, Math.round(frequence / ANALYSE_HZ))
  }

  /** The room's noise floor as learnt so far, dBFS (-60 in a quiet room, -30 at most). */
  bruit(): number {
    return this.bruitDb
  }

  surEvenement(ecouteur: (e: EvenementEcoute) => void): () => void {
    this.ecouteurs.add(ecouteur)
    return () => this.ecouteurs.delete(ecouteur)
  }

  /**
   * Raw samples in [-1, 1], at the rate given to the constructor, in pieces of any size. `sourd`
   * lets the time run without listening (the phone is vibrating): the state stays as it was.
   */
  pousser(echantillons: Float32Array, sourd = false): void {
    this.sourd = sourd
    for (let i = 0; i < echantillons.length; i += 1) {
      this.accu += echantillons[i] ?? 0
      this.accuN += 1
      if (this.accuN < this.facteur) continue
      const valeur = this.accu / this.facteur
      this.accu = 0
      this.accuN = 0
      if (this.remplie < FENETRE) {
        this.fenetre[this.remplie] = valeur
        this.remplie += 1
        if (this.remplie < FENETRE) continue
      } else {
        this.fenetre.copyWithin(0, 1)
        this.fenetre[FENETRE - 1] = valeur
      }
      this.depuisPas += 1
      if (this.depuisPas >= PAS || this.trame === 0) {
        this.depuisPas = 0
        this.analyserTrame()
      }
    }
  }

  etat(): EtatVoix {
    const t = this.temps()
    return {
      t,
      niveauDb: this.niveau,
      volumeParoleDb: this.volumeParole(t),
      parle: this.parle,
      silenceS: this.parle ? 0 : t - this.debutSilence,
      paroleS: this.paroleS,
      hauteurHz: this.hauteur,
      syllabesParS: this.debit(),
      melodieDemiTons: this.melodie(),
    }
  }

  private temps(): number {
    return this.trame * DUREE_TRAME_S
  }

  private emettre(evenement: EvenementEcoute): void {
    for (const ecouteur of this.ecouteurs) ecouteur(evenement)
  }

  private analyserTrame(): void {
    const t = this.temps()
    this.trame += 1
    if (this.sourd) {
      if (this.parle) this.paroleS += DUREE_TRAME_S
      return
    }
    let energie = 0
    for (let i = 0; i < FENETRE; i += 1) {
      const v = this.fenetre[i] ?? 0
      energie += v * v
    }
    const db = 10 * Math.log10(energie / FENETRE + 1e-12)
    const f0 = db > this.reglages.plancherParoleDb ? this.yin() : null
    // The syllables on a shorter window, the low rumble taken out (first difference): vowels
    // stand out from the consonants between them, and fast speech keeps its dips.
    const court = this.reglages.fenetreSyllabe
    let energieVoyelles = 0
    for (let i = FENETRE - court; i < FENETRE; i += 1) {
      const v = (this.fenetre[i] ?? 0) - 0.95 * (this.fenetre[i - 1] ?? 0)
      energieVoyelles += v * v
    }
    const dbVoyelles = 10 * Math.log10(energieVoyelles / court + 1e-12)

    // The room's noise. The first 0.3 s (the game's countdown) only learn it, so a café's hum is
    // never taken for a voice; after that it follows a quieter frame at once and a louder one
    // slowly (2 dB a second), so a long sentence never becomes the floor. Someone who speaks
    // during the countdown is heard from their first pause, when the floor drops to the room.
    if (this.trame <= TRAMES_CALIBRAGE) {
      this.calibrage.push(db)
      const tries = [...this.calibrage].sort((a, b) => a - b)
      this.bruitDb = Math.min(tries[Math.floor(tries.length / 2)] ?? db, -30)
    } else {
      this.bruitDb = db < this.bruitDb ? db : Math.min(this.bruitDb + 0.02, -30)
    }

    this.niveau = Math.max(db, this.niveau - 0.5)
    this.hauteur = f0

    const active =
      this.trame > TRAMES_CALIBRAGE &&
      db > this.reglages.plancherParoleDb &&
      db > this.bruitDb + this.reglages.margeParoleDb &&
      (f0 !== null || db > this.bruitDb + this.reglages.margeParoleDb + 8)
    this.suivreParole(t, active)
    if (this.parle) {
      this.paroleS += DUREE_TRAME_S
      this.tramesParole.push({ t, db, demiTons: f0 === null ? null : 12 * Math.log2(f0 / 100) })
    }
    this.suivreSyllabes(t, dbVoyelles, db, f0 !== null)
    this.oublier(t)
  }

  private suivreParole(t: number, active: boolean): void {
    if (active) {
      this.actives += 1
      this.inactives = 0
      if (!this.parle && this.actives >= this.reglages.tramesDebut) {
        const debut = t - (this.reglages.tramesDebut - 1) * DUREE_TRAME_S
        this.parle = true
        // The first time, the silence is the wait before the first word.
        this.emettre({
          type: 'parole',
          t: debut,
          apresSilenceS: Math.max(0, debut - this.debutSilence),
        })
      }
      return
    }
    this.actives = 0
    this.inactives += 1
    if (this.parle && this.inactives >= this.reglages.tramesFin) {
      this.parle = false
      this.debutSilence = t - (this.reglages.tramesFin - 1) * DUREE_TRAME_S
      // The frames of the trailing silence were counted as speech while it was not yet known.
      this.paroleS = Math.max(0, this.paroleS - (this.reglages.tramesFin - 1) * DUREE_TRAME_S)
      this.emettre({ type: 'silence', t: this.debutSilence })
    }
  }

  /**
   * Syllable nuclei the way de Jong and Wempe find them in Praat: a peak of loudness, voiced, at
   * least `creuxSyllabeDb` above the dip that separates it from the previous one.
   */
  private suivreSyllabes(t: number, db: number, dbTrame: number, voisee: boolean): void {
    this.lisse.push(db)
    if (this.lisse.length > this.reglages.lissageSyllabe) this.lisse.shift()
    const courant = this.lisse.reduce((a, b) => a + b, 0) / this.lisse.length
    const precedent = this.dernierLisse
    this.dernierLisse = courant
    if (precedent === null) return
    if (courant > precedent) {
      this.montee = true
      return
    }
    if (this.montee && courant <= precedent) {
      this.montee = false
      const pic = precedent
      const tPic = t - DUREE_TRAME_S
      const assezHaut = dbTrame > this.bruitDb + this.reglages.margeParoleDb + 2
      const assezCreuse = pic - this.creuxDepuisPic >= this.reglages.creuxSyllabeDb
      const assezLoin = this.dernierPic < 0 || tPic - this.dernierPic >= this.reglages.ecartSyllabeS
      if (this.parle && voisee && assezHaut && assezCreuse && assezLoin) {
        this.dernierPic = tPic
        this.creuxDepuisPic = Infinity
        this.syllabes.push(tPic)
        this.emettre({ type: 'syllabe', t: tPic })
        return
      }
    }
    this.creuxDepuisPic = Math.min(this.creuxDepuisPic, courant)
  }

  private dernierLisse: number | null = null

  /** Keeps only what the measuring window needs, counted in seconds of speech. */
  private oublier(t: number): void {
    const garde = this.reglages.fenetreMesureS * 3
    while (this.tramesParole.length > 0 && (this.tramesParole[0]?.t ?? t) < t - garde) {
      this.tramesParole.shift()
    }
    while (this.syllabes.length > 0 && (this.syllabes[0] ?? t) < t - garde) this.syllabes.shift()
  }

  /** The last `fenetreMesureS` seconds of speech, whatever the pauses between them. */
  private dernieresTrames(): { t: number; db: number; demiTons: number | null }[] {
    const n = Math.round(this.reglages.fenetreMesureS / DUREE_TRAME_S)
    return this.tramesParole.slice(-n)
  }

  private debit(): number | null {
    const trames = this.dernieresTrames()
    const premiere = trames[0]
    if (!premiere || trames.length * DUREE_TRAME_S < 1.5) return null
    const syllabes = this.syllabes.filter((s) => s >= premiere.t).length
    return syllabes / (trames.length * DUREE_TRAME_S)
  }

  private melodie(): number | null {
    const tons = this.dernieresTrames()
      .map((f) => f.demiTons)
      .filter((v): v is number => v !== null)
      .sort((a, b) => a - b)
    if (tons.length < 50) return null
    const quantile = (q: number) => tons[Math.min(tons.length - 1, Math.floor(q * tons.length))]!
    return quantile(0.9) - quantile(0.1)
  }

  private volumeParole(t: number): number | null {
    const recents = this.tramesParole.filter((f) => f.t >= t - 1.5).map((f) => f.db)
    if (recents.length < 20) return null
    recents.sort((a, b) => a - b)
    return recents[Math.floor(recents.length / 2)]!
  }

  /** YIN pitch on the current window; null when the frame is not voiced. */
  private yin(): number | null {
    const largeur = FENETRE - TAU_MAX
    const d = this.diff
    let somme = 0
    for (let tau = 1; tau <= TAU_MAX; tau += 1) {
      let s = 0
      for (let i = 0; i < largeur; i += 1) {
        const v = (this.fenetre[i] ?? 0) - (this.fenetre[i + tau] ?? 0)
        s += v * v
      }
      somme += s
      d[tau] = somme > 0 ? (s * tau) / somme : 1
    }
    for (let tau = TAU_MIN; tau <= TAU_MAX; tau += 1) {
      if ((d[tau] ?? 1) < this.reglages.seuilVoisement) {
        while (tau + 1 <= TAU_MAX && (d[tau + 1] ?? 1) < (d[tau] ?? 1)) tau += 1
        return ANALYSE_HZ / tau
      }
    }
    return null
  }
}
