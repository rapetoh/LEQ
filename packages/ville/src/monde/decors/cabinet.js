// A GP's consulting room: the doctor behind the desk, the patient across it with whoever came
// along, the examination couch under its paper roll, the anatomy chart, the window, the sink.
import * as THREE from 'three'
import { a, boite, capsule, cylindre, mat, maille, sphere } from '../kit.js'
import { fenetreMurGauche, fond, parquet, piece, plante } from '../interieur.js'
import { ordinateur } from '../mobilier.js'
import { lumiereInterieure, place, vue } from './commun.js'
import { aplat, ASSISE, chaiseBasse, murVu, surSiege } from './amenagement.js'

const L = 6.2
const P = 6.0
const H = 3.0
const TABLE = 0.56
const MUR = '#e2eee8'
const CHROME = mat('#cfd4de', { roughness: 0.3, metalness: 0.6 })

/** The anatomy chart: a body with its heart, lungs and spine, on a cream sheet. */
function planche(l = 0.7, h = 1.0) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = Math.round((256 * h) / l)
  const x = c.getContext('2d')
  const W = c.width
  const Hh = c.height
  x.fillStyle = '#fbf6ea'
  x.fillRect(0, 0, W, Hh)
  x.fillStyle = '#f2c9b8'
  x.beginPath()
  x.arc(W / 2, 62, 34, 0, Math.PI * 2)
  x.fill()
  x.beginPath()
  x.moveTo(W / 2 - 62, 110)
  x.quadraticCurveTo(W / 2, 92, W / 2 + 62, 110)
  x.lineTo(W / 2 + 46, 250)
  x.lineTo(W / 2 + 36, Hh - 30)
  x.lineTo(W / 2 + 8, Hh - 30)
  x.lineTo(W / 2, 270)
  x.lineTo(W / 2 - 8, Hh - 30)
  x.lineTo(W / 2 - 36, Hh - 30)
  x.lineTo(W / 2 - 46, 250)
  x.closePath()
  x.fill()
  x.fillRect(W / 2 - 92, 112, 26, 130)
  x.fillRect(W / 2 + 66, 112, 26, 130)
  x.fillStyle = '#86c3ec'
  x.beginPath()
  x.ellipse(W / 2 - 22, 160, 18, 34, 0, 0, Math.PI * 2)
  x.ellipse(W / 2 + 22, 160, 18, 34, 0, 0, Math.PI * 2)
  x.fill()
  x.fillStyle = '#d64545'
  x.beginPath()
  x.arc(W / 2 + 6, 172, 13, 0, Math.PI * 2)
  x.fill()
  x.fillStyle = '#c78a5c'
  x.fillRect(W / 2 - 3, 120, 6, 130)
  x.fillStyle = '#e9b44c'
  x.beginPath()
  x.ellipse(W / 2, 222, 30, 16, 0, 0, Math.PI * 2)
  x.fill()
  x.strokeStyle = '#8a9bb3'
  x.lineWidth = 3
  for (const [y, cote] of [[150, -1], [200, 1], [236, -1]]) {
    x.beginPath()
    x.moveTo(W / 2 + cote * 30, y)
    x.lineTo(W / 2 + cote * 100, y - 6)
    x.stroke()
    x.fillStyle = '#8a9bb3'
    x.fillRect(W / 2 + cote * 100 + (cote < 0 ? -22 : 2), y - 10, 20, 6)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  const g = new THREE.Group()
  g.add(boite(l + 0.05, h + 0.05, 0.02, 0.005, '#c9a27a'))
  g.add(a(aplat(l, h, new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })), 0, 0, 0.012))
  return g
}

