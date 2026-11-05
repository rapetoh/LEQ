// The characters' written lines, spoken once and kept: a question, an objection, the first line of
// a conversation. Each line is synthesised the first time someone needs it and stored in the
// public bucket `ville-voix` under a name derived from the voice and the words, so the second
// person to play the scene pays nothing and waits for nothing.
import { createHash } from 'node:crypto'

import type { SupabaseClient } from '@supabase/supabase-js'

import { appeler, type ConfigOpenAI } from '../openai/client.js'

const BUCKET = 'ville-voix'

/** How every character is asked to speak; their personality comes from their preset. */
const CONSIGNE =
  "Voix française naturelle, à l'oral, débit de conversation, comme quelqu'un qui parle à une personne en face de lui. Pas de ton de présentateur, pas d'emphase finale."

/**
 * « Le ton juste » plays one sentence in several deliveries that must not sound alike: the
 * conversational default would flatten them (measured 2026-11-05: a « shouted, fast » and a
 * « low, slow » version came out within 1 dB and 5 Hz of each other). A tone gets a direction of
 * its own, which asks for the difference to be heard.
 */
const JEU =
  'You are a voice actor. Say the French line exactly as written, with the delivery described below. Commit to it fully and exaggerate rather than soften: loudness, pitch, speed and pauses must clearly match the description, so a listener can tell this reading apart from any other reading of the same words. Delivery: '

export async function synthetiser(
  config: ConfigOpenAI,
  preset: string,
  texte: string,
  /** How to say it (« Le ton juste »); the conversational default otherwise. */
  ton?: string,
): Promise<Uint8Array> {
  const reponse = await appeler(config, '/v1/audio/speech', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'gpt-4o-mini-tts',
      voice: preset,
      input: texte,
      response_format: 'mp3',
      instructions: ton ? `${JEU}${ton}` : CONSIGNE,
    }),
    delaiMs: 30_000,
  })
  return new Uint8Array(await reponse.arrayBuffer())
}

export function cheminVoix(preset: string, texte: string, ton?: string): string {
  // `jeu` names the direction above: the flat readings made before it are not reused.
  const cle = ton ? `jeu|${preset}|${ton}|${texte}` : `${preset}|${texte}`
  return `${createHash('sha256').update(cle).digest('hex').slice(0, 40)}.mp3`
}

/** The public address of a spoken line, synthesising and storing it the first time. */
export async function voixDe(
  config: ConfigOpenAI,
  supabase: SupabaseClient,
  preset: string,
  texte: string,
  ton?: string,
): Promise<string> {
  const chemin = cheminVoix(preset, texte, ton)
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(chemin)
  const deja = await fetch(data.publicUrl, { method: 'HEAD' }).catch(() => null)
  if (deja?.ok) return data.publicUrl
  const audio = await synthetiser(config, preset, texte, ton)
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(chemin, audio, { contentType: 'audio/mpeg', upsert: true })
  if (error) throw new Error(`ville-voix: ${error.message}`)
  return data.publicUrl
}
