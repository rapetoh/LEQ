// « Le ton juste » plays one sentence in several deliveries, and a person can only pick the right
// one if they hear the versions apart. The voice model is asked for a delivery in words and
// follows words only so far: on 2026-11-13 Rebecca lost both rounds she played because « les voix
// se ressemblaient beaucoup ». So each version carries a register (`vif`, `pose`, `plat`), every
// take is measured with the pitch tracker that measures a person's takes (Praat, through
// prosodie/extraire.py), and a take that misses its register is said again, three takes at most,
// the closest one kept. The targets were calibrated on real takes (docs/VILLE.md, « Le ton juste »).
import type { RegistreTon } from '@leq/domaine'

import type { Decodeur } from '../audio/decoder.js'
import { mesurerHauteur, type ExtracteurProsodie, type PisteProsodie } from '../contrat.js'

export interface MesureTon {
  /** The whole file. */
  duree_s: number
  /** From the first to the last sound of the voice, pauses included. */
  parole_s: number
  /** P5 to P95 of the pitch, in semitones: how much the voice moves. */
  plage_demi_tons: number | null
  f0_median_hz: number | null
  /** Syllables of the line per second of speech. */
  debit: number
}

/**
 * What each register must measure. `plat` barely moves; `vif` moves a lot; `pose` has a melody in
 * between and comes slower than a normal conversation, its pauses included.
 *
 * Calibrated on 2026-11-24 on 36 takes of twelve rounds made the old way and 32 trial takes: the
 * old takes all moved between 7.8 and 19.5 semitones, the « monotone » ones included, which is
 * why the versions sounded alike. Asked for a register, the model reaches 4.3 to 7.6 for `plat`,
 * 7 to 13 for `pose` (2.3 to 3.1 syllables a second) and 12 to 21 for `vif`. The grid already
 * calls a voice under 6 semitones monotone (apps/serveur/src/grille/proposer.ts); `vif` starts 5
 * semitones above it, and `pose` is told apart from both by its pace as much as by its melody.
 */
export const CIBLES_REGISTRE: Record<
  RegistreTon,
  { plageMin: number; plageMax: number; debitMax: number }
> = {
  plat: { plageMin: 0, plageMax: 6, debitMax: Infinity },
  pose: { plageMin: 6, plageMax: 11, debitMax: 3.4 },
  vif: { plageMin: 11, plageMax: Infinity, debitMax: Infinity },
}

/** Below the loudest frame by more than this, a frame is silence. */
const SEUIL_SILENCE_DB = 30

/**
 * Syllables a French line takes to say, near enough to compare speeds: vowel groups less a final
 * mute e, a number said as about one and a half syllables a digit, « € » and « % » as two.
 */
export function syllabes(texte: string): number {
  let n = 0
  for (const mot of texte.toLowerCase().match(/[\p{L}\d]+|[€%]/gu) ?? []) {
    if (mot === '€' || mot === '%') {
      n += 2
      continue
    }
    if (/^\d+$/.test(mot)) {
      n += Math.max(1, Math.round(mot.length * 1.5))
      continue
    }
    const groupes = mot.match(/[aeiouyàâäéèêëîïôöùûüÿœæ]+/gu)?.length ?? 0
    const muet = groupes > 1 && /[^aeiouyé](?:e|es|ent)$/u.test(mot) ? 1 : 0
    n += Math.max(1, groupes - muet)
  }
  return n
}

/** The measures of a take, from its pitch and intensity tracks. */
export function mesurerTon(piste: PisteProsodie, texte: string): MesureTon {
  const { pas_s, intensite_db } = piste
  let max = -Infinity
  for (const v of intensite_db) if (v !== null && v > max) max = v
  let premiere = -1
  let derniere = -1
  intensite_db.forEach((v, i) => {
    if (v !== null && v >= max - SEUIL_SILENCE_DB) {
      if (premiere < 0) premiere = i
      derniere = i
    }
  })
  const parole = premiere < 0 ? 0 : (derniere - premiere + 1) * pas_s
  const etendue =
    premiere < 0 ? undefined : { debut_s: premiere * pas_s, fin_s: (derniere + 1) * pas_s }
  const hauteur = mesurerHauteur(piste, etendue)
  const arrondi = (x: number, n = 2) => Math.round(x * 10 ** n) / 10 ** n
  return {
    duree_s: arrondi(intensite_db.length * pas_s),
    parole_s: arrondi(parole),
    plage_demi_tons: hauteur.plage_demi_tons,
    f0_median_hz: hauteur.f0_median_hz,
    debit: parole > 0 ? arrondi(syllabes(texte) / parole) : 0,
  }
}

/** How far a take is from its register: 0 when it is there. Semitones, a syllable a second as 2. */
export function ecartAuRegistre(registre: RegistreTon, m: MesureTon): number {
  const c = CIBLES_REGISTRE[registre]
  // No pitch at all (a whisper): only a flat register is met by it.
  const plage = m.plage_demi_tons ?? 0
  return (
    Math.max(0, c.plageMin - plage) +
    Math.max(0, plage - c.plageMax) +
    2 * Math.max(0, m.debit - c.debitMax)
  )
}

/** What to tell the voice after a take that missed its register, from how it missed. */
export type Relance = 'plus_plat' | 'plus_vif' | 'plus_lent' | 'plus_calme' | 'plus_chaud'

