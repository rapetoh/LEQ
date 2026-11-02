// Every static mesh is merged with the others that share its material, its shadow flags and its
// area of the city, the way the phone draws the city: about one draw per material per block, and
// a block off the screen is skipped whole. People, and anything listed in `exclus`, stay apart.
import * as THREE from 'three'

/** Blocks are 8.2 m apart (a block and a road): one area per block. */
const PAS_ZONE = 8.2
const centreMaille = new THREE.Vector3()

function lire(attr, i, k) {
  return attr.isInterleavedBufferAttribute ? attr.getComponent(i, k) : attr.array[i * attr.itemSize + k]
}

export function fusionner(scene, exclus = [], { zones = true } = {}) {
  scene.updateMatrixWorld(true)
  const garder = new Set()
  for (const racine of exclus) racine.traverse((o) => garder.add(o))
  const groupes = new Map()
  scene.traverse((o) => {
    if (!o.isMesh || garder.has(o) || Array.isArray(o.material) || !o.visible) return
    let zone = ''
    if (zones) {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere()
      centreMaille.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld)
      zone = `${Math.round(centreMaille.x / PAS_ZONE)}:${Math.round(centreMaille.z / PAS_ZONE)}`
    }
    const cle = `${o.material.uuid}|${o.castShadow ? 1 : 0}|${o.receiveShadow ? 1 : 0}|${zone}`
    let g = groupes.get(cle)
    if (!g) groupes.set(cle, (g = { materiau: o.material, ombre: o.castShadow, recoit: o.receiveShadow, mailles: [], sommets: 0, indices: 0 }))
    const geo = o.geometry
    const n = geo.attributes.position.count
    g.mailles.push(o)
    g.sommets += n
    g.indices += geo.index ? geo.index.count : n
  })
  const normale = new THREE.Matrix3()
  const fusionnees = []
  for (const g of groupes.values()) {
    const pos = new Float32Array(g.sommets * 3)
    const nor = new Float32Array(g.sommets * 3)
    const uv = new Float32Array(g.sommets * 2)
    const idx = new Uint32Array(g.indices)
    let v = 0
    let k = 0
    for (const o of g.mailles) {
      const geo = o.geometry
      const P = geo.attributes.position
      const N = geo.attributes.normal
      const U = geo.attributes.uv
      const e = o.matrixWorld.elements
      normale.getNormalMatrix(o.matrixWorld)
      const m = normale.elements
      const n = P.count
      for (let i = 0; i < n; i++) {
        const x = lire(P, i, 0)
        const y = lire(P, i, 1)
        const z = lire(P, i, 2)
        const j = (v + i) * 3
        pos[j] = e[0] * x + e[4] * y + e[8] * z + e[12]
        pos[j + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]
        pos[j + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]
        if (N) {
          const a = lire(N, i, 0)
          const b = lire(N, i, 1)
          const c = lire(N, i, 2)
          let nx = m[0] * a + m[3] * b + m[6] * c
          let ny = m[1] * a + m[4] * b + m[7] * c
          let nz = m[2] * a + m[5] * b + m[8] * c
          const l = Math.hypot(nx, ny, nz) || 1
          nor[j] = nx / l
          nor[j + 1] = ny / l
          nor[j + 2] = nz / l
        }
        if (U) {
          uv[(v + i) * 2] = lire(U, i, 0)
          uv[(v + i) * 2 + 1] = lire(U, i, 1)
        }
      }
      if (geo.index) {
        const I = geo.index.array
        for (let i = 0; i < geo.index.count; i++) idx[k + i] = I[i] + v
        k += geo.index.count
      } else {
        for (let i = 0; i < n; i++) idx[k + i] = v + i
        k += n
      }
      v += n
      o.parent.remove(o)
      geo.dispose()
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    geo.setIndex(new THREE.BufferAttribute(idx, 1))
    geo.computeBoundingSphere()
    const maille = new THREE.Mesh(geo, g.materiau)
    maille.castShadow = g.ombre
    maille.receiveShadow = g.recoit
    maille.matrixAutoUpdate = false
    scene.add(maille)
    fusionnees.push(maille)
  }
  // Empty groups left behind stay in the graph but draw nothing; freeze their matrices.
  scene.traverse((o) => {
    if (!garder.has(o) && o !== scene) {
      o.matrixAutoUpdate = false
    }
  })
  return fusionnees.length
}
