// The locker room before a match: open wooden lockers with the jerseys hanging, the benches in
// front of them where the team sits, the tactics board on its stand, the coach beside it. A crowd
// decor too: the players get up and gather round the coach when the speech carries, and drift
// back to their lockers when it does not.
import * as THREE from 'three'
import { a, boite, cylindre, mat, sphere } from '../kit.js'
import { carrelage, fond, piece } from '../interieur.js'
import { lumiereInterieure, place, vue } from './commun.js'
import { aplat, ASSISE, murVu, surSiege } from './amenagement.js'

const L = 8
const P = 7.2
const H = 3.2
/** The floor is raised to the height the crowd walks at (the runtime's ground, 0.17 m). */
const SOL = 0.17
const MUR = '#e3eaf0'
const BOIS = '#c9a27a'
const BOIS_SOMBRE = '#8a5a3c'
const EQUIPE = '#114DA8'
const LISERE = '#FFBD59'

/** The team's colours along a wall facing +z: a broad band and a thin line. */
function bandeau(l) {
  const g = new THREE.Group()
  g.add(a(aplat(l, 0.32, EQUIPE), 0, 2.45, 0.015))
  g.add(a(aplat(l, 0.06, LISERE), 0, 2.2, 0.016))
  return g
}

/** A jersey on its hanger: the body and the shoulders, the collar in the team's second colour. */
function maillot(couleur = EQUIPE) {
  const g = new THREE.Group()
  g.add(a(boite(0.32, 0.4, 0.05, 0.03, couleur), 0, -0.2, 0))
  g.add(a(boite(0.5, 0.13, 0.05, 0.03, couleur), 0, -0.04, 0))
  g.add(a(boite(0.1, 0.03, 0.055, 0.01, LISERE), 0, 0.01, 0))
  return g
}

/**
 * A row of n open lockers facing +z, each 0.78 wide: a back, dividers, a shelf with a bag on
 * some, a jersey on its hook, and the bench in front. Returns the group and the seat's depth.
 */
function casiers(n, { maillots = true } = {}) {
  const g = new THREE.Group()
  const l = n * 0.78
  const hc = 2.0
  g.add(a(boite(l + 0.06, hc, 0.06, 0.02, BOIS_SOMBRE), 0, hc / 2, 0.03))
  g.add(a(boite(l + 0.06, 0.05, 0.46, 0.02, BOIS), 0, hc - 0.45, 0.23))
  g.add(a(boite(l + 0.1, 0.06, 0.5, 0.02, BOIS), 0, hc, 0.25))
  for (let i = 0; i <= n; i++) g.add(a(boite(0.04, hc, 0.46, 0.015, BOIS), -l / 2 + i * 0.78, hc / 2, 0.23))
  const sacs = ['#FF5E01', '#2b2f3a', '#86c3ec', '#22b066']
  for (let i = 0; i < n; i++) {
    const x = -l / 2 + 0.39 + i * 0.78
    if (maillots) {
      const m = maillot(i % 5 === 2 ? '#f4efe6' : EQUIPE)
      a(m, x, hc - 0.6, 0.12)
      g.add(m)
    }
    if (i % 3 !== 1) g.add(a(boite(0.5, 0.24, 0.3, 0.1, sacs[i % sacs.length]), x, hc - 0.3, 0.24))
  }
  // The bench: a slatted seat at the people's height, on two feet.
  g.add(a(boite(l, 0.05, 0.4, 0.02, BOIS), 0, ASSISE - 0.025, 0.72))
  for (const x of [-l / 2 + 0.3, 0, l / 2 - 0.3]) g.add(a(boite(0.06, ASSISE - 0.05, 0.3, 0.02, '#4a5260'), x, (ASSISE - 0.05) / 2, 0.72))
  return g
}

