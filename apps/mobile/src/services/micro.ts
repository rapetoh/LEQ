// The microphone permission, behind one function so the screens never depend on the
// audio library. react-native-audio-api owns the microphone (ADR-007); nothing else in
// the app may ask for it.
import { AudioManager, type PermissionStatus } from 'react-native-audio-api'

import { LeqEcoute } from '../../modules/leq-ecoute'

export type EtatMicro = 'accorde' | 'refuse' | 'indetermine'

function versEtat(statut: PermissionStatus): EtatMicro {
  if (statut === 'Granted') return 'accorde'
  if (statut === 'Denied') return 'refuse'
  return 'indetermine'
}

/** Current state without prompting. */
export async function lireEtatMicro(): Promise<EtatMicro> {
  return versEtat(await AudioManager.checkRecordingPermissions())
}

/** Shows the system prompt when the system still allows it; otherwise returns the current state. */
export async function demanderMicro(): Promise<EtatMicro> {
  return versEtat(await AudioManager.requestRecordingPermissions())
}

/**
 * Asks, when the person starts a spoken step, everything listening will need: the microphone,
 * then the recogniser's permission when the phone needs one. A step with a preparation calls it
 * before counting down, so no system sheet appears when the countdown ends (2026-11-27). Answers
 * what is missing, or null when listening can start.
 */
export async function autoriserEcoute(motsRequis = true): Promise<'micro' | 'mots' | null> {
  if ((await demanderMicro()) !== 'accorde') return 'micro'
  if (!motsRequis || !LeqEcoute?.autoriser) return null
  const accorde = await LeqEcoute.autoriser().catch(() => true)
  return accorde ? null : 'mots'
}
