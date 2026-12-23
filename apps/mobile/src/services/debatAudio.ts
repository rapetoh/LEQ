/**
 * The audio of a face-à-face (ADR-007, path b; ADR-015). One library owns the session, as
 * everywhere else on the phone.
 *
 * Uplink: raw 16 kHz mono frames from the microphone, turned into Int16 little-endian and sent
 * as base64 on the socket. Downlink: PCM chunks from the server played through a buffer queue,
 * so Rétor starts speaking as soon as his first words exist.
 *
 * Turn taking is half duplex on the wire: while Rétor speaks, the microphone keeps running but
 * its frames are not sent. They are listened to on the phone, though: the debate's `voiceChat`
 * session runs Apple's echo cancellation (patches/react-native-audio-api), so a voice rising over
 * what is left of his stops him at once, the way a person stops when someone cuts in. The first
 * frames of that voice are kept and sent once the floor is back, so the first words are not lost.
 * A button does the same for whoever prefers it, or where the voice cannot stand out (a speaker
 * with no echo cancellation).
 */
import { lecteur } from './lecture'
import {
  AudioContext,
  AudioManager,
  AudioRecorder,
  type AudioBufferQueueSourceNode,
  type AudioEventSubscription,
} from 'react-native-audio-api'

import { DetecteurCoupure, EnveloppeVoix, enveloppe } from './debatDirect'
import {
  depuisBase64,
  depuisInt16,
  enBase64,
  niveauDbfs,
  FREQUENCE_DEBAT_HZ,
  FREQUENCE_VOIX_HZ,
  TRAME_DEBAT,
  versInt16,
} from './pcm'
import { prendreJetonMicro, tenirMicro, type JetonMicro } from './gardeMicro'
import {
  prendreSessionAudio,
  rendreSessionAudio,
  type OptionsSessionAudio,
  type ReclamationAudio,
} from './sessionAudio'

// playAndRecord in voiceChat: Apple's voice processing is welcome here, because a debate is
// scored on its transcript and never on the sound of the voice.
const OPTIONS_SESSION_DEBAT: OptionsSessionAudio = {
  iosCategory: 'playAndRecord',
  iosMode: 'voiceChat',
  iosOptions: ['defaultToSpeaker', 'allowBluetoothHFP'],
}

export * from './pcm'

/** The voice is queued in pieces of 100 ms, so a pause resumes where it was to within that. */
const MORCEAU_VOIX = FREQUENCE_VOIX_HZ / 10
/** Frames kept while Rétor speaks, to send the start of a voice that cuts him off: 400 ms. */
const TRAMES_PRELUDE = 4

export class ErreurDebatAudio extends Error {
  override name = 'ErreurDebatAudio'
}

export type EcouteurTrame = (donneesBase64: string) => void
/** How loud the microphone is, in dBFS, once per captured frame. */
export type EcouteurNiveau = (dbfs: number) => void
/** Why the microphone stopped feeding the debate, and whether it came back. */
export type EtatMicro = 'coupe' | 'revenu'
export type EcouteurInterruption = (etat: EtatMicro) => void

/**
 * The debate audio that holds the native engine. There is one engine for the whole app, and
 * « Reprendre le débat » replaces the screen with itself: the new screen started its microphone
 * while the old one was still closing its context on that engine, the engine stopped under the
 * new recorder, and the microphone gave back the room's noise for the rest of the debate
 * (simulator, 2026-12-23). A new debate audio waits until the previous one has closed.
 */
let enService: AudioDebat | null = null

/**
 * The microphone and the speaker of one debate. `demarrer` opens both, `muet` decides whether
 * frames leave the phone, `arreter` gives the session back.
 */