/** The tactics board: a pitch on both faces, magnets, an arrow, on an aluminium stand. */
function tableauTactique(l = 1.3, h = 0.92) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = Math.round((512 * h) / l)
  const x = c.getContext('2d')
  x.fillStyle = '#2f8a4a'
  x.fillRect(0, 0, c.width, c.height)
  for (let i = 0; i < 8; i++) {
    x.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'
    x.fillRect((i * c.width) / 8, 0, c.width / 8, c.height)
  }
  const W = c.width
  const Hh = c.height
  x.strokeStyle = '#f4f1ea'
  x.lineWidth = 5
  x.strokeRect(20, 20, W - 40, Hh - 40)
  x.beginPath()
  x.moveTo(W / 2, 20)
  x.lineTo(W / 2, Hh - 20)
  x.stroke()
  x.beginPath()
  x.arc(W / 2, Hh / 2, 46, 0, Math.PI * 2)
  x.stroke()
  x.strokeRect(20, Hh / 2 - 80, 70, 160)
  x.strokeRect(W - 90, Hh / 2 - 80, 70, 160)
  const pions = [[130, 90, '#e8463a'], [130, Hh - 90, '#e8463a'], [200, Hh / 2, '#e8463a'], [300, 110, '#e8463a'], [300, Hh - 110, '#e8463a'], [380, Hh / 2 - 30, '#e8463a']]
  for (const [px, py, col] of pions) {
    x.fillStyle = col
    x.beginPath()
    x.arc(px, py, 15, 0, Math.PI * 2)
    x.fill()
  }
  x.strokeStyle = '#1b2640'
  x.lineWidth = 6
  for (const [px, py] of [[420, 120], [430, Hh - 130], [460, Hh / 2]]) {
    x.beginPath()
    x.moveTo(px - 12, py - 12)
    x.lineTo(px + 12, py + 12)
    x.moveTo(px + 12, py - 12)
    x.lineTo(px - 12, py + 12)
    x.stroke()
  }
  x.strokeStyle = '#FFBD59'
  x.lineWidth = 6
  x.beginPath()
  x.moveTo(205, Hh / 2)
  x.quadraticCurveTo(290, Hh / 2 - 90, 372, Hh / 2 - 40)
  x.stroke()
  x.fillStyle = '#FFBD59'
  x.beginPath()
  x.moveTo(382, Hh / 2 - 34)
  x.lineTo(358, Hh / 2 - 28)
  x.lineTo(370, Hh / 2 - 54)
  x.fill()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  const terrain = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 })
  const g = new THREE.Group()
  const hb = 1.0
  g.add(a(boite(l + 0.08, h + 0.08, 0.04, 0.02, '#cfd4de'), 0, hb + h / 2, 0))
  g.add(a(aplat(l, h, terrain), 0, hb + h / 2, 0.022))
  const dos = aplat(l, h, terrain)
  dos.rotation.y = Math.PI
  g.add(a(dos, 0, hb + h / 2, -0.022))
  for (const cote of [-1, 1]) {
    const pied = boite(0.05, hb + 0.2, 0.05, 0.02, '#9aa3b2')
    a(pied, cote * (l / 2 - 0.08), (hb + 0.2) / 2, 0)
    g.add(pied)
    g.add(a(boite(0.07, 0.04, 0.6, 0.02, '#9aa3b2'), cote * (l / 2 - 0.08), 0.02, 0))
  }
  g.add(a(boite(l * 0.5, 0.04, 0.08, 0.02, '#9aa3b2'), 0, hb - 0.03, 0.03))
  return g
}

function ballon() {
  const g = new THREE.Group()
  g.add(sphere(0.11, '#f8f8f4', 16))
  for (const [x, y, z] of [[0, 0.1, 0.04], [0.08, 0.02, 0.07], [-0.08, 0.03, 0.07], [0, -0.04, 0.1]]) {
    const p = sphere(0.035, '#1b1c22', 8)
    p.scale.set(1, 1, 0.4)
    p.lookAt(x * 10, y * 10, z * 10)
    g.add(a(p, x, y, z))
  }
  return g
}

