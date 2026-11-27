/**
 * The microphone listens only while the screen that uses it is in front of the person, and the
 * app is in the foreground.
 *
 * On 2026-11-27 Roch left « Parle-moi de toi » during its preparation and, fifteen seconds later,
 * on the city's map, the microphone opened: a countdown started by a button had no way to know
 * its screen was gone, and it called the code that opens the microphone. Checking every timer
 * of every screen fixes that one; this file makes the whole class impossible.
 *
 * A screen that records holds a door (`usePorteMicro`) for its whole life, in front while it is
 * focused. Every recorder of the app (services/microJeu.ts, services/enregistrement.ts,
 * services/debatAudio.ts) passes through `tenirMicro` the moment its native recorder starts: with
 * no door in front it is refused. Once held, it stops when its screen goes (`ecran`), and when
 * another screen covers it or the app goes to the background (`pause`): a recorder that can
 * pause (the debate) listens again when its screen is back in front, the others stop for good.
 * A forgotten timer, a late promise, a screen left halfway: none of them can listen to anyone.
 */
import { AppState, type AppStateStatus } from 'react-native'

export class MicroHorsEcran extends Error {
  override name = 'MicroHorsEcran'
  constructor() {
    super("le micro ne s'ouvre que sur l'écran qui l'utilise")
  }
}

/** Why a recorder is cut: its screen went, or it is covered for now (screen or background). */
export type RaisonCoupure = 'ecran' | 'pause'

export interface MicroTenu {
  /** Stops listening. For `pause`, a recorder with `reprendre` only pauses. */
  couper: (raison: RaisonCoupure) => void
  /** Listens again when its screen is back in front, the app in the foreground. */
  reprendre?: () => void
}

/** The door of one screen that records. */
export class PorteMicro {
  readonly micros = new Map<symbol, MicroTenu>()
  /** Recorders paused while the screen was covered, to bring back with it. */
  readonly suspendus = new Set<symbol>()
  enFace = false

  /** The screen is alive. */
  ouvrir(): void {
    portes.add(this)
  }

  /** The screen is in front (focused): the only one. */
  devant(): void {
    if (!portes.has(this)) return
    for (const p of portes) {
      if (p !== this && p.enFace) {
        p.enFace = false
        suspendre(p, 'écran couvert')
      }
    }
    this.enFace = true
    if (!arrierePlan) reprendre(this)
  }

  /** Another screen covers it. */
  derriere(): void {
    if (!this.enFace) return
    this.enFace = false
    suspendre(this, 'écran couvert')
  }

  /** The screen is gone: its recorders stop for good. */
  fermer(): void {
    portes.delete(this)
    this.enFace = false
    const micros = [...this.micros.values()]
    this.micros.clear()
    this.suspendus.clear()
    if (micros.length > 0) journal(`micro coupé : écran quitté (${micros.length})`)
    for (const m of micros) appeler(() => m.couper('ecran'))
  }
}

/** Doors of the screens alive that record. */
const portes = new Set<PorteMicro>()
let arrierePlan = AppState.currentState === 'background'

/** What the guard did, in the development console: a walk on the simulator reads it. */
function journal(texte: string): void {
  if (__DEV__) console.info(`garde: ${texte}`)
}

function porteDevant(): PorteMicro | null {
  if (arrierePlan) return null
  for (const p of portes) if (p.enFace) return p
  return null
}

/** True when a recorder may start now. */
export function microPermis(): boolean {
  return porteDevant() !== null
}

/** The screen in front, taken when a recorder starts opening. */
export type JetonMicro = object

/**
 * Answers the screen in front, to give to `tenirMicro` once the native recorder runs. Throws
 * `MicroHorsEcran` when no screen holds the microphone: called before the slow steps.
 */
export function prendreJetonMicro(): JetonMicro {
  const porte = porteDevant()
  if (!porte) {
    journal('micro refusé : aucun écran')
    throw new MicroHorsEcran()
  }
  return porte
}

/**
 * Registers a recorder that just started under the screen it was opened for. Answers the
 * function to call when the recorder stops by itself. Throws `MicroHorsEcran` (the caller then
 * stops what it started) when that screen went or was covered while the recorder was opening.
 */
export function tenirMicro(jeton: JetonMicro, micro: MicroTenu): () => void {
  const porte = jeton as PorteMicro
  if (porteDevant() !== porte) {
    journal('micro refusé : écran quitté')
    throw new MicroHorsEcran()
  }
  const cle = Symbol('micro')
  porte.micros.set(cle, micro)
  journal('micro ouvert')
  return () => {
    porte.micros.delete(cle)
    porte.suspendus.delete(cle)
  }
}

function appeler(action: () => void): void {
  try {
    action()
  } catch (erreur) {
    console.warn('micro: garde', erreur)
  }
}

/** The screen is covered: a recorder that can pause pauses, the others stop. */
function suspendre(porte: PorteMicro, pourquoi: string): void {
  for (const [cle, m] of [...porte.micros]) {
    if (porte.suspendus.has(cle)) continue
    journal(`micro ${m.reprendre ? 'en pause' : 'coupé'} : ${pourquoi}`)
    if (m.reprendre) porte.suspendus.add(cle)
    else porte.micros.delete(cle)
    appeler(() => m.couper('pause'))
  }
}

/** The screen is back in front: what paused listens again. */
function reprendre(porte: PorteMicro): void {
  for (const cle of [...porte.suspendus]) {
    porte.suspendus.delete(cle)
    const m = porte.micros.get(cle)
    if (m?.reprendre) {
      journal('micro repris')
      appeler(m.reprendre)
    }
  }
}

/** A door for a screen that records, open and in front: what a test or a one-off screen uses. */
export function ouvrirPorteMicro(): () => void {
  const porte = new PorteMicro()
  porte.ouvrir()
  porte.devant()
  return () => porte.fermer()
}

function surEtat(etat: AppStateStatus): void {
  // `inactive` is a system sheet over the app (the microphone permission itself, the control
  // centre): the screen is still the one in front. Only the background cuts.
  const avant = arrierePlan
  arrierePlan = etat === 'background'
  if (arrierePlan && !avant) for (const p of portes) suspendre(p, 'arrière-plan')
  if (!arrierePlan && avant) {
    const devant = porteDevant()
    if (devant) reprendre(devant)
  }
}

AppState.addEventListener('change', surEtat)

/** For tests: forgets every door. */
export function reinitialiserGardeMicro(): void {
  portes.clear()
  arrierePlan = false
}
