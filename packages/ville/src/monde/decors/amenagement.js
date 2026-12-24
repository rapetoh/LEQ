// What the rooms of 2026-11-05 share. Walls on the open sides of a cutaway room that show only
// from inside it: a close view looking that way finds a wall, the wide view from outside sees
// through it (a plane is drawn from its front only). And seats at the height of the city's
// people, whose legs are short: on a seat 0.3 m high a seated person rests on it, feet off the
// floor like a toy's, instead of sinking into a chair built for a taller body.
import * as THREE from 'three'
import { a, boite, cylindre, mat } from '../kit.js'

/** The top of a seat, in metres. */
export const ASSISE = 0.3

/** The top of a table at that scale: a seated person's face clears it. */
export const PLATEAU = 0.56

/** The height of a seated place on a seat whose top is at `y`: the thighs rest on it. */
export function surSiege(y = ASSISE) {
  return y - 0.04
}

/** A flat panel facing +z, drawn from the front only (a door, a frame, a window on such a wall). */
export function aplat(l, h, couleur) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), typeof couleur === 'string' ? mat(couleur) : couleur)
  m.receiveShadow = true
  return m
}

/**
 * A wall of l by h facing +z, seen only from the room: turn it to face inwards on an open side.
 * `soubassement`: the height of a lower band in `boiserie`.
 */
export function murVu(l, h, couleur, { soubassement = 0, boiserie = '#6b4632', plinthe = '#4d3122' } = {}) {
  const g = new THREE.Group()
  g.add(a(aplat(l, h, couleur), 0, h / 2, 0))
  if (soubassement > 0) g.add(a(aplat(l, soubassement, boiserie), 0, soubassement / 2, 0.01))
  g.add(a(aplat(l, 0.12, plinthe), 0, 0.06, 0.02))
  return g
}

/** A chair facing +z, its seat at `assise`; the seated person sits at the chair's origin. */
export function chaiseBasse(assise = '#c9a27a', bois = '#5e3a26', { h = ASSISE, dossier = true } = {}) {
  const g = new THREE.Group()
  g.add(a(boite(0.44, 0.05, 0.4, 0.02, assise), 0, h - 0.025, -0.01))
  if (dossier) g.add(a(boite(0.42, 0.4, 0.05, 0.02, bois), 0, h + 0.18, -0.235))
  for (const x of [-0.18, 0.18]) for (const z of [-0.18, 0.15]) g.add(a(cylindre(0.02, 0.02, h - 0.05, bois, 8), x, (h - 0.05) / 2, z))
  return g
}

/** A stool facing +z (round, no back), its seat at `h`, with a ring for the feet. */
export function tabouret(couleur = '#2b2f3a', assise = '#c7714d', h = 0.44) {
  const g = new THREE.Group()
  g.add(a(cylindre(0.2, 0.2, 0.06, assise, 20), 0, h - 0.03, 0))
  g.add(a(cylindre(0.025, 0.025, h - 0.06, couleur, 8), 0, (h - 0.06) / 2, 0))
  g.add(a(cylindre(0.17, 0.19, 0.03, couleur, 16), 0, 0.015, 0))
  return g
}

/** A wall lamp, warm, facing +z. */
export function applique(couleur = '#c9a14a') {
  const g = new THREE.Group()
  g.add(a(boite(0.08, 0.16, 0.05, 0.02, couleur), 0, 0, 0.02))
  const verre = cylindre(0.11, 0.07, 0.18, mat('#fff1d0', { emissive: '#ffd27a', emissiveIntensity: 0.9 }), 16)
  verre.castShadow = false
  g.add(a(verre, 0, 0.1, 0.14))
  return g
}
