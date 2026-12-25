// The primary-school classroom: the green board on its low platform with the alphabet above it,
// the map of France and the windows on the left wall, the teacher's desk, the door where a
// parent waits, and twelve pupils at their small tables facing the board.
import * as THREE from 'three'
import { a, boite, cylindre, mat, sphere } from '../kit.js'
import { fenetreMurGauche, fond, parquet, piece, plante } from '../interieur.js'
import { BOIS, BOIS_SOMBRE, METAL } from '../mobilier.js'
import { lumiereInterieure, place, vue } from './commun.js'

const L = 8
const P = 9.5
const ENFANT = 0.75
const ESTRADE = 0.15
const COULEURS = ['#e85d4a', '#FFBD59', '#86c06a', '#86c3ec', '#c96f8a', '#7a4e8c', '#f2c14e', '#114DA8']

function toile(l, h, dessin) {
  const c = document.createElement('canvas')
  c.width = l
  c.height = h
  dessin(c.getContext('2d'), l, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function affiche(l, h, texture, options = {}) {
  return new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.75, ...options }))
}

/** The green board with the morning's chalk: letters, a sum, a sun over a house. */
function tableauNoir(l, h) {
  const g = new THREE.Group()
  g.add(a(boite(l + 0.16, h + 0.16, 0.06, 0.02, BOIS), 0, 0, 0))
  const craie = toile(1024, Math.round((1024 * h) / l), (x, w, hh) => {
    x.fillStyle = '#2f5a46'
    x.fillRect(0, 0, w, hh)
    x.fillStyle = 'rgba(255,255,255,0.06)'
    for (let i = 0; i < 6; i++) x.fillRect(80 + i * 150, 40 + (i % 3) * 60, 120, 18)
    x.fillStyle = '#f4f1ea'
    x.strokeStyle = '#f4f1ea'
    x.font = '700 92px Manrope'
    x.textBaseline = 'middle'
    x.fillText('a   b   c', 70, hh * 0.3)
    x.fillText('2 + 3 = 5', 70, hh * 0.68)
    x.lineWidth = 7
    x.lineCap = 'round'
    const cx = w * 0.78
    const cy = hh * 0.28
    x.beginPath()
    x.arc(cx, cy, 44, 0, Math.PI * 2)
    x.stroke()
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * Math.PI * 2
      x.beginPath()
      x.moveTo(cx + Math.cos(t) * 62, cy + Math.sin(t) * 62)
      x.lineTo(cx + Math.cos(t) * 86, cy + Math.sin(t) * 86)
      x.stroke()
    }
    x.strokeRect(w * 0.7, hh * 0.58, 150, 120)
    x.beginPath()
    x.moveTo(w * 0.7 - 16, hh * 0.58)
    x.lineTo(w * 0.7 + 75, hh * 0.58 - 80)
    x.lineTo(w * 0.7 + 166, hh * 0.58)
    x.stroke()
    x.strokeRect(w * 0.7 + 55, hh * 0.58 + 50, 40, 70)
  })
  const surface = affiche(l, h, craie, { roughness: 0.95 })
  a(surface, 0, 0, 0.035)
  g.add(surface)
  g.add(a(boite(l, 0.05, 0.12, 0.01, BOIS_SOMBRE), 0, -h / 2 - 0.06, 0.07))
  for (const x of [-0.6, -0.45, 0.8]) g.add(a(boite(0.1, 0.03, 0.03, 0.01, '#fbf8f2'), x, -h / 2 - 0.02, 0.08))
  return g
}

/** The alphabet frieze above the board. */
function frise(l, h) {
  const lettres = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  const t = toile(2048, Math.round((2048 * h) / l), (x, w, hh) => {
    x.fillStyle = '#fbf8f2'
    x.fillRect(0, 0, w, hh)
    const pas = w / lettres.length
    for (let i = 0; i < lettres.length; i++) {
      x.fillStyle = COULEURS[i % COULEURS.length]
      x.fillRect(i * pas + 4, 6, pas - 8, hh - 12)
      x.fillStyle = '#ffffff'
      x.font = `800 ${Math.round(hh * 0.62)}px Manrope`
      x.textAlign = 'center'
      x.textBaseline = 'middle'
      x.fillText(lettres[i], i * pas + pas / 2, hh / 2 + 4)
    }
  })
  return affiche(l, h, t)
}

