// The toy kit every place and character is built from. One knob, QUALITE, sets how finely curves
// are cut: the canvas renders use the full detail, a phone uses about a third (measured on an
// iPhone 15 on 2026-11-01: 15 images per second at full detail, 57 with the phone's settings and
// static shadows, with no difference a person can see at the map's scale).
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const QUALITE = { segments: 4, facteur: 1, ombre: 4096 }

/** 'image' for still renders, 'telephone' for the app and the admin preview. */
export function regler(niveau) {
  if (niveau === 'telephone') Object.assign(QUALITE, { segments: 1, facteur: 0.34, ombre: 2048 })
  else Object.assign(QUALITE, { segments: 4, facteur: 1, ombre: 4096 })
}

/** A segment count cut to the quality, never below what keeps a curve a curve. */
export function seg(n, minimum = 6) {
  return Math.max(minimum, Math.round(n * QUALITE.facteur))
}

const cache = new Map()
export function mat(couleur, opts = {}) {
  const cle = couleur + JSON.stringify(opts)
  if (!cache.has(cle)) {
    cache.set(cle, new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.82, metalness: 0, ...opts }))
  }
  return cache.get(cle)
}

export function maille(geo, materiau, { ombre = true, recoit = true } = {}) {
  const m = new THREE.Mesh(geo, typeof materiau === 'string' ? mat(materiau) : materiau)
  m.castShadow = ombre
  m.receiveShadow = recoit
  return m
}

export function boite(l, h, p, r, couleur, segments = 4) {
  const rr = Math.max(0.0001, Math.min(r, l / 2 - 0.0001, h / 2 - 0.0001, p / 2 - 0.0001))
  return maille(new RoundedBoxGeometry(l, h, p, Math.min(segments, QUALITE.segments), rr), couleur)
}

export function sphere(r, couleur, n = 32) {
  return maille(new THREE.SphereGeometry(r, seg(n), seg(Math.round(n * 0.75), 4)), couleur)
}

export function cylindre(rh, rb, h, couleur, n = 32) {
  return maille(new THREE.CylinderGeometry(rh, rb, h, seg(n)), couleur)
}

export function capsule(r, l, couleur) {
  return maille(new THREE.CapsuleGeometry(r, l, seg(8, 3), seg(24)), couleur)
}

export function a(o, x = 0, y = 0, z = 0) {
  o.position.set(x, y, z)
  return o
}

export function groupe(...enfants) {
  const g = new THREE.Group()
  for (const e of enfants) if (e) g.add(e)
  return g
}

/** A text texture drawn with the app's font, for signs. */
export function texture(texte, { l = 512, h = 128, fond = null, encre = '#001636', taille = 72, poids = 800 } = {}) {
  const c = document.createElement('canvas')
  c.width = l
  c.height = h
  const x = c.getContext('2d')
  if (fond) {
    x.fillStyle = fond
    x.fillRect(0, 0, l, h)
  }
  x.fillStyle = encre
  x.font = `${poids} ${taille}px Manrope`
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.fillText(texte, l / 2, h / 2 + taille * 0.04)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Sun, sky and the soft light of a toy diorama. */
export function lumieres(scene, { cible = new THREE.Vector3(), etendue = 12, soleil = [-6, 12, 8], intensite = 2.6 } = {}) {
  const ciel = new THREE.HemisphereLight('#d4e3ff', '#f4dcc0', 1.05)
  scene.add(ciel)
  const s = new THREE.DirectionalLight('#ffe8c8', intensite)
  s.position.set(cible.x + soleil[0], cible.y + soleil[1], cible.z + soleil[2])
  s.target.position.copy(cible)
  s.castShadow = true
  s.shadow.mapSize.set(QUALITE.ombre, QUALITE.ombre)
  const cam = s.shadow.camera
  cam.left = -etendue
  cam.right = etendue
  cam.top = etendue
  cam.bottom = -etendue
  cam.near = 0.5
  cam.far = 80
  s.shadow.bias = -0.0004
  s.shadow.normalBias = 0.02
  s.shadow.radius = 4
  scene.add(s, s.target)
  const remplissage = new THREE.DirectionalLight('#dce6ff', 0.4)
  remplissage.position.set(cible.x + 8, cible.y + 6, cible.z - 4)
  scene.add(remplissage)
  return s
}
