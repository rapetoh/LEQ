// A museum gallery: paintings in gilded frames on deep red walls, a marble bust on its plinth, a
// bench in the middle, a velvet rope before the great landscape where the guide speaks to a small
// group, the guard on his chair by the door.
import * as THREE from 'three'
import { a, boite, cylindre, mat, maille, sphere } from '../kit.js'
import { fond, parquet, piece } from '../interieur.js'
import { lumiereInterieure, place, vue } from './commun.js'
import { aplat, chaiseBasse, murVu, surSiege } from './amenagement.js'

const L = 8
const P = 8
const H = 4.0
const MUR = '#8e3b3f'
const OR = mat('#d4a640', { roughness: 0.32, metalness: 0.6 })
const MARBRE = mat('#f2efe8', { roughness: 0.4 })

/** A painting drawn on a canvas: each `sujet` a few shapes, no more. */
function toile(sujet, l, h) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = Math.round((256 * h) / l)
  const x = c.getContext('2d')
  const W = c.width
  const Hh = c.height
  const degrade = (haut, bas, y0 = 0, y1 = Hh) => {
    const d = x.createLinearGradient(0, y0, 0, y1)
    d.addColorStop(0, haut)
    d.addColorStop(1, bas)
    x.fillStyle = d
    x.fillRect(0, y0, W, y1 - y0)
  }
  if (sujet === 'paysage') {
    degrade('#f6c27a', '#f3e2c0', 0, Hh * 0.6)
    x.fillStyle = '#fff3d0'
    x.beginPath()
    x.arc(W * 0.7, Hh * 0.32, 22, 0, Math.PI * 2)
    x.fill()
    x.fillStyle = '#7f9c6b'
    x.beginPath()
    x.moveTo(0, Hh * 0.62)
    x.quadraticCurveTo(W * 0.3, Hh * 0.42, W * 0.6, Hh * 0.58)
    x.quadraticCurveTo(W * 0.8, Hh * 0.5, W, Hh * 0.56)
    x.lineTo(W, Hh)
    x.lineTo(0, Hh)
    x.fill()
    x.fillStyle = '#5b7a4e'
    x.beginPath()
    x.moveTo(0, Hh * 0.78)
    x.quadraticCurveTo(W * 0.5, Hh * 0.62, W, Hh * 0.8)
    x.lineTo(W, Hh)
    x.lineTo(0, Hh)
    x.fill()
    x.fillStyle = '#4a3b2f'
    x.fillRect(W * 0.22, Hh * 0.5, 6, Hh * 0.2)
    x.fillStyle = '#3f5f3a'
    x.beginPath()
    x.arc(W * 0.22 + 3, Hh * 0.47, 24, 0, Math.PI * 2)
    x.fill()
    x.fillStyle = '#c96f4a'
    x.fillRect(W * 0.58, Hh * 0.56, 22, 14)
    x.fillStyle = '#8a3b2f'
    x.beginPath()
    x.moveTo(W * 0.58 - 3, Hh * 0.56)
    x.lineTo(W * 0.58 + 11, Hh * 0.56 - 12)
    x.lineTo(W * 0.58 + 25, Hh * 0.56)
    x.fill()
  } else if (sujet === 'portrait') {
    degrade('#2f4a3a', '#1b2a22')
    x.fillStyle = '#3b2a4a'
    x.beginPath()
    x.ellipse(W / 2, Hh * 0.95, W * 0.36, Hh * 0.3, 0, 0, Math.PI * 2)
    x.fill()
    x.fillStyle = '#e9c3a0'
    x.beginPath()
    x.ellipse(W / 2, Hh * 0.42, W * 0.17, Hh * 0.16, 0, 0, Math.PI * 2)
    x.fill()
    x.fillStyle = '#3a2418'
    x.beginPath()
    x.ellipse(W / 2, Hh * 0.33, W * 0.2, Hh * 0.11, 0, Math.PI, Math.PI * 2)
    x.fill()
    x.fillStyle = '#f4efe6'
    x.fillRect(W / 2 - 18, Hh * 0.62, 36, 10)
  } else if (sujet === 'nature') {
    degrade('#5a4636', '#3a2c22')
    x.fillStyle = '#8a6a4a'
    x.fillRect(0, Hh * 0.68, W, Hh * 0.32)
    x.fillStyle = '#3f6fa0'
    x.beginPath()
    x.ellipse(W * 0.4, Hh * 0.5, 30, 44, 0, 0, Math.PI * 2)
    x.fill()
    x.fillRect(W * 0.4 - 12, Hh * 0.28, 24, 20)
    for (const [fx, fy, r, col] of [[0.62, 0.64, 20, '#e8463a'], [0.74, 0.66, 17, '#f2c14e'], [0.68, 0.58, 16, '#86c06a'], [0.25, 0.66, 14, '#e07a5f']]) {
      x.fillStyle = col
      x.beginPath()
      x.arc(W * fx, Hh * fy, r, 0, Math.PI * 2)
      x.fill()
    }
  } else if (sujet === 'abstrait') {
    x.fillStyle = '#f6f1e6'
    x.fillRect(0, 0, W, Hh)
    const blocs = [[0, 0, 0.42, 0.55, '#d6312b'], [0.48, 0.62, 0.52, 0.38, '#1f4ea8'], [0.78, 0, 0.22, 0.28, '#f2c14e'], [0, 0.82, 0.2, 0.18, '#f2c14e']]
    for (const [bx, by, bl, bh, col] of blocs) {
      x.fillStyle = col
      x.fillRect(bx * W, by * Hh, bl * W, bh * Hh)
    }
    x.fillStyle = '#16161a'
    for (const v of [0.42, 0.78, 0.2]) x.fillRect(v * W - 4, 0, 8, Hh)
    for (const hz of [0.55, 0.62, 0.28, 0.82]) x.fillRect(0, hz * Hh - 4, W, 8)
  } else {
    degrade('#9cc3dd', '#e8eef2', 0, Hh * 0.55)
    degrade('#2f6b8a', '#1f4a66', Hh * 0.55, Hh)
    x.strokeStyle = 'rgba(255,255,255,0.7)'
    x.lineWidth = 3
    for (let i = 0; i < 4; i++) {
      x.beginPath()
      for (let k = 0; k <= 8; k++) x.lineTo((k * W) / 8, Hh * (0.66 + i * 0.09) + (k % 2 ? -5 : 5))
      x.stroke()
    }
    x.fillStyle = '#f4efe6'
    x.beginPath()
    x.moveTo(W * 0.46, Hh * 0.52)
    x.lineTo(W * 0.46, Hh * 0.2)
    x.lineTo(W * 0.64, Hh * 0.52)
    x.fill()
    x.fillStyle = '#7a4a2f'
    x.fillRect(W * 0.38, Hh * 0.53, W * 0.3, 8)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 })
}