/** The map of France on the wall: the hexagon in green on the sea, Paris in red. */
function carteDeFrance() {
  const t = toile(512, 512, (x, w, h) => {
    x.fillStyle = '#bfe0f5'
    x.fillRect(0, 0, w, h)
    const points = [[0.46, 0.06], [0.6, 0.12], [0.8, 0.2], [0.86, 0.34], [0.8, 0.52], [0.88, 0.72], [0.76, 0.86], [0.56, 0.84], [0.42, 0.94], [0.24, 0.86], [0.26, 0.64], [0.16, 0.44], [0.06, 0.36], [0.2, 0.3], [0.34, 0.26]]
    x.beginPath()
    points.forEach(([px, py], i) => (i ? x.lineTo(px * w, py * h) : x.moveTo(px * w, py * h)))
    x.closePath()
    x.fillStyle = '#9fd17f'
    x.fill()
    x.lineWidth = 6
    x.strokeStyle = '#4e9a44'
    x.stroke()
    x.fillStyle = '#e33b3b'
    x.beginPath()
    x.arc(0.52 * w, 0.3 * h, 12, 0, Math.PI * 2)
    x.fill()
  })
  const g = new THREE.Group()
  g.add(a(boite(0.04, 1.2, 1.2, 0.01, '#fbf8f2'), 0, 0, 0))
  const carte = affiche(1.1, 1.1, t)
  carte.rotation.y = Math.PI / 2
  g.add(a(carte, 0.025, 0, 0))
  return g
}

/** A pupil's chair, low, its back towards +z. */
function chaiseEnfant(couleur) {
  const g = new THREE.Group()
  g.add(a(boite(0.32, 0.04, 0.3, 0.015, couleur), 0, 0.15, 0))
  g.add(a(boite(0.32, 0.2, 0.035, 0.015, couleur), 0, 0.3, 0.14))
  for (const x of [-0.13, 0.13]) for (const z of [-0.12, 0.12]) g.add(a(cylindre(0.014, 0.014, 0.15, METAL, 6), x, 0.075, z))
  return g
}

/**
 * Places: `tableau` (standing at the board, facing the class), `eleve1` to `eleve12` (seated at
 * their tables, facing the board, front row first), `maitresse` (seated at her desk), `parent`
 * (standing by the door).
 */