export function relanceApres(registre: RegistreTon, m: MesureTon): Relance | null {
  const c = CIBLES_REGISTRE[registre]
  const plage = m.plage_demi_tons ?? 0
  if (plage > c.plageMax) return registre === 'plat' ? 'plus_plat' : 'plus_calme'
  if (plage < c.plageMin) return registre === 'vif' ? 'plus_vif' : 'plus_chaud'
  if (m.debit > c.debitMax) return 'plus_lent'
  return null
}

export interface PriseAuRegistre {
  audio: Uint8Array
  /** Null when the take could not be measured (no Python on this machine): it is used as said. */
  mesure: MesureTon | null
  essais: number
  atteint: boolean
  /** The kept take was reshaped (melody narrowed or widened, pace slowed), not said again. */
  remodelee?: boolean
}

/** How to reshape a take: its melody's distance to the median and its duration, as factors. */
export interface Facteurs {
  melodie: number
  tempo: number
}

/** Reshapes a spoken line: the melody and the pace change, the voice does not. */
export type Remodeleur = (audio: Uint8Array, facteurs: Facteurs) => Promise<Uint8Array>

/**
 * What brings a take that missed its register inside it, aiming a little within the bounds so
 * the measure after the reshaping lands there: a flat take kept at 4.5 semitones, a calm one at 9
 * and 3.1 syllables a second, a lively one at 13. Null when there is nothing to change, or no
 * pitch to work on (a whisper). Widening stops at 1.6 and slowing at 0.7: past them the voice
 * stops sounding like the same person.
 */
export function facteursVers(registre: RegistreTon, m: MesureTon): Facteurs | null {
  const c = CIBLES_REGISTRE[registre]
  const plage = m.plage_demi_tons
  if (plage === null || plage <= 0) return null
  const viser: Record<RegistreTon, number> = { plat: 4.5, pose: 9, vif: 13 }
  const melodie =
    plage > c.plageMax || plage < c.plageMin ? Math.min(1.6, viser[registre] / plage) : 1
  const tempo = m.debit > c.debitMax ? Math.max(0.7, 3.1 / m.debit) : 1
  return melodie === 1 && tempo === 1 ? null : { melodie, tempo }
}

/**
 * Says a line until a take reaches its register: three takes at most, and no new take once
 * `budgetMs` is spent (the phone waits thirty seconds for a line); the closest take is kept.
 */
export async function direAuRegistre(
  registre: RegistreTon,
  dire: (relance: Relance | null) => Promise<Uint8Array>,
  mesurer: (audio: Uint8Array) => Promise<MesureTon>,
  {
    essais = 3,
    budgetMs = 16_000,
    maintenant = () => Date.now(),
    remodeler,
  }: {
    essais?: number
    budgetMs?: number
    maintenant?: () => number
    /** Tried on a take that missed, before a new take is asked for. */
    remodeler?: Remodeleur | undefined
  } = {},
): Promise<PriseAuRegistre> {
  const debut = maintenant()
  let meilleure: {
    audio: Uint8Array
    mesure: MesureTon
    ecart: number
    remodelee: boolean
  } | null = null
  const garder = (audio: Uint8Array, mesure: MesureTon, remodelee: boolean) => {
    const ecart = ecartAuRegistre(registre, mesure)
    if (!meilleure || ecart < meilleure.ecart) meilleure = { audio, mesure, ecart, remodelee }
    return ecart
  }
  let relance: Relance | null = null
  let n = 0
  while (n < essais) {
    if (n > 0 && maintenant() - debut > budgetMs) break
    n += 1
    const audio = await dire(relance)
    let mesure: MesureTon
    try {
      mesure = await mesurer(audio)
    } catch {
      // The take cannot be checked here: it is said as it came rather than not at all.
      return { audio, mesure: null, essais: n, atteint: false }
    }
    if (garder(audio, mesure, false) === 0) break
    const facteurs = remodeler ? facteursVers(registre, mesure) : null
    if (remodeler && facteurs) {
      try {
        const remodele = await remodeler(audio, facteurs)
        if (garder(remodele, await mesurer(remodele), true) === 0) break
      } catch {
        // A reshaping that fails leaves the take as it was; a new one is asked for.
      }
    }
    relance = relanceApres(registre, mesure)
  }
  const m = meilleure!
  return {
    audio: m.audio,
    mesure: m.mesure,
    essais: n,
    atteint: m.ecart === 0,
    remodelee: m.remodelee,
  }
}

export type MesureurTon = (audio: Uint8Array, texte: string) => Promise<MesureTon>

/**
 * Measures a spoken line: ffmpeg decodes it, Praat tracks it. The phone asks for a round's
 * versions all at once, so no more than `simultanes` measures run together on the small machine
 * that serves the city (each one starts a Python process).
 */
export function mesureurTon(
  decoder: Decodeur,
  prosodie: ExtracteurProsodie,
  simultanes = 2,
): MesureurTon {
  let actifs = 0
  const file: Array<() => void> = []
  const prendre = () =>
    new Promise<void>((resolve) => {
      if (actifs < simultanes) {
        actifs += 1
        resolve()
      } else file.push(resolve)
    })
  const rendre = () => {
    const suivant = file.shift()
    if (suivant) suivant()
    else actifs -= 1
  }
  return async (audio, texte) => {
    await prendre()
    try {
      const decode = await decoder(audio)
      return mesurerTon(await prosodie.extraire(decode.pcm, decode.frequenceHz), texte)
    } finally {
      rendre()
    }
  }
}
