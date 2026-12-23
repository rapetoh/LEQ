/**
 * The microphone of a voice game (ADR-007: react-native-audio-api owns it). Its frames feed the
 * live listening (ecoute.ts) and, when the phone can, the recognition of words
 * (modules/leq-ecoute). Nothing is written to a file and nothing leaves the phone: a game keeps
 * what it measured, never the voice.
 *
 * The session is playAndRecord in measurement mode: no automatic gain, so the meter shows how
 * loud the person really is, and the jingles before and after the segment can still play.
 */
import { AudioManager, AudioRecorder, type AudioEventSubscription } from 'react-native-audio-api'

import { LeqEcoute, type TexteReconnu } from '../../modules/leq-ecoute'
import { Ecoute } from './ecoute'
import { prendreJetonMicro, tenirMicro, type JetonMicro } from './gardeMicro'
import { lecteur } from './lecture'
import { prendreSessionAudio, rendreSessionAudio, type ReclamationAudio } from './sessionAudio'

export const FREQUENCE_JEU_HZ = 16000
/** 30 ms per frame: the engine reacts within a frame or two of the voice. */
const TRAME_JEU = 480

export class ErreurMicroJeu extends Error {
  override name = 'ErreurMicroJeu'
}

export interface OptionsMicroJeu {
  /** Starts the recognition of words; a game that judges only the voice leaves it off. */
  mots?: boolean
  /** Words the segment expects (a word to place, the text to read): the recogniser leans on them. */
  motsCles?: string[]
  surTexte?: (texte: TexteReconnu) => void
  /** A call or an alarm took the microphone: the segment cannot go on. */
  surInterruption?: () => void
  /** The recogniser failed after it started: no more words will come. */
  surErreurMots?: (message: string) => void
}

export class MicroJeu {
  readonly ecoute = new Ecoute(FREQUENCE_JEU_HZ)
  /** True once the recogniser runs: the segment can count words. */
  motsDisponibles = false
  private recorder: AudioRecorder | null = null
  private reclamation: ReclamationAudio | null = null
  private abonnements: { remove(): void }[] = []
  private interruption: AudioEventSubscription | undefined
  private abandonne = false
  /** Frames are ignored until this time (ms): the phone's own vibration is not a voice. */
  private sourdJusqua = 0
  /** Releases the guard (services/gardeMicro.ts) once the microphone stops. */
  private lacher: (() => void) | null = null
  /** The native recorder opening: a stop waits for it rather than pulling the audio from under it. */
  private ouverture: Promise<unknown> | null = null

