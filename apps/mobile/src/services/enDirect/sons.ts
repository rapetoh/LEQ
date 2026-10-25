/**
 * The sounds of « En direct »: the countdown, the jingle that puts the show on air, the stars,
 * the end. Kenney's CC0 packs (assets/jeux/sons/LICENCE-kenney.txt). The studio is quiet on air:
 * nothing plays while the person speaks, and whatever plays around it makes the listening deaf
 * for its length, so the game never hears itself (docs/JEUX.md).
 *
 * The context is opened after the microphone has claimed the session (the debate's lesson: a
 * context opened before the session changes category loses its output) and closed with it.
 */
import { AudioContext, type AudioBuffer } from 'react-native-audio-api'

const FICHIERS = {
  tic: require('../../../assets/jeux/sons/tic.wav'),
  top: require('../../../assets/jeux/sons/top.wav'),
  antenne: require('../../../assets/jeux/sons/antenne.wav'),
  etoile: require('../../../assets/jeux/sons/etoile.wav'),
  gagne: require('../../../assets/jeux/sons/gagne.wav'),
  perdu: require('../../../assets/jeux/sons/perdu.wav'),
} as const

export type NomSon = keyof typeof FICHIERS

export class Sons {
  private contexte: AudioContext | null = null
  private readonly tampons = new Map<NomSon, AudioBuffer>()

  async charger(): Promise<void> {
    if (this.contexte) return
    const contexte = new AudioContext()
    this.contexte = contexte
    await Promise.all(
      (Object.keys(FICHIERS) as NomSon[]).map(async (nom) => {
        try {
          this.tampons.set(nom, await contexte.decodeAudioData(FICHIERS[nom] as number))
        } catch (erreur) {
          // A missing sound never stops the game.
          console.warn('jeu: son non chargé', nom, erreur)
        }
      }),
    )
  }

  /** Plays it now; answers its length in milliseconds (0 when it could not play). */
  jouer(nom: NomSon, volume = 1): number {
    const contexte = this.contexte
    const tampon = this.tampons.get(nom)
    if (!contexte || !tampon) return 0
    try {
      const source = contexte.createBufferSource()
      source.buffer = tampon
      const gain = contexte.createGain()
      gain.gain.value = volume
      source.connect(gain)
      gain.connect(contexte.destination)
      source.start(contexte.currentTime)
      return Math.round(tampon.duration * 1000)
    } catch {
      return 0
    }
  }

  async fermer(): Promise<void> {
    const contexte = this.contexte
    this.contexte = null
    this.tampons.clear()
    try {
      await contexte?.close()
    } catch {
      // Already closed.
    }
  }
}