/** The desk: a wooden top on two side panels, the screen, a pad, the stethoscope. */
function bureau() {
  const g = new THREE.Group()
  g.add(a(boite(1.5, 0.05, 0.76, 0.02, '#c9a27a'), 0, TABLE - 0.025, 0))
  for (const x of [-0.7, 0.7]) g.add(a(boite(0.05, TABLE - 0.05, 0.7, 0.01, '#f4f1ea'), x, (TABLE - 0.05) / 2, 0))
  g.add(a(boite(1.3, 0.3, 0.03, 0.01, '#f4f1ea'), 0, TABLE - 0.2, -0.3))
  const o = ordinateur()
  o.scale.setScalar(0.9)
  o.rotation.y = Math.PI
  a(o, 0.42, TABLE, -0.02)
  g.add(o)
  g.add(a(boite(0.22, 0.012, 0.3, 0.004, '#fbfbf8'), -0.22, TABLE + 0.006, 0.12))
  const stylo = cylindre(0.008, 0.008, 0.14, '#114DA8', 6)
  stylo.rotation.z = Math.PI / 2
  g.add(a(stylo, -0.2, TABLE + 0.02, 0.2))
  // The stethoscope coiled on the desk.
  const tube = maille(new THREE.TorusGeometry(0.09, 0.012, 6, 18, Math.PI * 1.6), '#1b1c22')
  tube.rotation.x = -Math.PI / 2
  g.add(a(tube, -0.52, TABLE + 0.015, -0.12))
  g.add(a(cylindre(0.03, 0.03, 0.015, CHROME, 12), -0.42, TABLE + 0.012, -0.02))
  g.add(a(cylindre(0.04, 0.05, 0.11, '#2b3550', 10), -0.6, TABLE + 0.055, -0.28))
  for (let i = 0; i < 3; i++) g.add(a(cylindre(0.006, 0.006, 0.12, ['#e8463a', '#114DA8', '#1b1c22'][i], 6), -0.62 + i * 0.02, TABLE + 0.14, -0.28))
  return g
}

/** The doctor's chair: a seat at the people's height on a column and a five-armed base. */
function fauteuilMedecin() {
  const g = new THREE.Group()
  g.add(a(boite(0.48, 0.08, 0.44, 0.04, '#2b3550'), 0, ASSISE - 0.04, 0))
  g.add(a(boite(0.46, 0.52, 0.08, 0.04, '#2b3550'), 0, ASSISE + 0.26, -0.24))
  g.add(a(cylindre(0.03, 0.03, ASSISE - 0.1, CHROME, 8), 0, (ASSISE - 0.08) / 2, 0))
  for (let i = 0; i < 5; i++) {
    const bras = boite(0.26, 0.03, 0.04, 0.01, '#1b1c22')
    bras.rotation.y = (i / 5) * Math.PI * 2
    g.add(a(bras, Math.cos((i / 5) * Math.PI * 2) * 0.12, 0.04, -Math.sin((i / 5) * Math.PI * 2) * 0.12))
  }
  return g
}

/** The examination couch along z: padded top, a raised head, the paper roll, a step. */
function divan() {
  const g = new THREE.Group()
  const hd = 0.48
  g.add(a(boite(0.66, 0.1, 1.9, 0.04, '#3f8f8a'), 0, hd, 0))
  const tete = boite(0.66, 0.1, 0.6, 0.04, '#3f8f8a')
  tete.rotation.x = 0.4
  g.add(a(tete, 0, hd + 0.14, -0.86))
  g.add(a(boite(0.44, 0.012, 1.6, 0.004, '#fbfbf8'), 0, hd + 0.056, 0.12))
  const rouleau = cylindre(0.07, 0.07, 0.5, '#fbfbf8', 12)
  rouleau.rotation.z = Math.PI / 2
  g.add(a(rouleau, 0, hd + 0.24, -1.12))
  for (const x of [-0.27, 0.27]) for (const z of [-0.85, 0.85]) g.add(a(cylindre(0.025, 0.025, hd - 0.05, CHROME, 8), x, (hd - 0.05) / 2, z))
  g.add(a(boite(0.5, 0.16, 0.3, 0.03, '#cfd4de'), 0.52, 0.08, 0.3))
  return g
}