export class AudioDebat {
  /** The closing under way, so that every caller of `arreter` waits for the same one. */
  private fermeture: Promise<void> | null = null
  private recorder: AudioRecorder | null = null
  private contexte: AudioContext | null = null
  private fileVoix: AudioBufferQueueSourceNode | null = null
  private abonnementInterruption: AudioEventSubscription | undefined
  private envoiActif = false
  private ouvert = false
  /**
   * Set as soon as `arreter` is called, even while `demarrer` is still awaiting the native
   * layer. Leaving the screen during that window used to leave a running recorder on an object
   * nobody held any more: the microphone stayed claimed and iOS kept showing its indicator.
   */
  private abandonne = false
  private surInterruption: EcouteurInterruption | null = null
  private reclamation: ReclamationAudio | null = null
  /** When the audio queued so far will have finished playing, as a clock reading. */
  private finDeVoix = 0
  /** Releases the guard (services/gardeMicro.ts) once the debate stops. */
  private lacher: (() => void) | null = null
  /** Paused by the background: nothing restarts the microphone before the app comes back. */
  private suspendu = false
  private surTrame: EcouteurTrame | null = null
  /** The person muted the microphone, or paused the debate: nothing leaves, nothing is heard. */
  private muet = false
  /** Armed while Rétor speaks: called once when the person's voice cuts him off. */
  private veille: (() => void) | null = null
  private readonly detecteur = new DetecteurCoupure()
  /** The last frames heard while nothing was being sent. */
  private prelude: string[] = []
  /** After a cut, frames wait here until the floor is confirmed, then leave in order. */
  private retenues: string[] | null = null
  /** Milliseconds of the current answer received, and so queued to be played. */
  private dureeReplique = 0
  private readonly envelop = new EnveloppeVoix()
  /** When the playback was paused, or null while it plays. */
  private pauseDepuis: number | null = null

  async demarrer(
    surTrame: EcouteurTrame,
    surInterruption: EcouteurInterruption,
    surNiveau?: EcouteurNiveau,
  ): Promise<void> {
    if (this.ouvert) return
    let jeton: JetonMicro
    try {
      jeton = prendreJetonMicro()
    } catch (erreur) {
      throw new ErreurDebatAudio(messageDe(erreur))
    }
    const precedent = enService
    enService = this
    this.fermeture = null
    if (precedent && precedent !== this) await precedent.arreter()
    // Whatever the take player still holds goes first: one audio session, one owner at a time.
    lecteur.arreter()
    this.abandonne = false
    this.surInterruption = surInterruption
    this.surTrame = surTrame
    try {
      this.reclamation = await prendreSessionAudio(OPTIONS_SESSION_DEBAT)
    } catch (erreur) {
      throw new ErreurDebatAudio(`session audio : ${messageDe(erreur)}`)
    }

    const contexte = new AudioContext({ sampleRate: FREQUENCE_VOIX_HZ })
    const file = contexte.createBufferQueueSource({ pitchCorrection: false })
    file.connect(contexte.destination)
    // Both arguments, always. In react-native-audio-api 0.13.3 the queue source's `start` has a
    // default offset of -1 and then rejects any negative offset, so `start()` throws on every
    // phone (« offset must be a finite non-negative number: -1 », Roch's screen, 2026-09-17).
    // An offset of 0 on an empty queue is a plain start on the native side.
    file.start(0, 0)
    this.contexte = contexte
    this.fileVoix = file

    const recorder = new AudioRecorder()
    recorder.onAudioReady(
      { sampleRate: FREQUENCE_DEBAT_HZ, bufferLength: TRAME_DEBAT, channelCount: 1 },
      (evenement) => {
        if (this.muet) {
          surNiveau?.(-100)
          return
        }
        const echantillons = evenement.buffer.getChannelData(0)
        const db = niveauDbfs(echantillons)
        // The same frames drive the screen. A person speaking into a microphone has to see that
        // it hears them, or they are talking into an object.
        surNiveau?.(db)
        const trame = enBase64(versInt16(echantillons))
        if (this.envoiActif) {
          surTrame(trame)
          return
        }
        if (this.retenues) {
          this.retenues.push(trame)
          return
        }
        this.prelude.push(trame)
        if (this.prelude.length > TRAMES_PRELUDE) this.prelude.shift()
        const veille = this.veille
        if (veille && this.pauseDepuis === null && this.resteAJouerMs() > 0) {
          if (this.detecteur.entendre(db)) {
            this.veille = null
            veille()
          }
        }
      },
    )
    recorder.onError((erreur) => {
      console.warn('debat: erreur micro', erreur.message)
    })
    const demarrage = await recorder.start()
    this.recorder = recorder
    if (demarrage.status === 'error') {
      await this.arreter()
      throw new ErreurDebatAudio(demarrage.message)
    }
    // The screen may have gone while the native layer was starting. Hand everything back now,
    // rather than leaving a live microphone attached to nothing.
    if (this.abandonne) {
      await this.arreter()
      return
    }
    // Leaving the screen stops the debate's microphone; the background only pauses it, and it
    // listens again when the app comes back with the debate in front.
    try {
      this.lacher = tenirMicro(jeton, {
        couper: (raison) => {
          if (raison === 'pause') void this.suspendre()
          else void this.arreter()
        },
        reprendre: () => {
          this.suspendu = false
          void this.reprendreApresInterruption()
        },
      })
    } catch (erreur) {
      await this.arreter()
      throw new ErreurDebatAudio(messageDe(erreur))
    }

    AudioManager.observeAudioInterruptions(true)
    this.abonnementInterruption = AudioManager.addSystemEventListener(
      'interruption',
      (evenement) => {
        if (evenement.type === 'began') {
          this.envoiActif = false
          this.surInterruption?.('coupe')
          return
        }
        // Observing interruptions means the native layer stops resuming the engine for us, so
        // a call or an alarm would kill the microphone for the rest of the debate with nothing
        // on screen to say so. Restarting it here is the whole reason to handle 'ended'.
        void this.reprendreApresInterruption()
      },
    )
    this.ouvert = true
  }