/** A painting in its gilded frame, facing +z, with its label and a brass light above. */
function tableau(sujet, l, h, { lampe = true } = {}) {
  const g = new THREE.Group()
  g.add(a(boite(l + 0.22, h + 0.22, 0.08, 0.03, OR), 0, 0, 0.04))
  g.add(a(aplat(l, h, toile(sujet, l, h)), 0, 0, 0.085))
  g.add(a(boite(0.16, 0.1, 0.02, 0.005, '#f4efe6'), l / 2 + 0.28, -h / 2 + 0.05, 0.01))
  if (lampe) {
    const barre = cylindre(0.03, 0.03, Math.min(0.9, l * 0.6), OR, 8)
    barre.rotation.z = Math.PI / 2
    g.add(a(barre, 0, h / 2 + 0.24, 0.22))
    g.add(a(boite(0.04, 0.04, 0.2, 0.01, OR), 0, h / 2 + 0.2, 0.12))
  }
  return g
}

/** The same painting flat, for a wall seen only from inside. */
function tableauPlat(sujet, l, h) {
  const g = new THREE.Group()
  g.add(aplat(l + 0.2, h + 0.2, OR))
  g.add(a(aplat(l, h, toile(sujet, l, h)), 0, 0, 0.01))
  return g
}

/** A marble bust on a tall plinth. */
function buste() {
  const g = new THREE.Group()
  g.add(a(boite(0.56, 1.0, 0.56, 0.03, '#f4f1ea'), 0, 0.5, 0))
  g.add(a(boite(0.64, 0.06, 0.64, 0.02, '#e2ddd2'), 0, 1.03, 0))
  g.add(a(boite(0.3, 0.08, 0.24, 0.03, MARBRE), 0, 1.1, 0))
  const epaules = maille(new THREE.SphereGeometry(0.22, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), MARBRE)
  epaules.scale.set(1.2, 0.8, 0.7)
  g.add(a(epaules, 0, 1.14, 0))
  g.add(a(cylindre(0.07, 0.08, 0.14, MARBRE, 12), 0, 1.36, 0))
  const tete = sphere(0.14, MARBRE, 18)
  tete.scale.set(0.9, 1.15, 1)
  g.add(a(tete, 0, 1.55, 0.01))
  const chignon = sphere(0.08, MARBRE, 12)
  g.add(a(chignon, 0, 1.6, -0.12))
  return g
}

