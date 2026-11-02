// What every decor shares: the named places where people stand or sit, and the light.
// A decor builds its room in a scene and marks its places with `place()`; the runtime finds the
// marks and seats the characters the host sends there, so a decor never chooses who is in it.
import * as THREE from 'three'
import { QUALITE } from '../kit.js'

/**
 * A spot in the decor, as an empty object the actor is attached to (so it moves and turns with
 * whatever holds it, a jury box, a stage). `cap` is the way the person faces, in radians.
 */
export function place(parent, nom, x, y, z, cap = 0, { assis = false, echelle = 1 } = {}) {
  const o = new THREE.Object3D()
  o.position.set(x, y, z)
  o.rotation.y = cap
  o.userData.place = { nom, assis, echelle }
  parent.add(o)
  return o
}

/** A camera viewpoint: where it stands, what it looks at, its field of view. */
export function vue(position, cible, fov = 36) {
  return { position, cible, fov }
}

/** Warm room light: a sky dome, a key light through the windows, a cool fill from the front. */
export function lumiereInterieure(scene, { cle = [-9, 12, 6], etendue = 9, intensite = 2.6, ciel = '#fff1dd', sol = '#3a2a22' } = {}) {
  scene.add(new THREE.HemisphereLight(ciel, sol, 1.1))
  const s = new THREE.DirectionalLight('#ffe6c4', intensite)
  s.position.set(...cle)
  s.castShadow = true
  s.shadow.mapSize.set(Math.min(2048, QUALITE.ombre), Math.min(2048, QUALITE.ombre))
  Object.assign(s.shadow.camera, { left: -etendue, right: etendue, top: etendue, bottom: -etendue, near: 1, far: 50 })
  s.shadow.bias = -0.0004
  s.shadow.normalBias = 0.02
  s.shadow.radius = 5
  scene.add(s)
  const contre = new THREE.DirectionalLight('#c9dcff', 0.7)
  contre.position.set(8, 6, 10)
  scene.add(contre)
  return s
}
