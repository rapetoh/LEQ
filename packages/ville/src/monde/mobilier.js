// Furniture the decors share: seats, tables, a lectern, microphones, a wall screen, tiered
// benches, a stage's curtains and lights. Each piece faces +z, sits on y = 0, in metres.
import * as THREE from 'three'
import { ASSISE, PLATEAU, surSiege } from './decors/amenagement.js'
import { a, boite, cylindre, mat, maille, sphere, texture } from './kit.js'

export const BOIS = '#8a5a3c'
export const BOIS_CLAIR = '#c9a27a'
export const BOIS_SOMBRE = '#5e3a26'
export const METAL = '#2b2f3a'

// Seats and tables are at the city's scale (`ASSISE`, `PLATEAU`): its people have short legs, and
// on a chair built for a taller body they sank until the table hid their face (2026-12-24).

/** A chair facing +z, its seat's top at `h`; the seated person sits at `surSiege(h)`. */
export function chaise(couleur = '#114DA8', { dossier = true, h = ASSISE } = {}) {
  const g = new THREE.Group()
  g.add(a(boite(0.46, 0.07, 0.44, 0.04, couleur), 0, h - 0.035, 0))
  if (dossier) g.add(a(boite(0.46, 0.42, 0.07, 0.04, couleur), 0, h + 0.21, -0.2))
  for (const x of [-0.19, 0.19]) for (const z of [-0.17, 0.17]) g.add(a(cylindre(0.022, 0.022, h - 0.07, METAL, 8), x, (h - 0.07) / 2, z))
  return g
}

/** An office chair facing +z, its seat's top at `h`. */
export function fauteuilBureau(couleur = '#33415c', { h = ASSISE } = {}) {
  const g = new THREE.Group()
  g.add(a(boite(0.52, 0.1, 0.5, 0.05, couleur), 0, h - 0.05, 0))
  g.add(a(boite(0.5, 0.52, 0.1, 0.05, couleur), 0, h + 0.27, -0.23))
  g.add(a(cylindre(0.03, 0.03, h - 0.14, METAL, 8), 0, 0.04 + (h - 0.14) / 2, 0))
  g.add(a(cylindre(0.26, 0.26, 0.04, METAL, 12), 0, 0.04, 0))
  return g
}

/** A table of l by p, top at height h. */
export function table(l = 1.6, p = 0.8, couleur = BOIS_CLAIR, h = 0.78, pieds = METAL) {
  const g = new THREE.Group()
  g.add(a(boite(l, 0.06, p, 0.02, couleur), 0, h, 0))
  for (const x of [-l / 2 + 0.08, l / 2 - 0.08]) for (const z of [-p / 2 + 0.08, p / 2 - 0.08]) g.add(a(cylindre(0.025, 0.025, h, pieds, 8), x, h / 2, z))
  return g
}

/** A long table with a cloth falling to the floor, for a party or a panel. */
export function tableNappee(l = 3, p = 0.9, nappe = '#fbf8f2', h = PLATEAU) {
  const g = new THREE.Group()
  g.add(a(boite(l, h, p, 0.04, nappe), 0, h / 2, 0))
  g.add(a(boite(l + 0.04, 0.03, p + 0.04, 0.01, nappe), 0, h, 0))
  return g
}

export function verre(couleur = '#e7f0f7', vin = null) {
  const g = new THREE.Group()
  g.add(a(cylindre(0.035, 0.03, 0.12, mat(couleur, { transparent: true, opacity: 0.55, roughness: 0.1 }), 12), 0, 0.06, 0))
  if (vin) g.add(a(cylindre(0.03, 0.026, 0.06, vin, 12), 0, 0.04, 0))
  return g
}

