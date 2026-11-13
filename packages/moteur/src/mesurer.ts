/**
 * Entry point of the engine: PCM, timed transcript and prosody tracks in, `MesuresV1` out.
 * Deterministic and synchronous; the result is validated against the domain schema so a
 * drift between this engine and the contract fails loudly here, not in the database.
 */
import {
  lireTranscription,
  MesuresV1Schema,
  type MesuresV1,
  type MotTranscrit,
  type Transcription,
} from './domaine.js'
import { mesurerDebit } from './mesures/debit.js'
import { mesurerHauteur } from './mesures/hauteur.js'
import { mesurerMotsBequilles } from './mesures/motsBequilles.js'
import { mesurerPhrases, transcriptionPonctuee } from './mesures/phrases.js'
import { mesurerRepetitions } from './mesures/repetitions.js'
import { dureeParole, mesurerSilences, tempsAvantDemarrage } from './mesures/silences.js'
import { mesurerSouffle } from './mesures/souffle.js'
import { mesurerVolume } from './mesures/volume.js'
import { arrondirNombre } from './stats.js'
import type { Pcm, PistesProsodie } from './types.js'

export interface EntreeMesure {
  pcm: Pcm
  transcription: Transcription
  prosodie: PistesProsodie
  /** Filler word list, from `configuration` in Phase 6, `LISTE_BEQUILLES_V1` until then. */
  listeBequilles: readonly string[]
}

export const VERSION_MESURES = 1

/**
 * The timed words carrying the punctuation of the transcript's text, for what needs sentences
 * (where a pause falls, how a sentence ends, how long sentences are). Whisper times its words
 * without punctuation while its text has it: without this, every pause over a second read as the
 * end of a sentence, and a pause in the middle of one was never counted as a hesitation
 * (found on 2026-11-12). Fillers, rate and repetitions keep reading the words as timed.
 */
export function motsPonctues(transcription: Transcription): MotTranscrit[] {
  if (transcriptionPonctuee(transcription.mots)) return [...transcription.mots]
  const ecrits = new Map<number, string>()
  for (const lu of lireTranscription(transcription))
    if (lu.index !== null && !ecrits.has(lu.index)) ecrits.set(lu.index, lu.texte)
  return transcription.mots.map((m, i) => ({ ...m, mot: ecrits.get(i) ?? m.mot }))
}

export function mesurer(entree: EntreeMesure): MesuresV1 {
  const { pcm, transcription, prosodie, listeBequilles } = entree
  const parDebut = (a: MotTranscrit, b: MotTranscrit) => a.debut_s - b.debut_s
  const mots = [...transcription.mots].sort(parDebut)
  const enPhrases = motsPonctues(transcription).sort(parDebut)
  const duree_totale_s = arrondirNombre(pcm.echantillons.length / pcm.frequence_hz, 3)

  const silences = mesurerSilences(enPhrases)
  const duree_parole_s = dureeParole(mots, silences)
  const premier = mots[0]
  const dernier = mots[mots.length - 1]
  const etendue =
    premier !== undefined && dernier !== undefined
      ? { debut_s: premier.debut_s, fin_s: dernier.fin_s }
      : undefined

  // Counts divided by the speaking time, so the grid can judge a long take and a short one on
  // the same scale. Null when nothing was said: a rate over no speech means nothing.
  const parMinute = (compte: number): number | null =>
    duree_parole_s > 0 ? arrondirNombre((compte * 60) / duree_parole_s, 2) : null
  const repetitions = mesurerRepetitions(mots)

  const mesures = {
    version: VERSION_MESURES,
    duree_totale_s,
    duree_parole_s,
    temps_avant_demarrage_s: tempsAvantDemarrage(mots),
    debit: mesurerDebit(mots, duree_totale_s),
    mots_bequilles: mesurerMotsBequilles(mots, listeBequilles, duree_parole_s),
    silences: {
      ...silences,
      tenus_par_minute: parMinute(silences.tenus),
      hesitations_par_minute: parMinute(silences.hesitations),
    },
    souffle: mesurerSouffle(mots),
    volume: mesurerVolume(pcm, enPhrases),
    hauteur: mesurerHauteur(prosodie, etendue),
    repetitions: { ...repetitions, par_minute: parMinute(repetitions.total) },
    phrases: mesurerPhrases(enPhrases),
  }

  return MesuresV1Schema.parse(mesures)
}
