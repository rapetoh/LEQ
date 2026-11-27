// The characters as the map draws them: made light (their small parts on a layer of their own,
// their still parts merged) and standing on a soft round shadow, since the city's shadows are
// drawn only once.
import * as THREE from 'three'

import { compacter } from '../monde/fusion.js'
import { mat } from '../monde/kit.js'

/** The layer of the characters' small parts, left out when the whole town is on screen. */
export const COUCHE_DETAILS = 1

/**
 * A character made light for the map. Its small parts (eyes, brows, mouth, nose, ears, hands,
 * glasses) go on their own layer, which the camera leaves out when the whole town is on screen,
 * where a face is a few pixels. Then the parts that never move on their own are merged, group by
 * group: what blinks, talks, frowns and the arms (reached by index) stay as they are.
 */
export function alleger(figure: THREE.Object3D): void {
  figure.updateMatrixWorld(true)
  figure.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere()
    const rayon = m.geometry.boundingSphere!.radius * m.matrixWorld.getMaxScaleOnAxis()
    if (rayon < 0.07) m.layers.set(COUCHE_DETAILS)
  })
  const membres = figure.userData as {
    yeux: THREE.Object3D[]
    sourcils: THREE.Object3D[]
    bouche: THREE.Object3D
    bras: THREE.Object3D[]
  }
  compacter(figure, [...membres.yeux, ...membres.sourcils, membres.bouche, ...membres.bras])
}

/**
 * A character who never moves (a player at their door): each part takes the plain material of its
 * colour, so the whole figure merges with the still things around it into a few draws. The shine
 * of hair and eyes goes, which a face a few pixels wide never showed.
 */
export function figer(figure: THREE.Object3D): void {
  figure.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || Array.isArray(m.material)) return
    const materiau = m.material as THREE.MeshStandardMaterial
    if (materiau.isMeshStandardMaterial && !materiau.vertexColors)
      m.material = mat(`#${materiau.color.getHexString()}`)
  })
}

/** One shadow material for every walker, so the still ones draw together. */
const TACHE = new THREE.MeshBasicMaterial({
  color: '#001636',
  transparent: true,
  opacity: 0.22,
  depthWrite: false,
})

/** A soft round shadow under someone who walks: the city's shadows are drawn only once. */
export function ombreRonde(figure: THREE.Object3D): void {
  figure.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = false
  })
  const tache = new THREE.Mesh(new THREE.CircleGeometry(0.3, 16), TACHE)
  tache.rotation.x = -Math.PI / 2
  tache.position.y = 0.012
  figure.add(tache)
}