export function pupitre(couleur = BOIS) {
  const g = new THREE.Group()
  g.add(a(boite(0.62, 1.05, 0.42, 0.04, couleur), 0, 0.53, 0))
  const plateau = boite(0.7, 0.05, 0.5, 0.02, BOIS_SOMBRE)
  plateau.rotation.x = 0.28
  a(plateau, 0, 1.1, 0.02)
  g.add(plateau)
  return g
}

/** A microphone: on a stand from the floor, or a desk arm (`bureau`). */
export function micro({ bureau = false } = {}) {
  const g = new THREE.Group()
  if (bureau) {
    g.add(a(cylindre(0.06, 0.07, 0.03, METAL, 12), 0, 0.015, 0))
    const bras = cylindre(0.012, 0.012, 0.42, METAL, 8)
    bras.rotation.x = 0.7
    a(bras, 0, 0.16, 0.13)
    g.add(bras)
    const tete = maille(new THREE.CapsuleGeometry(0.035, 0.08, 4, 10), METAL)
    tete.rotation.x = Math.PI / 2 + 0.4
    a(tete, 0, 0.32, 0.28)
    g.add(tete)
  } else {
    g.add(a(cylindre(0.15, 0.17, 0.03, METAL, 12), 0, 0.015, 0))
    g.add(a(cylindre(0.012, 0.012, 1.45, METAL, 8), 0, 0.72, 0))
    g.add(a(sphere(0.04, METAL, 10), 0, 1.47, 0.03))
  }
  return g
}

/** A wall screen showing a simple chart, framed. */
export function ecranMural(l = 1.8, h = 1.05, { fond = '#f6f3ef', barres = ['#114DA8', '#FFBD59', '#FF5E01', '#22b066'] } = {}) {
  const g = new THREE.Group()
  g.add(a(boite(l + 0.08, h + 0.08, 0.05, 0.02, '#1b1c22'), 0, 0, 0))
  const c = document.createElement('canvas')
  c.width = 512
  c.height = Math.round((512 * h) / l)
  const x = c.getContext('2d')
  x.fillStyle = fond
  x.fillRect(0, 0, c.width, c.height)
  const n = barres.length
  for (let i = 0; i < n; i++) {
    const hb = c.height * (0.25 + ((i * 37) % 5) * 0.12)
    x.fillStyle = barres[i]
    x.fillRect(60 + i * ((c.width - 120) / n), c.height - 30 - hb, (c.width - 120) / n - 26, hb)
  }
  x.fillStyle = '#c7d3e8'
  x.fillRect(40, c.height - 30, c.width - 80, 4)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  const p = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.35 }))
  a(p, 0, 0, 0.03)
  g.add(p)
  return g
}

/** A sign or board with words on it, for the decor itself (RF, a room's name). */
export function panneau(texteVisible, l, h, { fond = '#fbf8f2', encre = '#001636', taille = 90 } = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshStandardMaterial({ map: texture(texteVisible, { l: 1024, h: Math.round((1024 * h) / l), fond, encre, taille }), roughness: 0.6 }))
  return m
}

/** Rows of seats rising away from the front: `rangs` rows of `n` seats, each row `pas` higher. */
export function gradins({ rangs = 3, n = 6, ecart = 0.75, profondeur = 0.9, pas = 0.35, couleur = '#a8323a', sol = BOIS } = {}) {
  const g = new THREE.Group()
  const places = []
  for (let r = 0; r < rangs; r++) {
    const y = r * pas
    const z = -r * profondeur
    g.add(a(boite(n * ecart + 0.6, y + 0.05, profondeur, 0.02, sol), 0, y / 2, z - 0.1))
    for (let i = 0; i < n; i++) {
      const x = -((n - 1) * ecart) / 2 + i * ecart
      const s = new THREE.Group()
      s.add(a(boite(0.5, 0.1, 0.45, 0.04, couleur), 0, ASSISE - 0.05, 0))
      s.add(a(boite(0.5, 0.4, 0.08, 0.04, couleur), 0, ASSISE + 0.22, -0.2))
      a(s, x, y, z)
      g.add(s)
      places.push({ x, y: y + surSiege(), z, rang: r })
    }
  }
  return { groupe: g, places }
}