  /** The app went to the background: the turn ends on what was heard, and the recorder stops. */
  private async suspendre(): Promise<void> {
    if (!this.ouvert || this.abandonne || !this.recorder) return
    this.suspendu = true
    this.envoiActif = false
    this.surInterruption?.('coupe')
    try {
      await this.recorder.stop()
    } catch (erreur) {
      console.warn('debat: pause du micro', messageDe(erreur))
    }
  }

  /** Brings the microphone back after a call, an alarm, or anything else that took the session. */
  private async reprendreApresInterruption(): Promise<void> {
    if (!this.ouvert || this.abandonne || this.suspendu || !this.recorder) return
    try {
      this.reclamation = await prendreSessionAudio(OPTIONS_SESSION_DEBAT)
      const reprise = await this.recorder.start()
      if (reprise.status === 'error') throw new ErreurDebatAudio(reprise.message)
      this.surInterruption?.('revenu')
    } catch (erreur) {
      console.warn('debat: micro non repris', messageDe(erreur))
      this.surInterruption?.('coupe')
    }
  }

  /**
   * The debate is over or cut: the microphone stops now, Rétor's last words still play. The
   * screen that says « terminé » or « interrompu » must not be listening.
   */
  async fermerMicro(): Promise<void> {
    this.envoiActif = false
    this.ouvert = false
    this.lacher?.()
    this.lacher = null
    const recorder = this.recorder
    this.recorder = null
    try {
      recorder?.clearOnAudioReady()
      recorder?.clearOnError()
      await recorder?.stop()
    } catch (erreur) {
      console.warn('debat: arrêt du micro', messageDe(erreur))
    }
  }

  /**
   * Frames leave the phone only while this is on: half duplex, one speaker at a time. Turned on
   * after a cut, the frames held since the cut leave first, in order.
   */
  ecouter(actif: boolean): void {
    if (actif && this.retenues) {
      const retenues = this.retenues
      this.retenues = null
      if (!this.muet) for (const trame of retenues) this.surTrame?.(trame)
    }
    this.envoiActif = actif
  }

  /**
   * The person cut Rétor off: from now on what they say is kept, until the floor is theirs
   * (`ecouter(true)`). With `prelude`, the instants that cut him off are kept too, since they
   * are the start of what they are saying.
   */
  retenir(prelude: boolean): void {
    this.retenues = prelude ? [...this.prelude] : []
    this.prelude = []
  }

  /** Muted, or paused: nothing leaves and nothing cuts Rétor off. The floor does not move. */
  couperMicro(coupe: boolean): void {
    this.muet = coupe
    if (coupe) this.prelude = []
  }

  /** Arms, or disarms, the voice that cuts Rétor off while he speaks. */
  veiller(surCoupure: (() => void) | null): void {
    this.veille = surCoupure
    if (surCoupure) this.detecteur.reinitialiser()
  }

  /** A new answer of Rétor's begins: what was heard of the last one no longer counts. */
  nouvelleReplique(): void {
    this.dureeReplique = 0
    this.detecteur.reinitialiser()
  }

  /** The clock the voice is scheduled on: stopped while the playback is paused. */
  private instant(): number {
    return this.pauseDepuis ?? Date.now()
  }