/**
 * Places: `coach` (standing by the tactics board, facing the team), `capitaine` (beside him),
 * `joueur1` to `joueur10` (seated on the benches in front of their lockers, turned to the coach).
 * The crowd: ten spots in front of the coach, reached from the lockers.
 */
export function vestiaire(scene) {
  fond(scene, '#16335e', '#001636')
  const salle = new THREE.Group()
  salle.position.y = SOL
  scene.add(salle)
  salle.add(piece({ l: L, p: P, h: H, mur: MUR, soubassement: 0, sol: new THREE.MeshStandardMaterial({ map: carrelage('#d5dde4', '#c8d1d9', [9, 8]), roughness: 0.65 }) }))
  const fondB = bandeau(L)
  a(fondB, 0, 0, -P / 2)
  salle.add(fondB)
  const gaucheB = bandeau(P)
  gaucheB.rotation.y = Math.PI / 2
  a(gaucheB, -L / 2, 0, 0)
  salle.add(gaucheB)
  // The open sides seen from inside: the door to the pitch at the front, a clock.
  const devant = murVu(L, H, MUR, { plinthe: '#4a5260' })
  devant.add(bandeau(L))
  devant.rotation.y = Math.PI
  a(devant, 0, 0, P / 2)
  salle.add(devant)
  const porte = aplat(1.1, 2.2, '#4a5260')
  porte.rotation.y = Math.PI
  a(porte, 2.3, 1.1, P / 2 - 0.03)
  salle.add(porte)
  const hublot = aplat(0.45, 0.45, mat('#cfe6ff', { emissive: '#bfdcff', emissiveIntensity: 0.6 }))
  hublot.rotation.y = Math.PI
  a(hublot, 2.3, 1.6, P / 2 - 0.04)
  salle.add(hublot)
  const droite = murVu(P, H, MUR, { plinthe: '#4a5260' })
  droite.add(bandeau(P))
  droite.rotation.y = -Math.PI / 2
  a(droite, L / 2, 0, 0)
  salle.add(droite)
  const horloge = cylindre(0.26, 0.26, 0.05, '#fbfbf8', 24)
  horloge.rotation.x = Math.PI / 2
  a(horloge, 2.6, 2.75, -P / 2 + 0.04)
  salle.add(horloge)
  const aiguilles = [boite(0.03, 0.17, 0.01, 0.005, '#1b1c22'), boite(0.025, 0.12, 0.01, 0.005, '#1b1c22')]
  aiguilles[0].rotation.z = 0.5
  aiguilles[1].rotation.z = -1.9
  for (const ai of aiguilles) salle.add(a(ai, 2.6, 2.75, -P / 2 + 0.075))

  // The lockers: along the back wall and the left one, a bench in front of each row.
  const fondC = casiers(9)
  a(fondC, 0.45, 0, -P / 2)
  salle.add(fondC)
  const gaucheC = casiers(6)
  gaucheC.rotation.y = Math.PI / 2
  a(gaucheC, -L / 2, 0, -0.05)
  salle.add(gaucheC)

  // The coach by the board at the front, the captain beside him, all turned to the team.
  const C = { x: 0.5, z: 1.2 }
  const tableau = tableauTactique()
  tableau.rotation.y = Math.PI + 0.42
  a(tableau, C.x - 0.8, 0, C.z + 0.75)
  salle.add(tableau)
  place(salle, 'coach', C.x, 0, C.z, Math.PI - 0.12)
  place(salle, 'capitaine', C.x + 1.0, 0, C.z - 0.15, Math.PI + 0.25)

  // The team on the benches, turned towards the coach.
  const vers = (x, z) => Math.atan2(C.x - x, C.z - z)
  const zBancFond = -P / 2 + 0.72
  const xBancGauche = -L / 2 + 0.72
  const assis = [
    ...[-2.65, -1.85, -1.05, -0.25, 0.55].map((x) => [x, zBancFond]),
    ...[-2.1, -1.3, -0.5, 0.3, 1.1].map((z) => [xBancGauche, z]),
  ]
  assis.forEach(([x, z], i) => {
    const vise = vers(x, z)
    const base = i < 5 ? 0 : Math.PI / 2
    // Seated straight on the bench, the body turned at most a little towards the coach.
    const cap = base + THREE.MathUtils.clamp(Math.atan2(Math.sin(vise - base), Math.cos(vise - base)), -0.45, 0.45)
    place(salle, `joueur${i + 1}`, x, surSiege(), z, cap, { assis: true })
  })

  // What lies around: balls in their net, cones, bottles.
  const filet = new THREE.Group()
  for (const [x, y, z] of [[0, 0.11, 0], [0.2, 0.11, 0.06], [0.1, 0.11, 0.2], [0.1, 0.3, 0.09]]) filet.add(a(ballon(), x, y, z))
  a(filet, 3.3, 0, 2.9)
  salle.add(filet)
  salle.add(a(ballon(), -1.9, 0.11, -0.3))
  for (const [x, z] of [[3.55, 1.6], [3.3, 1.95], [3.6, 2.15]]) salle.add(a(cylindre(0.015, 0.11, 0.24, '#FF5E01', 12), x, 0.12, z))
  const caisse = new THREE.Group()
  caisse.add(a(boite(0.6, 0.26, 0.42, 0.03, '#2b2f3a'), 0, 0.13, 0))
  for (let i = 0; i < 6; i++) caisse.add(a(cylindre(0.04, 0.04, 0.24, mat('#86c3ec', { roughness: 0.3 }), 10), -0.2 + (i % 3) * 0.2, 0.36, -0.1 + Math.floor(i / 3) * 0.2))
  a(caisse, 3.6, 0, -0.6)
  salle.add(caisse)

  lumiereInterieure(scene, { cle: [-7, 11, 8], etendue: 8, intensite: 2.4, ciel: '#f2f6ff', sol: '#3a3f4a' })

  // The crowd: two arcs in front of the coach, the nearest first, filled from the middle outwards,
  // left and right in turn so each side comes from its own lockers.
  const spots = []
  for (const [r, n, ouverture] of [[1.25, 4, 1.5], [2.05, 6, 1.75]]) {
    const ordre = []
    for (let i = 0; i < n; i++) ordre.push(i)
    ordre.sort((u, v) => Math.abs(u - (n - 1) / 2) - Math.abs(v - (n - 1) / 2) || u - v)
    for (const i of ordre) {
      const t = -ouverture / 2 + (i / (n - 1)) * ouverture
      const x = C.x - Math.sin(t) * r
      const z = C.z - Math.cos(t) * r
      spots.push({ x, z, cap: Math.atan2(C.x - x, C.z - z) })
    }
  }
  // Pair the spots: one on the left, one on the right, so the runtime's i % 4 sends each to
  // lockers on its side.
  const gauche = spots.filter((s) => s.x < C.x)
  const droiteS = spots.filter((s) => s.x >= C.x)
  const ordonnes = []
  while (gauche.length || droiteS.length) {
    if (gauche.length) ordonnes.push(gauche.shift())
    if (droiteS.length) ordonnes.push(droiteS.shift())
  }
  return {
    vue: 'large',
    vues: {
      large: vue([5.4, 8.2 + SOL, 8.3], [-1.05, 0.6 + SOL, -0.5], 56),
      // From among the team: the coach's face, the board beside him, the players round him.
      coach: vue([-0.4, 3.3 + SOL, -3.15], [C.x, 1.0 + SOL, C.z + 0.1], 36),
      // From the coach's side, along the benches to the corner where they meet.
      equipe: vue([2.4, 3.3 + SOL, 2.5], [-2.2, 0.9 + SOL, -2.15], 54),
    },
    foule: {
      spots: ordonnes,
      entrees: [
        { x: -L / 2 + 0.45, z: -P / 2 + 0.5 },
        { x: 2.55, z: -P / 2 + 1.15 },
        { x: -L / 2 + 0.5, z: 2.75 },
        { x: 3.35, z: -P / 2 + 1.15 },
      ],
      echelle: 1.0,
    },
  }
}
