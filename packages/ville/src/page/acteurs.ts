// A character on stage: what it does on its own (it breathes, it blinks) and what the host asks
// (talk, nod, write a note, look at someone, show a feeling, raise an arm). The figure itself is
// `personnage()` from the world; this only moves the parts it exposes.
import * as THREE from 'three'

import type { Action, Expression, GestePublic } from '../protocole'

/** What `personnage()` hangs on `userData`, as far as this file uses it. */
interface Membres {
  corps: THREE.Object3D
  tete: THREE.Object3D
  bras: THREE.Object3D[]
  jambes: THREE.Object3D[]
  marcher(phase: number): void
  repos(): void
  parler(ouvert: boolean): void
  cligner(ferme: boolean): void
  expression(nom: Expression): void
  geste(cote: 'gauche' | 'droit', angle: number): void
  lever(cote: 'gauche' | 'droit', angle?: number, avant?: number, etirement?: number): void
  telephone(visible: boolean): void
}

const cible = new THREE.Vector3()
const ici = new THREE.Vector3()

export class Acteur {
  readonly membres: Membres
  private parle = false
  private bouche = 0
  private prochaineBouche = 0
  private prochainClin = 1 + Math.random() * 3
  private clinJusqua = 0
  private hochement = -1
  private note = -1
  private regard: THREE.Object3D | null = null
  private capTete = 0
  private readonly phase = Math.random() * Math.PI * 2
  private assis: boolean
  /** A held posture: the head turned away or bowed, added to whatever else it does. */
  private posture = { cap: 0, inclinaison: 0 }

  constructor(
    readonly figure: THREE.Object3D,
    { assis = false }: { assis?: boolean } = {},
  ) {
    this.membres = figure.userData as Membres
    this.assis = assis
    if (assis) this.asseoir()
  }

  /** Seated: thighs forward, the body lowered onto the seat. */
  asseoir(): void {
    for (const j of this.membres.jambes) j.rotation.x = -1.35
    this.membres.corps.position.y = -0.12
    this.assis = true
  }

  agir(action: Action, regardables: (cle: string) => THREE.Object3D | null): void {
    const m = this.membres
    switch (action.nom) {
      case 'parler':
        this.parle = action.actif
        if (!action.actif) m.parler(false)
        break
      case 'expression':
        m.expression(action.valeur)
        break
      case 'hocher':
        this.hochement = 0
        break
      case 'noter':
        this.note = 0
        break
      case 'repos':
        this.parle = false
        m.parler(false)
        m.expression('neutre')
        for (const b of m.bras) {
          b.rotation.set(0, 0, 0)
          b.scale.set(1, 1, 1)
          const main = b.children[1]
          if (main) main.scale.set(1, 1, 1)
        }
        m.bras[0]!.rotation.z = -0.16
        m.bras[1]!.rotation.z = 0.16
        break
      case 'geste':
        m.geste(action.cote, 1.25)
        break
      case 'lever':
        if (action.cote === 'deux') {
          m.lever('gauche', 2.45, 0.25)
          m.lever('droit', 2.45, 0.25)
        } else {
          m.lever(action.cote, 2.6, 0.5)
        }
        break
      case 'regarder':
        this.regard = regardables(action.cible)
        break
      case 'posture':
        this.poser(action.geste)
        break
    }
  }

  /** A listener's held posture: a hand up, looking away, head down on a phone, arms crossed. */
  poser(geste: GestePublic): void {
    const m = this.membres
    this.posture = { cap: 0, inclinaison: 0 }
    // A raised arm was stretched to clear the head: back to its length first.
    for (const b of m.bras) {
      b.rotation.set(0, 0, 0)
      b.scale.set(1, 1, 1)
      b.children[1]?.scale.set(1, 1, 1)
    }
    m.bras[0]!.rotation.z = -0.16
    m.bras[1]!.rotation.z = 0.16
    m.telephone(geste === 'tete_baissee')
    switch (geste) {
      case 'main_levee':
        m.lever('droit', 2.7, 0.3)
        break
      case 'detourne':
        this.posture.cap = 0.95
        this.regard = null
        break
      case 'tete_baissee':
        // Head down on the phone, both hands holding it in front of the chest.
        this.posture.inclinaison = 0.6
        m.bras[0]!.rotation.set(-0.8, 0, 0.42)
        m.bras[1]!.rotation.set(-0.8, 0, -0.42)
        break
      case 'bras_croises':
        m.bras[0]!.rotation.set(-1.15, 0, 0.75)
        m.bras[1]!.rotation.set(-1.15, 0, -0.75)
        break
      default:
        break
    }
  }

  /** One step of the idle life, `dt` seconds after the last. */
  avancer(t: number, dt: number): void {
    const m = this.membres
    // Breathing: the chest rises a touch, out of step with the others.
    if (!this.assis) m.corps.position.y = Math.sin(t * 1.6 + this.phase) * 0.006
    // Blinking every few seconds.
    if (t > this.prochainClin) {
      m.cligner(true)
      this.clinJusqua = t + 0.12
      this.prochainClin = t + 2.2 + Math.random() * 3.5
    } else if (this.clinJusqua > 0 && t > this.clinJusqua) {
      m.cligner(false)
      this.clinJusqua = 0
    }
    // Talking: the mouth opens and closes at a speaking pace, never in step.
    if (this.parle && t > this.prochaineBouche) {
      this.bouche = this.bouche > 0 ? 0 : 1
      m.parler(this.bouche > 0)
      this.prochaineBouche =
        t + (this.bouche > 0 ? 0.07 + Math.random() * 0.09 : 0.05 + Math.random() * 0.08)
    }
    // A nod: two dips of the head in 0.7 s.
    let inclinaison = 0
    if (this.hochement >= 0) {
      this.hochement += dt
      inclinaison = Math.sin((this.hochement / 0.7) * Math.PI * 2) * 0.16
      if (this.hochement > 0.7) this.hochement = -1
    }
    // Writing a note: the right forearm moves in small strokes for 1.4 s, the head bends.
    if (this.note >= 0) {
      this.note += dt
      const bras = m.bras[1]!
      bras.rotation.x = -0.9 + Math.sin(this.note * 22) * 0.08
      inclinaison += 0.18
      if (this.note > 1.4) {
        this.note = -1
        bras.rotation.x = 0
      }
    }
    // Looking at someone: the head turns towards them, within what a neck can do.
    let capVise = 0
    if (this.regard) {
      this.regard.getWorldPosition(cible)
      this.figure.getWorldPosition(ici)
      const monde = Math.atan2(cible.x - ici.x, cible.z - ici.z)
      const corps = this.figure.getWorldQuaternion(new THREE.Quaternion())
      const capCorps = new THREE.Euler().setFromQuaternion(corps, 'YXZ').y
      capVise = THREE.MathUtils.clamp(angle(monde - capCorps), -0.9, 0.9)
    }
    this.capTete += (capVise + this.posture.cap - this.capTete) * Math.min(1, dt * 6)
    m.tete.rotation.set(inclinaison + this.posture.inclinaison, this.capTete, m.tete.rotation.z)
  }
}

/** An angle brought back between -π and π. */
function angle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a))
}
