// The characters' written lines, spoken once and kept: a question, an objection, the first line of
// a conversation. Each line is synthesised the first time someone needs it and stored in the
// public bucket `ville-voix` under a name derived from the voice and the words, so the second
// person to play the scene pays nothing and waits for nothing.
//
// Since 2026-12-26 the voices are ElevenLabs' (ADR-014) whenever its key is set: OpenAI stops the
// voice model below on 6 January 2027, and its English presets were the robotic sound Roch heard.
// The OpenAI path stays for a machine without that key, until then.
import { createHash } from 'node:crypto'

import type { RegistreTon } from '@leq/domaine'
import type { SupabaseClient } from '@supabase/supabase-js'

import { balisesDuTon, prise } from '../elevenlabs/jeu.js'
import {
  MODELE_VOIX,
  MODELE_VOIX_DIRECT,
  parlerEnEntier,
  voixFrancaise,
  type ConfigElevenLabs,
} from '../elevenlabs/voix.js'
import { appeler, type ConfigOpenAI } from '../openai/client.js'
import {
  direAuRegistre,
  type MesureTon,
  type MesureurTon,
  type Relance,
  type Remodeleur,
} from './registres.js'

export interface ConfigVoix {
  openai: ConfigOpenAI
  /** With it every line is ElevenLabs'; the direction of a tone is still read by OpenAI. */
  elevenlabs?: ConfigElevenLabs | null | undefined
}

const BUCKET = 'ville-voix'

/** How every character is asked to speak; their personality comes from their preset. */
const CONSIGNE =
  "Voix française naturelle, à l'oral, débit de conversation, comme quelqu'un qui parle à une personne en face de lui. Pas de ton de présentateur, pas d'emphase finale."

/**
 * « Le ton juste » plays one sentence in several deliveries that must not sound alike. Measured on
 * 2026-11-05 with the same French line: the current `gpt-4o-mini-tts` barely follows a direction
 * (« shout, very fast » came out at 5.7 s and 110 Hz against 6.3 s and 115 Hz unprompted), its
 * 2025-03-20 snapshot does (2.8 s and 213 Hz). A tone gets that snapshot and an actor's direction.
 */
const MODELE_JEU = 'gpt-4o-mini-tts-2025-03-20'

const JEU =
  'You are a voice actor. Say the French line exactly as written, with the delivery described below. Commit to it fully and exaggerate rather than soften: loudness, pitch, speed and pauses must clearly match the description, so a listener can tell this reading apart from any other reading of the same words. Delivery: '

/**
 * The register a version is measured against, said to the voice after the direction: without
 * it, the « monotone » versions came out as melodic as the lively ones (2026-11-24, registres.ts).
 * A register is a shape of the voice, never a feeling: the feeling is in the direction, so a soft
 * question that rises is `vif` and a dry, rushed line is `plat`.
 */
const REGISTRES: Record<RegistreTon, string> = {
  plat: 'Monotone. Say every syllable on the same single note, from the first word to the last: no rise, no fall, no stress on any word, like an automatic announcement read by a machine. Keep the pace steady.',
  pose: 'Calm and slow. Clearly slower than a conversation, with a real pause at every comma and every full stop; a gentle, moderate melody, never excited.',
  vif: 'Wide melody. Make the pitch move a lot within the sentence: high rises and low falls, strong stress on the key words, nothing level.',
}

/** Added to a new take when the last one missed its register, in the direction it missed. */
const RELANCES: Record<Relance, string> = {
  plus_plat:
    'Even flatter than a normal monotone: one single note for the whole line, the same height on every syllable, no stress at all.',
  plus_vif:
    'Much more pitch movement than usual: very high peaks and very low drops, strong stress on the key words.',
  plus_lent: 'Slower still: take your time, and hold a long pause at every comma and full stop.',
  plus_calme: 'Calmer: a narrower, gentler melody, without any peak.',
  plus_chaud: 'A little more warmth and melody in the voice, still calm and slow.',
}

/** How a « Le ton juste » line is asked for: its register, and a push after a missed take. */
export interface Jeu {
  registre?: RegistreTon | undefined
  relance?: Relance | null
}

