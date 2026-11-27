// Every static mesh is merged with the others that share its material, its shadow flags, its layer
// and its area of the city, the way the phone draws the city: about one draw per material per
// block, and a block off the screen is skipped whole. People, and anything listed in `exclus`,
// stay apart.
// With `couleurs`, materials that differ only by their colour draw together too: the colour moves
// to the vertices, and a block costs a handful of draws instead of one per paint.
import * as THREE from 'three'

/** Blocks are 8.2 m apart (a block and a road): one area per block. */
const PAS_ZONE = 8.2
const centreMaille = new THREE.Vector3()
const BLANC = new THREE.Color('#ffffff')

/** What a material is apart from its colour, or its own id when it cannot share (a texture, a glow). */
function famille(m) {
  if (!m.isMeshStandardMaterial || m.map || m.emissive.getHex() !== 0) return m.uuid
  return ['standard', m.roughness, m.metalness, m.transparent ? m.opacity : 1, m.depthWrite, m.side, m.name, m.flatShading].join('|')
}

const parFamille = new Map()
/** The white material a family draws with, its colours read from the vertices. */
function materiauDeFamille(cle, modele) {
  let m = parFamille.get(cle)
  if (!m) {
    m = modele.clone()
    m.color.copy(BLANC)
    m.vertexColors = true
    parFamille.set(cle, m)
  }
  return m
}

function lire(attr, i, k) {
  return attr.isInterleavedBufferAttribute ? attr.getComponent(i, k) : attr.array[i * attr.itemSize + k]
}

/** A group of meshes to merge: one material, one shadow setting, one layer. */
function nouveauGroupe(o, couleurs) {
  const fam = couleurs ? famille(o.material) : o.material.uuid
  const teinte = couleurs && fam !== o.material.uuid
  return { materiau: teinte ? materiauDeFamille(fam, o.material) : o.material, teinte, ombre: o.castShadow, recoit: o.receiveShadow, couches: o.layers.mask, mailles: [], sommets: 0, indices: 0 }
}

function ajouter(g, o) {
  const geo = o.geometry
  const n = geo.attributes.position.count
  g.mailles.push(o)
  g.sommets += n
  g.indices += geo.index ? geo.index.count : n
}

const normale = new THREE.Matrix3()
/** One mesh for the group, each part placed by `matrice(part)`; the parts leave their parents. */
function assembler(g, matrice) {
  const pos = new Float32Array(g.sommets * 3)
  const nor = new Float32Array(g.sommets * 3)
  const uv = new Float32Array(g.sommets * 2)
  const col = g.teinte ? new Float32Array(g.sommets * 3) : null
  const idx = new Uint32Array(g.indices)
  let v = 0
  let k = 0
  for (const o of g.mailles) {
    const geo = o.geometry
    const P = geo.attributes.position
    const N = geo.attributes.normal
    const U = geo.attributes.uv
    const mo = matrice(o)
    const e = mo.elements
    normale.getNormalMatrix(mo)
    const m = normale.elements
    const n = P.count
    if (col) {
      // A part already merged (a figure made light) carries its colours on its vertices, under a
      // white material: they are kept.
      const { r, g: v2, b } = o.material.color
      const V = o.material.vertexColors ? geo.attributes.color : null
      for (let i = 0; i < n; i++) {
        col[(v + i) * 3] = r * (V ? lire(V, i, 0) : 1)
        col[(v + i) * 3 + 1] = v2 * (V ? lire(V, i, 1) : 1)
        col[(v + i) * 3 + 2] = b * (V ? lire(V, i, 2) : 1)
      }
    }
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
  if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  geo.setIndex(new THREE.BufferAttribute(idx, 1))
  geo.computeBoundingSphere()
  const maille = new THREE.Mesh(geo, g.materiau)
  maille.castShadow = g.ombre
  maille.receiveShadow = g.recoit
  maille.layers.mask = g.couches
  return maille
}

export function fusionner(scene, exclus = [], { zones = true, pas = PAS_ZONE, couleurs = false } = {}) {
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
      zone = `${Math.round(centreMaille.x / pas)}:${Math.round(centreMaille.z / pas)}`
    }
    const fam = couleurs ? famille(o.material) : o.material.uuid
    const cle = `${fam}|${o.castShadow ? 1 : 0}|${o.receiveShadow ? 1 : 0}|${o.layers.mask}|${zone}`
    let g = groupes.get(cle)
    if (!g) groupes.set(cle, (g = nouveauGroupe(o, couleurs)))
    ajouter(g, o)
  })
  const fusionnees = []
  for (const g of groupes.values()) {
    const maille = assembler(g, (o) => o.matrixWorld)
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

/**
 * Inside one figure, the meshes that hang from the same group and never move on their own become
 * one mesh per family of material and per layer, in that group: a character on the map costs half
 * the draws, and moves exactly as before. `garder` lists the parts left as they are, children
 * included: what blinks, talks, frowns, or is reached by its place among its siblings.
 */
export function compacter(racine, garder = []) {
  const intouchables = new Set()
  for (const o of garder) o.traverse((d) => intouchables.add(d))
  const parents = []
  racine.traverse((o) => {
    if (!intouchables.has(o) && o.children.length > 1) parents.push(o)
  })
  for (const parent of parents) {
    const groupes = new Map()
    for (const o of parent.children) {
      if (!o.isMesh || intouchables.has(o) || !o.visible || Array.isArray(o.material)) continue
      const cle = `${famille(o.material)}|${o.castShadow ? 1 : 0}|${o.receiveShadow ? 1 : 0}|${o.layers.mask}`
      let g = groupes.get(cle)
      if (!g) groupes.set(cle, (g = nouveauGroupe(o, true)))
      ajouter(g, o)
    }
    for (const g of groupes.values()) {
      if (g.mailles.length < 2) continue
      for (const o of g.mailles) o.updateMatrix()
      parent.add(assembler(g, (o) => o.matrix))
    }
  }
}
