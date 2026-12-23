/**
 * What the live face-à-face needs that a native module cannot be asked to test (ADR-015): when a
 * voice rises over Rétor's, how loud Rétor is at this instant, and how many of his words have
 * been said. Pure on purpose: they run on every frame of the microphone and of his voice.
 */

/** A frame of microphone audio is 100 ms (`TRAME_DEBAT` at 16 kHz). */
export const DUREE_TRAME_MS = 100

/**
 * The quietest a voice cutting in can be, in dBFS. With Apple's echo cancellation on, what is
 * left of Rétor in the microphone sits far under it, and a person speaking to the phone far
 * above.
 */
const SEUIL_ABSOLU_DB = -42
/** How far over what the microphone hears of Rétor a voice has to rise to count as cutting in. */
const MARGE_DB = 14
/** How long it has to stay there: a cough, a door, a chair is shorter than this. */
const TRAMES_POUR_COUPER = 3
/** The first instants of each answer are never a cut: the echo measure is still settling. */
const GRACE_MS = 500

/**
 * Hears the person cutting in while Rétor speaks.
 *
 * The microphone hears Rétor too, through the speaker: very little with echo cancellation on,
 * plenty without it (an older route, a Bluetooth speaker). So the threshold is not a fixed level
 * but a margin over what the microphone has been hearing of him, measured as he speaks. A voice
 * has to stand well above it for three frames in a row.
 */
export class DetecteurCoupure {
  private fond: number | null = null
  private suite = 0
  private depuisMs = 0

  /** A new answer starts: the measure of his echo starts again. */
  reinitialiser(): void {
    this.fond = null
    this.suite = 0
    this.depuisMs = 0
  }

  /** One frame of the microphone while he speaks. True when the person has cut in. */
  entendre(db: number): boolean {
    this.depuisMs += DUREE_TRAME_MS
    if (this.fond === null) this.fond = db
    const seuil = Math.max(SEUIL_ABSOLU_DB, this.fond + MARGE_DB)
    if (this.depuisMs > GRACE_MS && db >= seuil) {
      this.suite += 1
      if (this.suite >= TRAMES_POUR_COUPER) {
        this.suite = 0
        return true
      }
      return false
    }
    this.suite = 0
    // What is not a voice is his echo and the room: the measure follows it, faster downwards.
    const poids = db < this.fond ? 0.3 : 0.1
    this.fond = this.fond * (1 - poids) + db * poids
    return false
  }
}

/** The loudness of a voice, on the scale the screen draws: 0 for silence, 1 for a strong voice. */
export function niveauNormalise(db: number): number {
  const lineaire = (db + 55) / 40
  return Math.sqrt(Math.max(0, Math.min(1, lineaire)))
}

/** How finely Rétor's loudness is followed, in milliseconds. */
export const PAS_ENVELOPPE_MS = 50

/**
 * Rétor's loudness over time, so the screen can move with the syllable he is saying now and not
 * with the chunk that arrived last. Each chunk adds its levels at the instant it will be heard.
 */
export class EnveloppeVoix {
  private points: { t: number; db: number }[] = []

  ajouter(debutMs: number, niveaux: readonly number[]): void {
    niveaux.forEach((db, i) => this.points.push({ t: debutMs + i * PAS_ENVELOPPE_MS, db }))
    // A few seconds behind is all the screen ever asks for.
    const limite = debutMs - 5_000
    if (this.points.length > 400) this.points = this.points.filter((p) => p.t >= limite)
  }

  /** His level at `instant`, or silence when nothing of his is playing then. */
  niveauA(instant: number): number {
    for (let i = this.points.length - 1; i >= 0; i -= 1) {
      const point = this.points[i]!
      if (point.t <= instant) return instant - point.t < PAS_ENVELOPPE_MS * 2 ? point.db : -100
    }
    return -100
  }

  /** The playback stopped for `ms` (a pause): everything still to be heard is heard later. */
  decaler(apresMs: number, ms: number): void {
    for (const point of this.points) if (point.t >= apresMs) point.t += ms
  }

  vider(): void {
    this.points = []
  }
}

/** The loudness of each `PAS_ENVELOPPE_MS` of a chunk of 24 kHz voice, in dBFS. */
export function enveloppe(echantillons: Float32Array, frequence: number): number[] {
  const pas = Math.max(1, Math.round((frequence * PAS_ENVELOPPE_MS) / 1000))
  const niveaux: number[] = []
  for (let debut = 0; debut < echantillons.length; debut += pas) {
    const fin = Math.min(echantillons.length, debut + pas)
    let somme = 0
    for (let i = debut; i < fin; i += 1) somme += echantillons[i]! * echantillons[i]!
    const rms = Math.sqrt(somme / Math.max(1, fin - debut))
    niveaux.push(rms <= 0 ? -100 : Math.max(-100, 20 * Math.log10(rms)))
  }
  return niveaux
}

/**
 * The words of Rétor's answer the person has heard so far. His text runs ahead of his voice, and
 * his voice ahead of the speaker: the share of his voice already played picks the share of his
 * words to show, so the line is read as it is said.
 */
export function motsDits(texte: string, joueMs: number, produitMs: number): string {
  const mots = texte
    .trim()
    .split(/\s+/)
    .filter((mot) => mot !== '')
  if (mots.length === 0 || produitMs <= 0 || joueMs <= 0) return ''
  const part = Math.min(1, joueMs / produitMs)
  return mots.slice(0, Math.ceil(mots.length * part)).join(' ')
}

/**
 * What stays of his answer when the person cuts him off: the words heard, then « … ». The same
 * rule as the server's (`motsEntendus`), so the line on screen is the line the debate keeps.
 */
export function texteCoupe(texte: string, joueMs: number, produitMs: number): string {
  const mots = texte
    .trim()
    .split(/\s+/)
    .filter((mot) => mot !== '')
  if (mots.length === 0 || joueMs <= 0 || produitMs <= 0) return ''
  if (joueMs >= produitMs) return texte.trim()
  const nombre = Math.floor((mots.length * joueMs) / produitMs)
  if (nombre <= 0) return ''
  const garde = mots
    .slice(0, nombre)
    .join(' ')
    .replace(/[\s,;:.!?  ]+$/u, '')
  return `${garde}…`
}

/** About how long his voice takes to say a written answer, at the pace of a debate. */
const MS_PAR_MOT = 360

/**
 * On the written path his whole answer arrives before his voice does, so the share of voice
 * received says nothing yet: the words are paced on how long the answer takes to say.
 */
export function dureeEstimeeMs(texte: string): number {
  return (
    texte
      .trim()
      .split(/\s+/)
      .filter((mot) => mot !== '').length * MS_PAR_MOT
  )
}