/** A folding screen of three panels, pale fabric in white frames. */
function paravent() {
  const g = new THREE.Group()
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Group()
    p.add(a(boite(0.55, 1.3, 0.03, 0.015, '#fbfbf8'), 0, 0.75, 0))
    p.add(a(boite(0.47, 1.12, 0.035, 0.01, '#bfe0d6'), 0, 0.77, 0))
    for (const x of [-0.24, 0.24]) p.add(a(cylindre(0.012, 0.012, 0.1, CHROME, 6), x, 0.05, 0))
    p.rotation.y = i === 1 ? -0.5 : 0.5
    a(p, i * 0.5, 0, i === 1 ? -0.12 : 0)
    g.add(p)
  }
  return g
}

/**
 * Places: `medecin` (seated behind the desk, facing the room), `patient` (seated across the desk)
 * and `accompagnant` (seated beside the patient).
 */
export function cabinet(scene) {
  fond(scene, '#16335e', '#001636')
  scene.add(piece({ l: L, p: P, h: H, mur: MUR, soubassement: 0, sol: new THREE.MeshStandardMaterial({ map: parquet('#d2b48c', [3, 3]), roughness: 0.6 }) }))
  scene.add(fenetreMurGauche(-1.15, 1.65, 1.3, 1.5, -L / 2))
  // A blind half down on the window.
  scene.add(a(boite(0.04, 0.5, 1.32, 0.01, '#f4f1ea'), -L / 2 + 0.14, 2.15, -1.15))
  // The open sides seen from inside: the door with a coat, the right wall with a picture.
  const devant = murVu(L, H, MUR, { plinthe: '#9aa3b2' })
  devant.rotation.y = Math.PI
  a(devant, 0, 0, P / 2)
  scene.add(devant)
  const porte = aplat(1.0, 2.15, '#c9a27a')
  porte.rotation.y = Math.PI
  a(porte, -1.6, 1.075, P / 2 - 0.03)
  const poignee = aplat(0.12, 0.04, CHROME)
  poignee.rotation.y = Math.PI
  a(poignee, -1.9, 1.05, P / 2 - 0.04)
  const affiche = aplat(0.6, 0.8, '#86c3ec')
  affiche.rotation.y = Math.PI
  a(affiche, 0.9, 1.7, P / 2 - 0.03)
  const affiche2 = aplat(0.46, 0.5, '#fbf6ea')
  affiche2.rotation.y = Math.PI
  a(affiche2, 0.9, 1.78, P / 2 - 0.04)
  scene.add(porte, poignee, affiche, affiche2)
  const droite = murVu(P, H, MUR, { plinthe: '#9aa3b2' })
  droite.rotation.y = -Math.PI / 2
  a(droite, L / 2, 0, 0)
  scene.add(droite)
  const cadre = aplat(0.9, 0.65, '#c9a27a')
  cadre.rotation.y = -Math.PI / 2
  a(cadre, L / 2 - 0.03, 1.75, 0.3)
  const paysage = aplat(0.78, 0.53, '#9fc7a8')
  paysage.rotation.y = -Math.PI / 2
  a(paysage, L / 2 - 0.04, 1.75, 0.3)
  scene.add(cadre, paysage)

  // The back wall: the chart, the diplomas, the shelf of files, the sink in the corner.
  const p = planche(0.7, 1.0)
  a(p, -1.85, 1.6, -P / 2 + 0.02)
  scene.add(p)
  for (const [x, y] of [[0.35, 1.9], [0.95, 1.9]]) {
    scene.add(a(boite(0.42, 0.32, 0.03, 0.01, '#5e3a26'), x, y, -P / 2 + 0.02))
    scene.add(a(aplat(0.34, 0.24, '#fbf6ea'), x, y, -P / 2 + 0.04))
  }
  scene.add(a(boite(1.1, 0.04, 0.28, 0.01, '#c9a27a'), 1.6, 1.35, -P / 2 + 0.14))
  ;['#114DA8', '#e8463a', '#22b066', '#FFBD59', '#114DA8', '#7a4e8c'].forEach((c, i) => scene.add(a(boite(0.07, 0.3, 0.24, 0.01, c), 1.15 + i * 0.09, 1.52, -P / 2 + 0.15)))
  const evier = new THREE.Group()
  evier.add(a(boite(0.8, 0.5, 0.5, 0.03, '#f4f1ea'), 0, 0.25, 0))
  evier.add(a(cylindre(0.2, 0.17, 0.08, '#fbfbf8', 18), 0, 0.53, 0.02))
  evier.add(a(cylindre(0.015, 0.015, 0.16, CHROME, 6), 0, 0.62, -0.17))
  const bec = cylindre(0.012, 0.012, 0.12, CHROME, 6)
  bec.rotation.x = Math.PI / 2
  evier.add(a(bec, 0, 0.7, -0.12))
  evier.add(a(boite(0.5, 0.62, 0.03, 0.01, mat('#d8e8f0', { roughness: 0.1, metalness: 0.3 })), 0, 1.15, -0.24))
  evier.add(a(boite(0.26, 0.32, 0.12, 0.03, '#fbfbf8'), 0.5, 1.05, -0.2))
  evier.rotation.y = Math.PI / 2
  a(evier, -L / 2 + 0.27, 0, 0.55)
  scene.add(evier)

  // The couch along the left wall, the screen at its foot, a stool.
  const d = divan()
  d.rotation.y = -Math.PI / 2
  a(d, -1.85, 0, -P / 2 + 0.45)
  scene.add(d)
  const pv = paravent()
  pv.rotation.y = Math.PI / 2 + 0.1
  a(pv, -L / 2 + 0.4, 0, 2.45)
  scene.add(pv)

  // The desk, the doctor behind it, the two chairs in front.
  const D = { x: 0.75, z: -0.75 }
  const b = bureau()
  a(b, D.x, 0, D.z)
  scene.add(b)
  const f = fauteuilMedecin()
  a(f, D.x - 0.05, 0, D.z - 0.66)
  scene.add(f)
  place(scene, 'medecin', D.x - 0.05, surSiege(), D.z - 0.66, 0, { assis: true })
  const sieges = [
    ['patient', D.x + 0.4, D.z + 0.68, Math.PI - 0.08],
    ['accompagnant', D.x - 0.55, D.z + 0.78, Math.PI + 0.25],
  ]
  for (const [nom, x, z, cap] of sieges) {
    const c = chaiseBasse('#3f8f8a', '#cfd4de')
    c.rotation.y = cap
    a(c, x, 0, z)
    scene.add(c)
    place(scene, nom, x, surSiege(), z, cap, { assis: true })
  }
  // The scale by the couch, a plant, the coat stand.
  scene.add(a(boite(0.34, 0.06, 0.4, 0.03, '#f4f1ea'), -0.35, 0.03, -2.45))
  scene.add(a(cylindre(0.06, 0.06, 0.012, '#1b1c22', 14), -0.35, 0.066, -2.5))
  scene.add(plante(L / 2 - 0.5, 1.7, 1.15))
  const porteManteau = new THREE.Group()
  porteManteau.add(a(cylindre(0.025, 0.025, 1.7, '#5e3a26', 8), 0, 0.85, 0))
  porteManteau.add(a(cylindre(0.2, 0.22, 0.03, '#5e3a26', 12), 0, 0.015, 0))
  const blouse = capsule(0.13, 0.5, '#fbfbf8')
  blouse.scale.z = 0.6
  porteManteau.add(a(blouse, 0.08, 1.25, 0.05))
  porteManteau.add(a(sphere(0.06, '#5e3a26', 8), 0, 1.72, 0))
  a(porteManteau, 2.55, 0, -2.4)
  scene.add(porteManteau)

  lumiereInterieure(scene, { cle: [-8, 10, 6], etendue: 6, intensite: 2.5, ciel: '#f4fbff', sol: '#3a3f4a' })
  return {
    vue: 'large',
    vues: {
      large: vue([5.2, 5.8, 4.9], [-0.55, 0.6, -0.75], 52),
      // Between the patient and the one who came along: the doctor's face, the chart behind.
      medecin: vue([D.x - 0.05, 2.25, D.z + 3.0], [D.x - 0.05, 1.0, D.z - 0.66], 36),
      // From behind the doctor: the patient's face, the one beside them.
      patient: vue([D.x + 0.7, 2.25, D.z - 1.95], [D.x + 0.15, 0.98, D.z + 0.7], 46),
    },
  }
}