  async demarrer(options: OptionsMicroJeu = {}): Promise<void> {
    let jeton: JetonMicro
    try {
      jeton = prendreJetonMicro()
    } catch (erreur) {
      throw new ErreurMicroJeu(messageDe(erreur))
    }
    lecteur.arreter()
    this.abandonne = false
    try {
      this.reclamation = await prendreSessionAudio({
        iosCategory: 'playAndRecord',
        iosMode: 'measurement',
        iosOptions: ['defaultToSpeaker', 'allowBluetoothHFP'],
      })
    } catch (erreur) {
      throw new ErreurMicroJeu(`session audio : ${messageDe(erreur)}`)
    }

    if (LeqEcoute && options.mots) {
      try {
        if (await LeqEcoute.disponible()) {
          if (options.surTexte) {
            this.abonnements.push(LeqEcoute.addListener('onTexte', options.surTexte))
          }
          this.abonnements.push(
            LeqEcoute.addListener('onErreur', (e) => {
              console.warn('jeu: reconnaissance', e.message)
              options.surErreurMots?.(e.message)
            }),
          )
          await LeqEcoute.demarrer(FREQUENCE_JEU_HZ, options.motsCles ?? [])
          this.motsDisponibles = true
        }
      } catch (erreur) {
        // A game without words still plays on the voice alone.
        console.warn('jeu: reconnaissance indisponible', messageDe(erreur))
        this.motsDisponibles = false
      }
    }

    const recorder = new AudioRecorder()
    recorder.onAudioReady(
      { sampleRate: FREQUENCE_JEU_HZ, bufferLength: TRAME_JEU, channelCount: 1 },
      (evenement) => {
        const echantillons = evenement.buffer.getChannelData(0)
        const sourd = Date.now() < this.sourdJusqua
        this.ecoute.pousser(echantillons, sourd)
        // While the phone itself speaks (a character's line, a vibration), the recogniser hears
        // silence: otherwise the character's words would be taken for the person's.
        if (this.motsDisponibles)
          LeqEcoute?.envoyer(sourd ? new Float32Array(echantillons.length) : echantillons)
      },
    )
    recorder.onError((erreur) => console.warn('jeu: erreur micro', erreur.message))
    const ouverture = recorder.start()
    this.ouverture = ouverture.catch(() => undefined)
    let demarrage: Awaited<typeof ouverture>
    try {
      demarrage = await ouverture
    } finally {
      this.ouverture = null
    }
    this.recorder = recorder
    if (demarrage.status === 'error') {
      await this.liberer()
      throw new ErreurMicroJeu(demarrage.message)
    }
    if (this.abandonne) {
      await this.liberer()
      return
    }
    // The screen may have gone while the native layer was starting: the guard refuses, and the
    // microphone closes before it heard anything.
    try {
      this.lacher = tenirMicro(jeton, {
        couper: () => {
          void this.arreter()
          options.surInterruption?.()
        },
      })
    } catch (erreur) {
      await this.liberer()
      throw new ErreurMicroJeu(messageDe(erreur))
    }
    AudioManager.observeAudioInterruptions(true)
    this.interruption = AudioManager.addSystemEventListener('interruption', (e) => {
      if (e.type === 'began') options.surInterruption?.()
    })
  }

  /** Makes the listening deaf for a moment, while the phone vibrates. */
  assourdir(ms: number): void {
    this.sourdJusqua = Math.max(this.sourdJusqua, Date.now() + ms)
  }

  /**
   * Stops listening. With `garderSession`, the session stays claimed so the end of the game can
   * still play its jingle; `rendreSession` gives it back afterwards.
   */
  async arreter(options: { garderSession?: boolean } = {}): Promise<void> {
    this.abandonne = true
    // A stop that lands while the recorder is opening (the recogniser failing at once, the person
    // leaving at that instant) waits for it: the audio session given back under a recorder still
    // opening made iOS abort the app (AURemoteIO, 2026-12-23). Once open, demarrer sees the stop.
    if (this.ouverture) await this.ouverture
    await this.liberer(options)
  }

  /** Each piece is taken before the first await, so two stops never close the same thing twice. */
  private async liberer({
    garderSession = false,
  }: { garderSession?: boolean } = {}): Promise<void> {
    this.abandonne = true
    this.lacher?.()
    this.lacher = null
    this.interruption?.remove()
    this.interruption = undefined
    const recorder = this.recorder
    this.recorder = null
    const mots = this.motsDisponibles
    this.motsDisponibles = false
    const abonnements = this.abonnements
    this.abonnements = []
    try {
      recorder?.clearOnAudioReady()
      recorder?.clearOnError()
      await recorder?.stop()
    } catch (erreur) {
      console.warn('jeu: arrêt du micro', messageDe(erreur))
    }
    if (mots) {
      try {
        await LeqEcoute?.arreter()
      } catch (erreur) {
        console.warn('jeu: arrêt de la reconnaissance', messageDe(erreur))
      }
    }
    for (const a of abonnements) a.remove()
    if (!garderSession) await this.rendreSession()
  }

  async rendreSession(): Promise<void> {
    const reclamation = this.reclamation
    this.reclamation = null
    try {
      await rendreSessionAudio(reclamation)
    } catch {
      // Best effort, as for the debate: nothing useful is left to do if it refuses.
    }
  }
}

function messageDe(erreur: unknown): string {
  return erreur instanceof Error ? erreur.message : String(erreur)
}
