// The characters' voices in a scene: a written line (a question, an objection) is fetched once
// from the server's store of spoken lines; a reply in a conversation arrives with its audio. While
// a character speaks, its mouth moves on stage and the listening is deaf, so its words are never
// taken for the person's.
import type { RegistreTon } from '@leq/domaine'
import { AudioContext, type AudioBufferSourceNode } from 'react-native-audio-api'

import { voixDeLigne } from './donnees'

/** Lines fetched in advance, by « character|text ». */
const adresses = new Map<string, Promise<string>>()

/** Fetches a line ahead, said in a given tone when there is one (« Le ton juste »). */
export function prechargerLigne(
  personnage: string,
  texte: string,
  ton?: string,
  registre?: RegistreTon,
): void {
  const cle = `${personnage}|${ton ?? ''}|${registre ?? ''}|${texte}`
  if (!adresses.has(cle)) {
    const p = voixDeLigne(personnage, texte, ton, registre)
    p.catch(() => adresses.delete(cle))
    adresses.set(cle, p)
  }
}

function base64VersOctets(b64: string): ArrayBuffer {
  const binaire = atob(b64)
  const octets = new Uint8Array(binaire.length)
  for (let i = 0; i < binaire.length; i += 1) octets[i] = binaire.charCodeAt(i)
  return octets.buffer
}

export class VoixScene {
  private contexte: AudioContext | null = null
  private source: AudioBufferSourceNode | null = null
  private generation = 0
  /** Closed with its scene: nothing it was asked before plays any more, nothing new opens. */
  private fermee = false

  /**
   * Plays a written line of a character; answers its length in milliseconds once it started
   * (0 when it could not play: the scene goes on with the bubble alone).
   */
  async dire(
    personnage: string,
    texte: string,
    surFin?: () => void,
    ton?: string,
    registre?: RegistreTon,
  ): Promise<number> {
    const cle = `${personnage}|${ton ?? ''}|${registre ?? ''}|${texte}`
    prechargerLigne(personnage, texte, ton, registre)
    // The turn is taken now, not once the line arrives: a line still being fetched when the
    // scene stops or moves on must never be heard afterwards.
    this.arreter()
    const mienne = this.generation
    try {
      const url = await adresses.get(cle)!
      if (mienne !== this.generation || this.fermee) return 0
      return await this.jouer(url, surFin)
    } catch (erreur) {
      console.warn(
        'ville: voix',
        personnage,
        erreur instanceof Error ? erreur.message : String(erreur),
      )
      surFin?.()
      return 0
    }
  }

  /** Plays a reply that came with its audio (mp3 in base64). */
  async direAudio(audio: string | null, surFin?: () => void): Promise<number> {
    if (!audio || this.fermee) {
      surFin?.()
      return 0
    }
    try {
      return await this.jouer(base64VersOctets(audio), surFin)
    } catch {
      surFin?.()
      return 0
    }
  }

  private async jouer(source: string | ArrayBuffer, surFin?: () => void): Promise<number> {
    if (this.fermee) return 0
    this.arreter()
    const mienne = this.generation
    const contexte = this.contexte ?? new AudioContext()
    this.contexte = contexte
    const tampon = await contexte.decodeAudioData(source as never)
    if (mienne !== this.generation || this.fermee) return 0
    const noeud = contexte.createBufferSource()
    noeud.buffer = tampon
    noeud.connect(contexte.destination)
    noeud.onEnded = () => {
      if (mienne !== this.generation) return
      this.source = null
      surFin?.()
    }
    noeud.start(contexte.currentTime)
    this.source = noeud
    return Math.round(tampon.duration * 1000)
  }

  arreter(): void {
    this.generation += 1
    try {
      this.source?.stop()
    } catch {
      // Already stopped.
    }
    this.source = null
  }

  async fermer(): Promise<void> {
    this.fermee = true
    this.arreter()
    const c = this.contexte
    this.contexte = null
    await c?.close().catch(() => undefined)
  }
}
