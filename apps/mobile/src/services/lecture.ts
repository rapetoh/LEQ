// Listening to a public take (C6, C7): a signed URL from the private bucket, then playback
// through the same audio library that records. Storage decides who may read (migration 0012).
import { BUCKET_AUDIO_PUBLIC } from '@leq/domaine'
import { AudioContext, type AudioBufferSourceNode } from 'react-native-audio-api'

import { supabase } from './supabase'

const DUREE_SIGNATURE_S = 60 * 60

export async function urlSignee(chemin: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(BUCKET_AUDIO_PUBLIC)
    .createSignedUrl(chemin, DUREE_SIGNATURE_S)
  if (error || !data?.signedUrl) {
    throw new Error(error?.message ?? 'URL indisponible')
  }
  return data.signedUrl
}

/**
 * One take at a time: starting a second one stops the first.
 *
 * Decoding takes a moment, and on a slow network a second tap used to arrive while the first was
 * still decoding. Both then started, only the last was remembered, and the other played on over
 * the next screen with nothing able to stop it. Each play now carries a number, and a play that
 * has been superseded by the time it is ready simply does not start.
 */
export class Lecteur {
  private contexte: AudioContext | null = null
  private source: AudioBufferSourceNode | null = null
  private surFin: (() => void) | null = null
  private generation = 0

  /**
   * Plays a take; answers false when it was stopped or superseded before it could start. The
   * address may still be on its way: the play takes its turn now, so leaving the screen while the
   * address is fetched (`arreter`) means it never starts.
   */
  async jouer(adresse: string | Promise<string>, surFin?: () => void): Promise<boolean> {
    this.arreter()
    const mienne = ++this.generation
    const url = await adresse
    if (mienne !== this.generation) return false
    const contexte = this.contexte ?? new AudioContext()
    this.contexte = contexte
    // Decoded by the context, so the buffer comes out at the context's own rate. The takes are
    // recorded at 16 kHz and the phone's context runs at 48 kHz; decoded on its own, a take kept
    // its 16 kHz and the context played it three times too fast and too high, which is the
    // cartoon voice Roch heard on his own passage (2026-09-17).
    const mémoire = await contexte.decodeAudioData(url)
    if (mienne !== this.generation) return false
    const source = contexte.createBufferSource()
    source.buffer = mémoire
    source.connect(contexte.destination)
    this.surFin = surFin ?? null
    source.onEnded = () => {
      // Only the play that is still current may clear the state and tell the screen it is over.
      if (mienne !== this.generation) return
      this.source = null
      this.surFin?.()
    }
    source.start(contexte.currentTime)
    this.source = source
    return true
  }

  arreter(): void {
    this.generation += 1
    try {
      this.source?.stop()
    } catch {
      // Already stopped: nothing to do.
    }
    this.source = null
    // The context goes with the sound. Kept alive, it stayed under the next screen's audio
    // session: the face-à-face switched the phone to play-and-record beneath a live playback
    // context and iOS refused, right after a person had listened to their own passage
    // (2026-09-17). The tab that owns this player never unmounts, so nobody else closes it.
    const contexte = this.contexte
    this.contexte = null
    void contexte?.close().catch(() => undefined)
  }

  estEnLecture(): boolean {
    return this.source !== null
  }
}

export const lecteur = new Lecteur()
