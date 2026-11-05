// The bank adviser's office: the desk with its screen, the adviser and the client across it, the
// manager standing by the glass partition, and through the glass the bank's hall, its counters,
// the cash machine and the plants.
import * as THREE from 'three'
import { a, boite, cylindre, mat } from '../kit.js'
import { carrelage, fond, plante } from '../interieur.js'
import { METAL } from '../mobilier.js'
import { lumiereInterieure, place, vue } from './commun.js'

const L = 6.5
const P = 6
const H = 3.2
const VERRE = mat('#d6ebff', { transparent: true, opacity: 0.18, roughness: 0.05 })
const DEPOLI = mat('#f4f8fc', { transparent: true, opacity: 0.75, roughness: 0.6 })
const CADRE = '#c7ccd6'
const MARINE = '#1f3f7a'

/** An office armchair sized for a seated figure, its back towards -z. */
function fauteuil(couleur) {
  const g = new THREE.Group()
  g.add(a(boite(0.5, 0.08, 0.46, 0.04, couleur), 0, 0.2, 0))
  g.add(a(boite(0.5, 0.5, 0.08, 0.04, couleur), 0, 0.46, -0.21))
  for (const cote of [-1, 1]) g.add(a(boite(0.06, 0.06, 0.36, 0.02, METAL), cote * 0.26, 0.36, 0.0))
  g.add(a(cylindre(0.03, 0.03, 0.16, METAL, 8), 0, 0.08, 0))
  g.add(a(cylindre(0.22, 0.22, 0.03, METAL, 12), 0, 0.015, 0))
  return g
}

/** A visitor's chair: a light frame, a padded seat. */
function chaiseVisiteur(couleur) {
  const g = new THREE.Group()
  g.add(a(boite(0.46, 0.07, 0.42, 0.03, couleur), 0, 0.2, 0))
  g.add(a(boite(0.46, 0.36, 0.06, 0.03, couleur), 0, 0.43, -0.19))
  for (const x of [-0.2, 0.2]) g.add(a(boite(0.03, 0.2, 0.4, 0.01, METAL), x, 0.1, 0))
  return g
}

/** The glass partition across the back: panes, a frosted band, the posts, a glass door. */
function cloison() {
  const g = new THREE.Group()
  g.add(a(boite(L, H - 0.1, 0.04, 0.01, VERRE), 0, (H - 0.1) / 2, 0))
  g.add(a(boite(L, 0.3, 0.05, 0.01, DEPOLI), 0, 1.15, 0))
  for (let i = 0; i <= 5; i++) g.add(a(boite(0.07, H, 0.1, 0.01, CADRE), -L / 2 + 0.035 + (i * (L - 0.07)) / 5, H / 2, 0))
  g.add(a(boite(L, 0.08, 0.1, 0.01, CADRE), 0, 0.04, 0))
  g.add(a(boite(L, 0.08, 0.1, 0.01, CADRE), 0, H - 0.04, 0))
  // The door handle, a long bar on the pane by the manager.
  g.add(a(boite(0.04, 0.7, 0.06, 0.01, METAL), 1.75, 1.0, 0.06))
  return g
}

/** The office: its floor and its left wall; the glass partition stands where a back wall would. */
function bureauVitre() {
  const g = new THREE.Group()
  g.add(a(boite(L, 0.3, P, 0.05, new THREE.MeshStandardMaterial({ map: carrelage('#d9dee8', '#cfd6e2', [4, 4]), roughness: 0.55 })), 0, -0.15, 0))
  g.add(a(boite(L + 0.02, 0.5, P + 0.02, 0.05, '#2a1f1a'), 0, -0.55, 0))
  g.add(a(boite(0.25, H, P + 5.2, 0.03, '#eef1f6'), -L / 2 - 0.125, H / 2, -2.6))
  g.add(a(boite(0.2, 0.14, P, 0.03, '#fbf6ec'), -L / 2 + 0.1, H - 0.07, 0))
  g.add(a(boite(0.06, 0.1, P, 0.01, '#c7ccd6'), -L / 2 + 0.03, 0.05, 0))
  return g
}

/** One counter of the hall: a desk with a divider and a little screen. */
function guichet() {
  const g = new THREE.Group()
  g.add(a(boite(1.3, 0.62, 0.6, 0.03, '#f4f1ea'), 0, 0.31, 0))
  g.add(a(boite(1.36, 0.05, 0.66, 0.02, MARINE), 0, 0.645, 0))
  g.add(a(boite(0.05, 0.5, 0.66, 0.01, VERRE), 0.68, 0.92, 0))
  g.add(a(boite(0.3, 0.2, 0.03, 0.01, METAL), -0.2, 0.8, -0.15))
  return g
}

/**
 * Places: `conseiller` (behind the desk, his screen beside him), `client` (seated across the
 * desk, facing him), `directrice` (standing by the glass partition, looking at the desk).
 */