/** Stage curtains, opened, at the back and sides of a stage of width l. */
export function rideaux(l = 7, h = 4.2, couleur = '#a8323a') {
  const g = new THREE.Group()
  const m = mat(couleur, { roughness: 0.75 })
  const plis = 9
  for (const cote of [-1, 1]) {
    for (let i = 0; i < plis; i++) {
      const pli = maille(new THREE.CylinderGeometry(0.16, 0.16, h, 10, 1, false, 0, Math.PI), m)
      pli.rotation.y = Math.PI
      a(pli, cote * (l / 2 - 0.15 - i * 0.24), h / 2, 0)
      g.add(pli)
    }
  }
  const lambrequin = boite(l + 0.4, 0.7, 0.3, 0.06, couleur)
  a(lambrequin, 0, h - 0.2, 0.1)
  g.add(lambrequin)
  return g
}

/** A cone of light from above onto a point on the floor. */
export function faisceau(hauteur = 5, rayon = 0.9, couleur = '#fff3c4') {
  const m = new THREE.MeshBasicMaterial({ color: couleur, transparent: true, opacity: 0.16, depthWrite: false })
  const cone = new THREE.Mesh(new THREE.ConeGeometry(rayon, hauteur, 24, 1, true), m)
  cone.position.y = hauteur / 2
  const tache = new THREE.Mesh(new THREE.CircleGeometry(rayon, 24), new THREE.MeshBasicMaterial({ color: couleur, transparent: true, opacity: 0.28, depthWrite: false }))
  tache.rotation.x = -Math.PI / 2
  tache.position.y = 0.012
  const g = new THREE.Group()
  g.add(cone, tache)
  return g
}

/** A string of bulbs sagging between two points. */
export function guirlande(de, vers, { ampoules = 14, creux = 0.35, couleur = '#ffd66b' } = {}) {
  const g = new THREE.Group()
  const m = mat('#fff2c4', { emissive: couleur, emissiveIntensity: 0.9 })
  for (let i = 0; i <= ampoules; i++) {
    const t = i / ampoules
    const x = de[0] + (vers[0] - de[0]) * t
    const y = de[1] + (vers[1] - de[1]) * t - Math.sin(t * Math.PI) * creux
    const z = de[2] + (vers[2] - de[2]) * t
    g.add(a(sphere(0.05, m, 8), x, y, z))
  }
  return g
}

/** Soft acoustic panels on a wall facing +z, in a grid. */
export function panneauxAcoustiques(colonnes = 4, lignes = 2, couleur = '#2f3b52') {
  const g = new THREE.Group()
  for (let i = 0; i < colonnes; i++) for (let j = 0; j < lignes; j++) g.add(a(boite(0.62, 0.62, 0.08, 0.06, couleur), -((colonnes - 1) * 0.7) / 2 + i * 0.7, j * 0.7, 0))
  return g
}

/** A desk phone, for a call. */
export function telephoneFixe() {
  const g = new THREE.Group()
  g.add(a(boite(0.24, 0.06, 0.2, 0.03, METAL), 0, 0.03, 0))
  const combine = maille(new THREE.CapsuleGeometry(0.03, 0.2, 4, 8), METAL)
  combine.rotation.z = Math.PI / 2
  a(combine, 0, 0.08, -0.04)
  g.add(combine)
  return g
}

export function ordinateur() {
  const g = new THREE.Group()
  g.add(a(boite(0.4, 0.02, 0.28, 0.01, '#cfd4de'), 0, 0.01, 0))
  const ecran = boite(0.4, 0.26, 0.02, 0.01, METAL)
  ecran.rotation.x = -0.25
  a(ecran, 0, 0.14, -0.13)
  g.add(ecran)
  return g
}