/** A brass post for the velvet rope. */
function poteau() {
  const g = new THREE.Group()
  g.add(a(cylindre(0.13, 0.15, 0.04, OR, 16), 0, 0.02, 0))
  g.add(a(cylindre(0.025, 0.025, 0.7, OR, 8), 0, 0.37, 0))
  g.add(a(sphere(0.05, OR, 10), 0, 0.74, 0))
  return g
}

/**
 * Places: `guide` (standing beside the great landscape, facing the group), `visiteur1` to
 * `visiteur8` (standing in a loose group before it, turned to the guide), `gardien` (on his chair
 * by the door).
 */
export function musee(scene) {
  fond(scene, '#2a1f1a', '#0b0806')
  scene.add(piece({ l: L, p: P, h: H, mur: MUR, soubassement: 0, sol: new THREE.MeshStandardMaterial({ map: parquet('#b98d62', [4, 4]), roughness: 0.55 }) }))
  // A dado rail along both walls.
  scene.add(a(boite(L, 0.06, 0.06, 0.02, '#6b2a2e'), 0, 0.95, -P / 2 + 0.03))
  scene.add(a(boite(0.06, 0.06, P, 0.02, '#6b2a2e'), -L / 2 + 0.03, 0.95, 0))

  // The back wall: the great landscape in the middle, a portrait and a still life either side.
  const T = { x: -0.6, y: 2.1 }
  const grand = tableau('paysage', 2.1, 1.45)
  a(grand, T.x, T.y, -P / 2)
  scene.add(grand)
  const portrait = tableau('portrait', 0.8, 1.05)
  a(portrait, -2.75, 2.05, -P / 2)
  scene.add(portrait)
  const nature = tableau('nature', 1.0, 0.8)
  a(nature, 2.3, 2.0, -P / 2)
  scene.add(nature)
  // The left wall: an abstract and a seascape, the door to the next room at the front.
  for (const [sujet, z, l, h] of [['abstrait', 0.15, 1.1, 1.3], ['marine', 2.4, 1.4, 0.95]]) {
    const t = tableau(sujet, l, h)
    t.rotation.y = Math.PI / 2
    a(t, -L / 2, 2.0, z)
    scene.add(t)
  }
  const salleVoisine = aplat(1.3, 2.4, mat('#f3e2c0', { emissive: '#f3e2c0', emissiveIntensity: 0.35 }))
  salleVoisine.rotation.y = Math.PI / 2
  a(salleVoisine, -L / 2 + 0.01, 1.2, -2.55)
  scene.add(salleVoisine)
  for (const dz of [-0.72, 0.72]) scene.add(a(boite(0.14, 2.6, 0.14, 0.03, '#f4efe6'), -L / 2 + 0.07, 1.3, -2.55 + dz))
  scene.add(a(boite(0.14, 0.16, 1.58, 0.03, '#f4efe6'), -L / 2 + 0.07, 2.66, -2.55))
  // The open sides seen from inside: more paintings, flat.
  const devant = murVu(L, H, MUR, { plinthe: '#4d2224' })
  devant.rotation.y = Math.PI
  a(devant, 0, 0, P / 2)
  scene.add(devant)
  for (const [sujet, x, l, h] of [['marine', -1.6, 1.3, 0.9], ['portrait', 0.7, 0.8, 1.05], ['nature', 2.5, 1.0, 0.8]]) {
    const t = tableauPlat(sujet, l, h)
    t.rotation.y = Math.PI
    a(t, x, 2.0, P / 2 - 0.02)
    scene.add(t)
  }
  const droite = murVu(P, H, MUR, { plinthe: '#4d2224' })
  droite.rotation.y = -Math.PI / 2
  a(droite, L / 2, 0, 0)
  scene.add(droite)
  for (const [sujet, z, l, h] of [['abstrait', -1.6, 1.0, 1.2], ['paysage', 1.4, 1.5, 1.0]]) {
    const t = tableauPlat(sujet, l, h)
    t.rotation.y = -Math.PI / 2
    a(t, L / 2 - 0.02, 2.0, z)
    scene.add(t)
  }

  // The velvet rope before the landscape.
  const xs = [T.x - 1.0, T.x + 1.0]
  const zr = -P / 2 + 0.75
  for (const x of xs) scene.add(a(poteau(), x, 0, zr))
  const corde = new THREE.QuadraticBezierCurve3(new THREE.Vector3(xs[0], 0.7, zr), new THREE.Vector3((xs[0] + xs[1]) / 2, 0.42, zr), new THREE.Vector3(xs[1], 0.7, zr))
  scene.add(maille(new THREE.TubeGeometry(corde, 12, 0.025, 6), '#a8323a'))

  // The guide beside the painting, the group before it.
  const G = { x: T.x + 1.5, z: -P / 2 + 0.95 }
  place(scene, 'guide', G.x, 0, G.z, -0.45)
  const foyer = { x: T.x + 0.6, z: -P / 2 + 0.4 }
  const groupe = [
    [-1.85, -1.8],
    [-0.9, -1.95],
    [0.12, -2.1],
    [1.55, -2.3],
    [-1.4, -0.85],
    [-0.35, -0.95],
    [0.65, -0.8],
    [1.5, -1.25],
  ]
  groupe.forEach(([x, z], i) => place(scene, `visiteur${i + 1}`, x, 0, z, Math.atan2(foyer.x - x, foyer.z - z)))

  // The bench in the middle of the room, the bust on its plinth.
  const banc = new THREE.Group()
  banc.add(a(boite(1.7, 0.12, 0.5, 0.05, '#3a2a22'), 0, 0.27, 0))
  for (const x of [-0.7, 0.7]) banc.add(a(boite(0.08, 0.21, 0.4, 0.02, '#c9a14a'), x, 0.105, 0))
  a(banc, -0.6, 0, 1.3)
  scene.add(banc)
  const b = buste()
  b.rotation.y = -0.6
  a(b, 2.1, 0, 0.9)
  scene.add(b)

  // The guard by the door, on his chair, watching the room.
  const chaise = chaiseBasse('#a8323a', '#5e3a26')
  chaise.rotation.y = Math.PI / 2 - 0.25
  a(chaise, -L / 2 + 0.55, 0, -1.35)
  scene.add(chaise)
  place(scene, 'gardien', -L / 2 + 0.55, surSiege(), -1.35, Math.PI / 2 - 0.25, { assis: true })

  lumiereInterieure(scene, { cle: [-6, 12, 9], etendue: 8, intensite: 2.4, ciel: '#fff1dd', sol: '#3a2a22' })
  return {
    vue: 'large',
    vues: {
      large: vue([6.0, 7.2, 6.0], [-0.3, 0.8, -1.35], 54),
      // From behind the group: the guide's face, the landscape beside.
      guide: vue([0.1, 3.5, 2.0], [G.x - 0.45, 1.15, G.z], 40),
      // From the right, past the wall: the faces of the group, the guard by the door behind them.
      groupe: vue([4.6, 3.3, -3.4], [-0.5, 0.95, -1.4], 50),
    },
  }
}
