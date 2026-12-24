// The App Store pictures drawn from La Ville itself: a decor of the city with its cast, seen from
// a camera chosen for a 1206 × 2622 picture, or one character alone on a transparent ground to be
// laid over the composition. Bundled and driven by `apps/mobile/store/art.mjs`; nothing here runs
// in the app.
import * as THREE from 'three'

import { CASTING } from '../../../../packages/ville/src/monde/casting.js'
import { lumieres, regler } from '../../../../packages/ville/src/monde/kit.js'
import { personnage } from '../../../../packages/ville/src/monde/perso.js'
import { Acteur } from '../../../../packages/ville/src/page/acteurs'
import { DecorVivant } from '../../../../packages/ville/src/page/decor'
import { appliquerMoment } from '../../../../packages/ville/src/page/rendu'
import type {
  Action,
  Apparence,
  Expression,
  GestePublic,
  Moment,
} from '../../../../packages/ville/src/protocole'

type Vec = [number, number, number]

interface Camera {
  position: Vec
  cible: Vec
  fov: number
}

interface ActeurArt {
  cle: string
  place: string
  perso: string
  expression?: Expression
  geste?: GestePublic
}

export type CommandeArt =
  | {
      type: 'decor'
      decor: string
      moment: Moment
      vue?: string
      acteurs: ActeurArt[]
      camera?: Camera
      actions?: { cle: string; action: Action }[]
      /** Seconds of the decor's life before the picture (gestures settle, crowds sit). */
      temps?: number
      /** A warm spot from the camera onto its target: the stage light falling on a hall. */
      projecteur?: { couleur: string; intensite: number; angle: number }
      /** The screen the app covers above and below (fractions of its height), as in a scene. */
      marges?: [number, number]
    }
  | {
      type: 'portrait'
      perso: string
      camera: Camera
      expression?: Expression
      actions?: Action[]
      /** Turn of the body around the vertical axis, in radians (0 faces the camera). */
      cap?: number
      temps?: number
    }

declare global {
  interface Window {
    __art?: (c: CommandeArt) => Promise<string>
  }
}

regler('ordinateur')
const toile = document.createElement('canvas')
document.body.appendChild(toile)
const rendu = new THREE.WebGLRenderer({
  canvas: toile,
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
})
rendu.setPixelRatio(window.devicePixelRatio)
rendu.setSize(window.innerWidth, window.innerHeight, false)
rendu.outputColorSpace = THREE.SRGBColorSpace
rendu.toneMapping = THREE.ACESFilmicToneMapping
rendu.toneMappingExposure = 1.05
rendu.shadowMap.enabled = true
rendu.shadowMap.type = THREE.PCFSoftShadowMap
rendu.setClearColor(0x000000, 0)

const apparence = (cle: string): Apparence => {
  const a = (CASTING as Record<string, Apparence>)[cle]
  if (!a) throw new Error(`personnage inconnu: ${cle}`)
  return a
}

/** Eyes open on every face: a picture never catches a blink. */
function yeuxOuverts(scene: THREE.Scene): void {
  scene.traverse((o) => {
    const m = o.userData as { cligner?: (ferme: boolean) => void }
    if (typeof m.cligner === 'function') m.cligner(false)
  })
}

function viser(camera: THREE.PerspectiveCamera, c: Camera): void {
  camera.fov = c.fov
  camera.position.set(...c.position)
  camera.lookAt(new THREE.Vector3(...c.cible))
  camera.updateProjectionMatrix()
}

window.__art = async (c) => {
  const aspect = window.innerWidth / window.innerHeight
  if (c.type === 'decor') {
    const decor = new DecorVivant(
      c.decor,
      c.acteurs.map((a) => ({
        cle: a.cle,
        place: a.place,
        apparence: apparence(a.perso),
        ...(a.expression ? { expression: a.expression } : {}),
        ...(a.geste ? { geste: a.geste } : {}),
      })),
      {},
      aspect,
      c.vue,
    )
    decor.definirMarges(c.marges?.[0] ?? 0, c.marges?.[1] ?? 0, true)
    appliquerMoment(decor.scene, c.moment, decor.scene.background instanceof THREE.Color)
    for (const { cle, action } of c.actions ?? []) {
      decor.acteur(cle)?.agir(action, () => null)
    }
    const pas = 1 / 30
    for (let t = 0; t < (c.temps ?? 2); t += pas) decor.avancer(t, pas)
    if (c.camera) {
      viser(decor.camera, c.camera)
      // A scene's framing (the faces kept inside the band) is drawn again from this camera.
      if (c.marges) decor.definirMarges(c.marges[0], c.marges[1], true)
    }
    if (c.projecteur && c.camera) {
      const spot = new THREE.SpotLight(
        c.projecteur.couleur,
        c.projecteur.intensite,
        0,
        c.projecteur.angle,
        0.85,
        0,
      )
      spot.position.set(...c.camera.position)
      spot.target.position.set(...c.camera.cible)
      decor.scene.add(spot, spot.target)
    }
    yeuxOuverts(decor.scene)
    rendu.render(decor.scene, decor.camera)
    return 'ok'
  }

  const scene = new THREE.Scene()
  const figure = personnage(apparence(c.perso))
  figure.rotation.y = c.cap ?? 0
  scene.add(figure)
  const acteur = new Acteur(figure)
  if (c.expression) acteur.membres.expression(c.expression)
  for (const a of c.actions ?? []) acteur.agir(a, () => null)
  const pas = 1 / 30
  for (let t = 0; t < (c.temps ?? 1.5); t += pas) acteur.avancer(t, pas)
  if (c.expression) acteur.membres.expression(c.expression)
  // A studio light: the city's sun from the front left, a cool rim from behind.
  lumieres(scene, {
    cible: new THREE.Vector3(0, 0.8, 0),
    etendue: 3,
    soleil: [-3, 6, 7],
    intensite: 2.4,
  })
  const contre = new THREE.DirectionalLight('#9fc1ff', 1.6)
  contre.position.set(3, 4, -5)
  scene.add(contre)
  const camera = new THREE.PerspectiveCamera(c.camera.fov, aspect, 0.05, 100)
  viser(camera, c.camera)
  yeuxOuverts(scene)
  rendu.render(scene, camera)
  return 'ok'
}