export async function synthetiser(
  config: ConfigVoix,
  preset: string,
  texte: string,
  /** How to say it (« Le ton juste »); the conversational default otherwise. */
  ton?: string,
  jeu: Jeu = {},
  /** Said now, in a conversation or in the admin: the quick model, a lighter file. */
  direct = false,
): Promise<Uint8Array> {
  if (config.elevenlabs) {
    const voix = voixFrancaise(preset)
    if (ton) {
      const p = prise(texte, await balisesDuTon(config.openai, ton), jeu.registre, jeu.relance)
      return parlerEnEntier(config.elevenlabs, {
        voix,
        texte: p.texte,
        modele: MODELE_VOIX,
        format: 'mp3_44100_128',
        stabilite: p.stabilite,
      })
    }
    return parlerEnEntier(config.elevenlabs, {
      voix,
      texte,
      modele: direct ? MODELE_VOIX_DIRECT : MODELE_VOIX,
      format: direct ? 'mp3_44100_64' : 'mp3_44100_128',
    })
  }
  const instructions = ton
    ? [
        `${JEU}${ton}`,
        jeu.registre ? `Register: ${REGISTRES[jeu.registre]}` : null,
        jeu.relance ? RELANCES[jeu.relance] : null,
      ]
        .filter(Boolean)
        .join('\n')
    : CONSIGNE
  const reponse = await appeler(config.openai, '/v1/audio/speech', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: ton ? MODELE_JEU : 'gpt-4o-mini-tts',
      voice: preset,
      input: texte,
      response_format: 'mp3',
      instructions,
    }),
    delaiMs: 30_000,
  })
  return new Uint8Array(await reponse.arrayBuffer())
}

export function cheminVoix(
  preset: string,
  texte: string,
  ton?: string,
  registre?: RegistreTon,
  elevenlabs = false,
): string {
  // `el4` names the provider, the model and the voice behind the name, so no file made by
  // another voice is replayed; `jeu3` named the OpenAI direction and its register check.
  const cle = elevenlabs
    ? ton
      ? `el4jeu|${voixFrancaise(preset)}|${registre ?? ''}|${ton}|${texte}`
      : `el4|${voixFrancaise(preset)}|${texte}`
    : ton
      ? `jeu3|${preset}|${registre ?? ''}|${ton}|${texte}`
      : `${preset}|${texte}`
  return `${createHash('sha256').update(cle).digest('hex').slice(0, 40)}.mp3`
}

export interface OptionsVoix {
  registre?: RegistreTon | undefined
  /** Measures a take; without it a line is said once, as it comes. */
  mesurer?: MesureurTon | undefined
  /** Reshapes a take that missed its register, before a new one is asked for. */
  remodeler?: Remodeleur | undefined
  /** Told how each new take of a tone measured, for the logs. */
  surPrise?: (p: {
    registre: RegistreTon
    mesure: MesureTon | null
    essais: number
    atteint: boolean
    remodelee?: boolean | undefined
  }) => void
}

/** The same line asked twice at once (the phone fetches ahead, then plays) is made once. */
const enCours = new Map<string, Promise<string>>()

/** The public address of a spoken line, synthesising and storing it the first time. */
export async function voixDe(
  config: ConfigVoix,
  supabase: SupabaseClient,
  preset: string,
  texte: string,
  ton?: string,
  options: OptionsVoix = {},
): Promise<string> {
  const registre = ton ? options.registre : undefined
  const chemin = cheminVoix(preset, texte, ton, registre, Boolean(config.elevenlabs))
  const deja = enCours.get(chemin)
  if (deja) return deja
  const promesse = (async () => {
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(chemin)
    const existe = await fetch(data.publicUrl, { method: 'HEAD' }).catch(() => null)
    if (existe?.ok) return data.publicUrl
    let audio: Uint8Array
    if (ton && registre && options.mesurer) {
      const mesurer = options.mesurer
      const faite = await direAuRegistre(
        registre,
        (relance) => synthetiser(config, preset, texte, ton, { registre, relance }),
        (a) => mesurer(a, texte),
        { remodeler: options.remodeler },
      )
      options.surPrise?.({ registre, ...faite })
      audio = faite.audio
    } else {
      audio = await synthetiser(config, preset, texte, ton, { registre })
    }
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(chemin, audio, { contentType: 'audio/mpeg', upsert: true })
    if (error) throw new Error(`ville-voix: ${error.message}`)
    return data.publicUrl
  })()
  enCours.set(chemin, promesse)
  try {
    return await promesse
  } finally {
    enCours.delete(chemin)
  }
}
