/**
 * `analyses.transcription`: the timed transcript kept from the voice.
 */
import { z } from 'zod'

export const MotTranscritSchema = z
  .object({
    mot: z.string().min(1),
    debut_s: z.number().min(0),
    fin_s: z.number().min(0),
    confiance: z.number().min(0).max(1),
  })
  .refine((mot) => mot.fin_s >= mot.debut_s, {
    path: ['fin_s'],
    message: 'fin_s doit être supérieur ou égal à debut_s',
  })
export type MotTranscrit = z.infer<typeof MotTranscritSchema>

export const TranscriptionSchema = z.object({
  texte: z.string(),
  mots: z.array(MotTranscritSchema),
})
export type Transcription = z.infer<typeof TranscriptionSchema>

/** `analyses.fournisseur_transcription`: 'stub' until the Phase 2 bench decides. */
export const FOURNISSEUR_TRANSCRIPTION_STUB = 'stub'
export const FournisseurTranscriptionSchema = z.string().min(1).max(64)
export type FournisseurTranscription = z.infer<typeof FournisseurTranscriptionSchema>

/** A transcript with no speech at all, what the stub returns and what a silent take yields. */
export const TRANSCRIPTION_VIDE: Transcription = { texte: '', mots: [] }

/**
 * One word of a take as a person reads it: its written form, with the punctuation and capitals
 * of the transcript's text, and when it was said, from the timed word list.
 *
 * The transcriber answers twice: a text with punctuation, and a list of words with their times
 * and none. A transcript someone reads needs the first; a quote that points at a moment, a filler
 * word marked where it was said and a pause placed between two words need the second. So the two
 * are walked together. A written word the list does not have keeps no time; a timed word the
 * text does not have is shown as the list spells it.
 */
export interface MotLu {
  texte: string
  /** Index in `transcription.mots`, null for a written word the timed list does not have. */
  index: number | null
  debut_s: number | null
  fin_s: number | null
}

/** How far ahead in the text a timed word is looked for before it counts as missing there. */
const FENETRE_ALIGNEMENT = 4

/** Lowercase, no accent, letters and digits only: the same word written twice meets itself. */
export function cleDeMot(mot: string): string {
  return mot
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
}

export function lireTranscription(transcription: Transcription): MotLu[] {
  const mots = transcription.mots
  const minute = (i: number, texte?: string): MotLu => {
    const mot = mots[i] as MotTranscrit
    return { texte: texte ?? mot.mot, index: i, debut_s: mot.debut_s, fin_s: mot.fin_s }
  }
  const ecrits = transcription.texte.split(/\s+/u).filter((ecrit) => ecrit !== '')
  if (ecrits.length === 0) return mots.map((_, i) => minute(i))

  const cles = ecrits.map(cleDeMot)
  const lus: MotLu[] = []
  let curseur = 0
  // Timed words not found in the text yet. The written words skipped before the next match are
  // their written form, so they take those words' times in order.
  let enAttente: number[] = []
  const rattacher = (jusqua: number) => {
    const entre = ecrits.slice(curseur, jusqua)
    if (entre.length === 0) {
      for (const i of enAttente) lus.push(minute(i))
    } else {
      let k = 0
      for (const ecrit of entre) {
        const i = cleDeMot(ecrit) !== '' ? enAttente[k] : undefined
        if (i === undefined) {
          lus.push({ texte: ecrit, index: null, debut_s: null, fin_s: null })
        } else {
          lus.push(minute(i, ecrit))
          k += 1
        }
      }
    }
    enAttente = []
  }

  for (let i = 0; i < mots.length; i += 1) {
    const cle = cleDeMot((mots[i] as MotTranscrit).mot)
    let trouve = -1
    if (cle !== '') {
      const fin = Math.min(ecrits.length, curseur + FENETRE_ALIGNEMENT + enAttente.length)
      for (let k = curseur; k < fin; k += 1) {
        if (cles[k] === cle) {
          trouve = k
          break
        }
      }
    }
    if (trouve === -1) {
      enAttente.push(i)
      continue
    }
    rattacher(trouve)
    lus.push(minute(i, ecrits[trouve]))
    curseur = trouve + 1
  }
  rattacher(ecrits.length)
  return lus
}

/** A word of the transcript as the feedback shows it, or a held pause between two words. */
export type ElementTranscription =
  | { genre: 'mot'; texte: string; debut_s: number | null; bequille: boolean }
  | { genre: 'silence'; duree_s: number }

/** What the analysis placed on the transcript: the filler words and the pauses, with their times. */
export interface ReperesTranscription {
  bequilles: readonly { mot: string; debut_s: number }[]
  silences: readonly { debut_s: number; duree_s: number }[]
}

/** The measures and the transcript come from the same word times, to the millisecond. */
const TOLERANCE_S = 0.002
const FIN_DE_PHRASE = /[.!?…]["»)]*$/u

/**
 * The transcript as the feedback screen shows it: paragraphs of words, the filler words the
 * analysis counted marked where they were said, and every pause of at least `silenceMinS`
 * placed between the two words it separates. A paragraph closes at the end of a sentence once
 * it holds `motsParParagraphe` words, and in any case at twice that.
 */
export function annoterTranscription(
  transcription: Transcription,
  reperes: ReperesTranscription,
  options: { silenceMinS?: number; motsParParagraphe?: number } = {},
): ElementTranscription[][] {
  const silenceMinS = options.silenceMinS ?? 1
  const motsParParagraphe = options.motsParParagraphe ?? 40
  const lus = lireTranscription(transcription)

  const bequille = lus.map(() => false)
  for (const occurrence of reperes.bequilles) {
    const debut = lus.findIndex(
      (lu, i) =>
        !bequille[i] &&
        lu.debut_s !== null &&
        Math.abs(lu.debut_s - occurrence.debut_s) <= TOLERANCE_S,
    )
    if (debut === -1) continue
    // « du coup » is two timed words; punctuation written between them is not a word.
    const longueur = occurrence.mot.split(/\s+/u).filter((m) => m !== '').length
    let marques = 0
    for (let i = debut; i < lus.length && marques < longueur; i += 1) {
      if ((lus[i] as MotLu).index === null) continue
      bequille[i] = true
      marques += 1
    }
  }

  const silences = reperes.silences
    .filter((silence) => silence.duree_s >= silenceMinS)
    .slice()
    .sort((a, b) => a.debut_s - b.debut_s)
  const paragraphes: ElementTranscription[][] = []
  let courant: ElementTranscription[] = []
  let nombre = 0
  let s = 0
  lus.forEach((lu, i) => {
    if (lu.debut_s !== null) {
      // A pause belongs before the first word said after it.
      while (s < silences.length) {
        const silence = silences[s] as { debut_s: number; duree_s: number }
        if (silence.debut_s + silence.duree_s > lu.debut_s + TOLERANCE_S) break
        courant.push({ genre: 'silence', duree_s: silence.duree_s })
        s += 1
      }
    }
    courant.push({
      genre: 'mot',
      texte: lu.texte,
      debut_s: lu.debut_s,
      bequille: bequille[i] ?? false,
    })
    nombre += 1
    if (
      (nombre >= motsParParagraphe && FIN_DE_PHRASE.test(lu.texte)) ||
      nombre >= motsParParagraphe * 2
    ) {
      paragraphes.push(courant)
      courant = []
      nombre = 0
    }
  })
  if (courant.length > 0) paragraphes.push(courant)
  return paragraphes
}
