import { requireOptionalNativeModule } from 'expo'

interface Abonnement {
  remove(): void
}

/** A word as the phone heard it, with its place in the audio, in seconds from the first frame. */
export interface MotReconnu {
  mot: string
  debut: number
  fin: number
}

/**
 * What was said since the last final text. A provisional text is replaced by the next one; a
 * final text is never revised, and the provisional texts after it start where it ends.
 */
export interface TexteReconnu {
  texte: string
  definitif: boolean
  mots: MotReconnu[]
}

interface ModuleNatif {
  disponible(): Promise<boolean>
  /** What the system says about French on this phone, for the diagnostic screen. */
  etat(): Promise<string>
  /**
   * Asks ahead what `demarrer` needs (the speech permission when the phone recognises French
   * through the older recogniser). Absent from builds made before 2026-11-27.
   */
  autoriser?(): Promise<boolean>
  demarrer(frequence: number, motsCles: string[]): Promise<void>
  envoyer(echantillons: Float32Array): void
  arreter(): Promise<void>
  addListener(evenement: 'onTexte', ecouteur: (texte: TexteReconnu) => void): Abonnement
  addListener(evenement: 'onErreur', ecouteur: (erreur: { message: string }) => void): Abonnement
}

/**
 * Null on a build made before the module existed, on Android, and on the web: the games that
 * need words then say so, and the others play as usual.
 */
export const LeqEcoute = requireOptionalNativeModule<ModuleNatif>('LeqEcoute')