  /** Queues one chunk of Rétor's voice. Playing starts as soon as the first one lands. */
  jouer(donneesBase64: string): void {
    const contexte = this.contexte
    const file = this.fileVoix
    if (!contexte || !file || donneesBase64 === '') return
    const echantillons = depuisInt16(depuisBase64(donneesBase64))
    if (echantillons.length === 0) return
    for (let debut = 0; debut < echantillons.length; debut += MORCEAU_VOIX) {
      const morceau = echantillons.slice(debut, debut + MORCEAU_VOIX)
      const tampon = contexte.createBuffer(1, morceau.length, FREQUENCE_VOIX_HZ)
      tampon.copyToChannel(morceau, 0)
      file.enqueueBuffer(tampon)
      // When this piece will have been heard. The server sends a whole answer in a second or
      // two; saying it out loud takes ten. Anything that treats « sent » as « said » cuts Rétor
      // off after two words, which is what happened on Roch's phone on 2026-09-19.
      const duree = (morceau.length / FREQUENCE_VOIX_HZ) * 1000
      const commence = Math.max(this.finDeVoix, this.instant())
      this.envelop.ajouter(commence, enveloppe(morceau, FREQUENCE_VOIX_HZ))
      this.finDeVoix = commence + duree
      this.dureeReplique += duree
    }
  }

  /** How much of Rétor's voice is still to be heard, in milliseconds. */
  resteAJouerMs(): number {
    return Math.max(0, this.finDeVoix - this.instant())
  }

  /** How much of his current answer has been played, in milliseconds. */
  entenduMs(): number {
    return Math.max(0, Math.round(this.dureeReplique - this.resteAJouerMs()))
  }

  /** How much of his current answer has arrived, in milliseconds. */
  recuMs(): number {
    return this.dureeReplique
  }

  /** His loudness at this instant, in dBFS: what the screen moves with. */
  niveauVoix(): number {
    if (this.pauseDepuis !== null) return -100
    return this.envelop.niveauA(Date.now())
  }

  /** Drops whatever is still queued: the person cut in, and a voice cut off stops at once. */
  taire(): void {
    this.fileVoix?.clearBuffers()
    this.finDeVoix = 0
    this.envelop.vider()
  }

  /** Freezes Rétor where he is. */
  pauser(): void {
    if (this.pauseDepuis !== null) return
    this.pauseDepuis = Date.now()
    try {
      this.fileVoix?.pause()
    } catch (erreur) {
      console.warn('debat: pause de la voix', messageDe(erreur))
    }
  }

  /** He goes on from where he was, to within the last tenth of a second. */
  relancer(): void {
    const depuis = this.pauseDepuis
    if (depuis === null) return
    this.pauseDepuis = null
    const duree = Date.now() - depuis
    if (this.finDeVoix > depuis) this.finDeVoix += duree
    this.envelop.decaler(depuis, duree)
    try {
      this.fileVoix?.start(0, 0)
    } catch (erreur) {
      console.warn('debat: reprise de la voix', messageDe(erreur))
    }
  }

  arreter(): Promise<void> {
    this.abandonne = true
    this.surInterruption = null
    this.fermeture ??= this.fermer().finally(() => {
      if (enService === this) enService = null
    })
    return this.fermeture
  }

  private async fermer(): Promise<void> {
    this.lacher?.()
    this.lacher = null
    this.ouvert = false
    this.envoiActif = false
    this.surInterruption = null
    this.abonnementInterruption?.remove()
    this.abonnementInterruption = undefined
    try {
      this.recorder?.clearOnAudioReady()
      this.recorder?.clearOnError()
      await this.recorder?.stop()
    } catch (erreur) {
      console.warn('debat: arrêt du micro', messageDe(erreur))
    }
    this.recorder = null
    try {
      this.fileVoix?.stop()
      await this.contexte?.close()
    } catch (erreur) {
      console.warn('debat: fermeture du contexte', messageDe(erreur))
    }
    this.fileVoix = null
    this.contexte = null
    this.finDeVoix = 0
    this.veille = null
    this.retenues = null
    this.prelude = []
    this.envelop.vider()
    try {
      await rendreSessionAudio(this.reclamation)
    } catch {
      // Giving the session back is best effort: nothing useful is left to do if it refuses.
    }
    this.reclamation = null
  }
}

function messageDe(erreur: unknown): string {
  return erreur instanceof Error ? erreur.message : String(erreur)
}