export function banque(scene) {
  fond(scene, '#16335e', '#001636')
  scene.add(bureauVitre())

  // The hall beyond the glass: its floor, its back wall with the bank's mark, counters, the cash
  // machine, plants.
  const zC = -P / 2
  scene.add(a(boite(L, 0.3, 5, 0.04, mat('#e9e4da', { roughness: 0.5 })), 0, -0.15, zC - 2.5))
  scene.add(a(boite(L, H, 0.25, 0.03, '#f3ecdf'), 0, H / 2, zC - 5.1))
  scene.add(a(boite(L, 0.5, 0.06, 0.02, MARINE), 0, 2.5, zC - 4.95))
  const marque = cylindre(0.38, 0.38, 0.05, mat('#FFBD59', { roughness: 0.4 }), 28)
  marque.rotation.x = Math.PI / 2
  scene.add(a(marque, -0.9, 2.5, zC - 4.9))
  scene.add(a(boite(0.3, 0.3, 0.06, 0.04, MARINE), -0.9, 2.5, zC - 4.86))
  for (const x of [-1.9, 0.0]) {
    const g = guichet()
    a(g, x, 0, zC - 3.4)
    scene.add(g)
  }
  const dab = new THREE.Group()
  dab.add(a(boite(0.7, 1.5, 0.4, 0.04, '#d8dde6'), 0, 0.75, 0))
  dab.add(a(boite(0.4, 0.3, 0.03, 0.01, mat('#86c3ec', { emissive: '#4a8fd0', emissiveIntensity: 0.6 })), 0, 1.15, 0.2))
  dab.add(a(boite(0.4, 0.06, 0.08, 0.01, METAL), 0, 0.85, 0.22))
  a(dab, 2.2, 0, zC - 4.75)
  scene.add(dab)
  scene.add(plante(1.3, zC - 4.6, 1.3))
  scene.add(plante(-3.0, zC - 4.6, 1.2))
  scene.add(a(cloison(), 0, 0, zC + 0.02))

  // The left wall: a framed print, a shelf of binders, a plant.
  const tableau = boite(0.05, 0.9, 1.3, 0.01, '#fbf8f2')
  scene.add(a(tableau, -L / 2 + 0.05, 1.75, -0.9))
  for (const [z, y, c] of [[-1.15, 1.85, '#86c3ec'], [-0.7, 1.65, '#FF5E01'], [-0.95, 1.55, '#FFBD59']]) scene.add(a(boite(0.04, 0.3, 0.3, 0.1, c), -L / 2 + 0.08, y, z))
  scene.add(a(boite(0.4, 0.04, 1.2, 0.01, '#c9a27a'), -L / 2 + 0.2, 1.0, 1.2))
  for (let i = 0; i < 6; i++) scene.add(a(boite(0.3, 0.32, 0.08, 0.01, ['#1f3f7a', '#a8323a', '#2f6b55'][i % 3]), -L / 2 + 0.2, 1.18, 0.75 + i * 0.12))
  scene.add(plante(-L / 2 + 0.45, 2.3, 1.2))

  // The desk between them, its screen turned half towards the client.
  const xB = 0.0
  const zB = -1.0
  scene.add(a(boite(1.6, 0.06, 0.85, 0.02, '#f4f1ea'), xB, 0.5, zB))
  for (const x of [-0.72, 0.72]) scene.add(a(boite(0.05, 0.47, 0.78, 0.01, '#c9ced8'), xB + x, 0.235, zB))
  scene.add(a(boite(1.4, 0.3, 0.03, 0.01, '#c9ced8'), xB, 0.32, zB + 0.33))
  const ecran = new THREE.Group()
  ecran.add(a(boite(0.5, 0.32, 0.03, 0.01, METAL), 0, 0.3, 0))
  ecran.add(a(boite(0.46, 0.28, 0.01, 0.005, mat('#dbe7f7', { emissive: '#a9c8ee', emissiveIntensity: 0.5 })), 0, 0.3, 0.02))
  ecran.add(a(boite(0.05, 0.14, 0.05, 0.01, METAL), 0, 0.1, -0.02))
  ecran.add(a(boite(0.2, 0.02, 0.14, 0.01, METAL), 0, 0.02, -0.02))
  ecran.rotation.y = -0.75
  a(ecran, xB + 0.5, 0.53, zB - 0.15)
  scene.add(ecran)
  scene.add(a(boite(0.36, 0.02, 0.14, 0.01, '#d8dde6'), xB + 0.05, 0.54, zB - 0.12))
  for (const [x, z, r] of [[-0.35, 0.12, 0.15], [-0.05, 0.18, -0.1]]) {
    const feuille = boite(0.21, 0.01, 0.29, 0.003, '#fbfbf8')
    feuille.rotation.y = r
    scene.add(a(feuille, xB + x, 0.535, zB + z))
  }
  scene.add(a(cylindre(0.04, 0.04, 0.1, MARINE, 10), xB - 0.6, 0.58, zB - 0.2))
  scene.add(a(cylindre(0.06, 0.05, 0.08, '#d9825b', 10), xB - 0.62, 0.57, zB + 0.2))
  scene.add(a(boite(0.1, 0.1, 0.1, 0.04, '#5fae4e'), xB - 0.62, 0.66, zB + 0.2))

  const f = fauteuil(MARINE)
  f.rotation.y = 0.08
  a(f, xB - 0.05, 0, zB - 0.68)
  scene.add(f)
  place(scene, 'conseiller', xB - 0.05, 0.17, zB - 0.66, 0.08, { assis: true })
  for (const [dx, nom] of [[0.0, 'client'], [0.72, null]]) {
    const c = chaiseVisiteur('#86c3ec')
    c.rotation.y = Math.PI - 0.08
    a(c, xB + dx, 0, zB + 0.95)
    scene.add(c)
    if (nom) place(scene, nom, xB + dx, 0.17, zB + 0.93, Math.PI - 0.08, { assis: true })
  }

  // The manager, standing by the glass, near the door.
  place(scene, 'directrice', 1.05, 0, zC + 0.5, -0.6)

  lumiereInterieure(scene, { cle: [5, 11, 8], etendue: 7, intensite: 2.4, ciel: '#f4f7ff', sol: '#3a3f4a' })
  return {
    vue: 'large',
    vues: {
      large: vue([1.6, 4.4, 7.4], [-0.4, 1.0, -1.4], 46),
      bureau: vue([-1.3, 2.6, 3.0], [0.2, 1.0, -1.5], 38),
    },
  }
}