export function ecole(scene) {
  fond(scene, '#e8eef9', '#c7d3e8')
  scene.add(piece({ l: L, p: P, h: 3.6, mur: '#f6e7c8', soubassement: 1.0, boiserie: '#86b39c', sol: new THREE.MeshStandardMaterial({ map: parquet('#c9a27a', [3, 3]), roughness: 0.6 }) }))
  const fondZ = -P / 2

  // The platform, the board, the alphabet, the clock.
  scene.add(a(boite(4.6, ESTRADE, 1.5, 0.03, BOIS), -0.5, ESTRADE / 2, fondZ + 0.75))
  const t = tableauNoir(3.2, 1.3)
  a(t, -0.5, 1.75, fondZ + 0.04)
  scene.add(t)
  const f = frise(5.2, 0.3)
  a(f, -0.5, 2.85, fondZ + 0.02)
  scene.add(f)
  const horloge = cylindre(0.24, 0.24, 0.05, '#fbf8f2', 24)
  horloge.rotation.x = Math.PI / 2
  scene.add(a(horloge, 2.0, 2.55, fondZ + 0.04))
  const aiguille = boite(0.025, 0.16, 0.01, 0.004, '#1b1c22')
  aiguille.geometry.translate(0, 0.08, 0)
  aiguille.rotation.z = -1.0
  scene.add(a(aiguille, 2.0, 2.55, fondZ + 0.075))
  const aiguille2 = boite(0.025, 0.11, 0.01, 0.004, '#1b1c22')
  aiguille2.geometry.translate(0, 0.055, 0)
  scene.add(a(aiguille2, 2.0, 2.55, fondZ + 0.075))
  place(scene, 'tableau', -0.45, ESTRADE, fondZ + 0.95, 0)

  // The door, on the right of the back wall, the parent beside it.
  scene.add(a(boite(1.06, 2.16, 0.06, 0.02, '#fbf8f2'), 2.95, 1.08, fondZ + 0.03))
  scene.add(a(boite(0.92, 2.06, 0.05, 0.02, '#4f7f9a'), 2.95, 1.03, fondZ + 0.06))
  scene.add(a(boite(0.5, 0.36, 0.02, 0.01, mat('#cfe6ff', { emissive: '#bfdcff', emissiveIntensity: 0.4 })), 2.95, 1.55, fondZ + 0.09))
  scene.add(a(sphere(0.04, '#c9a14a', 10), 2.6, 1.0, fondZ + 0.11))
  place(scene, 'parent', 2.25, 0, fondZ + 0.8, -0.5)
  // Coat hooks by the door, a few little coats.
  scene.add(a(boite(1.0, 0.08, 0.06, 0.02, BOIS), 1.85, 1.45, fondZ + 0.03))
  ;['#e85d4a', '#86c3ec', '#FFBD59'].forEach((c, i) => scene.add(a(boite(0.26, 0.4, 0.08, 0.06, c), 1.55 + i * 0.3, 1.22, fondZ + 0.1)))

  // The teacher's desk at the front, on the left, her globe and the exercise books.
  const xM = -2.45
  const zM = -2.75
  scene.add(a(boite(1.4, 0.06, 0.7, 0.02, BOIS), xM, 0.52, zM))
  scene.add(a(boite(1.32, 0.42, 0.04, 0.01, BOIS_SOMBRE), xM, 0.3, zM + 0.32))
  for (const x of [-0.66, 0.66]) scene.add(a(boite(0.06, 0.5, 0.64, 0.01, BOIS_SOMBRE), xM + x, 0.25, zM))
  scene.add(a(cylindre(0.06, 0.08, 0.04, METAL, 10), xM + 0.45, 0.57, zM - 0.05))
  scene.add(a(sphere(0.15, mat('#5b9bd5', { roughness: 0.5 }), 16), xM + 0.45, 0.74, zM - 0.05))
  for (let i = 0; i < 5; i++) scene.add(a(boite(0.22, 0.02, 0.3, 0.005, COULEURS[(i * 3) % COULEURS.length]), xM - 0.35, 0.56 + i * 0.022, zM + 0.02))
  scene.add(a(cylindre(0.045, 0.04, 0.1, '#e85d4a', 10), xM - 0.05, 0.6, zM - 0.15))
  const chaiseM = new THREE.Group()
  chaiseM.add(a(boite(0.46, 0.06, 0.42, 0.02, '#4f7f9a'), 0, 0.2, 0))
  chaiseM.add(a(boite(0.46, 0.4, 0.05, 0.02, '#4f7f9a'), 0, 0.44, -0.19))
  for (const x of [-0.19, 0.19]) for (const z of [-0.17, 0.17]) chaiseM.add(a(cylindre(0.02, 0.02, 0.2, METAL, 6), x, 0.1, z))
  a(chaiseM, xM, 0, zM - 0.62)
  scene.add(chaiseM)
  place(scene, 'maitresse', xM, 0.17, zM - 0.6, 0, { assis: true })

  // The left wall: two windows, the map of France between them, the pupils' drawings.
  scene.add(fenetreMurGauche(-1.0, 1.9, 1.4, 1.6, -L / 2))
  scene.add(fenetreMurGauche(2.6, 1.9, 1.4, 1.6, -L / 2))
  const carte = carteDeFrance()
  a(carte, -L / 2 + 0.03, 1.95, 0.8)
  scene.add(carte)
  for (let i = 0; i < 4; i++) scene.add(a(boite(0.02, 0.32, 0.42, 0.005, COULEURS[(i * 2 + 1) % COULEURS.length]), -L / 2 + 0.03, 1.25 + (i % 2) * 0.05, -3.4 + i * 0.5))

  // The pupils: four rows of three at long low tables, facing the board.
  const xs = [-0.75, 0, 0.75]
  const zs = [-2.0, -1.0, 0.0, 1.0]
  let k = 0
  zs.forEach((z, r) => {
    scene.add(a(boite(2.3, 0.04, 0.42, 0.015, '#f2e2c4'), 0, 0.36, z - 0.42))
    for (const x of [-1.08, 1.08]) scene.add(a(boite(0.04, 0.34, 0.38, 0.01, METAL), x, 0.17, z - 0.42))
    xs.forEach((x, i) => {
      k++
      const c = chaiseEnfant(COULEURS[(r * 3 + i) % COULEURS.length])
      a(c, x, 0, z)
      scene.add(c)
      place(scene, `eleve${k}`, x, 0.11, z - 0.02, Math.PI, { assis: true, echelle: ENFANT })
      const cahier = boite(0.2, 0.012, 0.15, 0.004, COULEURS[(k * 5) % COULEURS.length])
      cahier.rotation.y = (i - 1) * 0.15
      scene.add(a(cahier, x, 0.385, z - 0.48))
    })
  })

  // At the back of the class: low cubbies with the pupils' trays, a plant.
  const casiers = new THREE.Group()
  casiers.add(a(boite(3.6, 0.7, 0.42, 0.03, '#fbf8f2'), 0, 0.35, 0))
  for (let i = 0; i < 8; i++) casiers.add(a(boite(0.38, 0.14, 0.04, 0.02, COULEURS[i]), -1.57 + i * 0.45, 0.42, -0.21))
  a(casiers, 0.1, 0, 2.55)
  scene.add(casiers)
  scene.add(plante(2.35, 2.55, 1.0))
  scene.add(plante(-L / 2 + 0.5, fondZ + 0.6, 1.2))

  lumiereInterieure(scene, { cle: [6, 12, 9], etendue: 8, intensite: 2.4, ciel: '#fff3e0', sol: '#3a2f28' })
  return {
    vue: 'large',
    vues: {
      large: vue([1.2, 7.6, 10.4], [-0.1, 0.8, -1.3], 46),
      tableau: vue([0.4, 1.95, 3.2], [-0.45, 1.15, -3.8], 38),
      // The class seen from the board, over the speaker's shoulder. It stood behind the back wall,
      // which filled the bottom of the picture.
      classe: vue([-0.6, 2.7, -4.45], [0.1, 0.55, -0.4], 52),
    },
    // A lesson has its pupils; a meeting after school (`large`) has none.
    figurants: { places: Array.from({ length: 12 }, (_, i) => `eleve${i + 1}`), vues: ['classe', 'tableau'] },
  }
}
