// The conference hall: a wooden stage with its lectern and a big screen, the moderator on a
// stool at the side, the audience in rows that rise towards the back.
import * as THREE from 'three'
import { a, boite, cylindre, mat, maille } from '../kit.js'
import { fond, parquet, piece, plante } from '../interieur.js'
import { faisceau, verre } from '../mobilier.js'
import { lumiereInterieure, place, vue } from './commun.js'
import { aplat, applique, ASSISE, murVu, surSiege, tabouret } from './amenagement.js'

const L = 10
const P = 9.5
const H = 4.2
const SCENE = 0.45
const MUR = '#e9e1d4'
const MOQUETTE = '#2f3f5f'
const FAUTEUIL = '#a8323a'
const BOIS = '#a8774f'

/** The slide on the screen: a title band, a curve that climbs, three bars, a round chart. */
function diapositive(l, h) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = Math.round((512 * h) / l)
  const x = c.getContext('2d')
  const W = c.width
  const Hh = c.height
  x.fillStyle = '#f6f3ef'
  x.fillRect(0, 0, W, Hh)
  x.fillStyle = '#001636'
  x.fillRect(0, 0, W, 54)
  x.fillStyle = '#FFBD59'
  x.fillRect(28, 20, 150, 14)
  x.fillStyle = '#c7d3e8'
  x.fillRect(36, Hh - 40, 250, 4)
  x.fillRect(36, 80, 4, Hh - 120)
  x.strokeStyle = '#FF5E01'
  x.lineWidth = 7
  x.lineJoin = 'round'
  x.beginPath()
  const pts = [[48, Hh - 60], [100, Hh - 85], [150, Hh - 78], [200, Hh - 130], [250, Hh - 150], [282, 100]]
  pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)))
  x.stroke()
  const cx = 400
  const cy = Hh / 2 + 22
  const r = 70
  const parts = [[0.46, '#114DA8'], [0.3, '#FFBD59'], [0.24, '#22b066']]
  let debut = -Math.PI / 2
  for (const [p, couleur] of parts) {
    x.fillStyle = couleur
    x.beginPath()
    x.moveTo(cx, cy)
    x.arc(cx, cy, r, debut, debut + p * Math.PI * 2)
    x.fill()
    debut += p * Math.PI * 2
  }
  x.fillStyle = '#f6f3ef'
  x.beginPath()
  x.arc(cx, cy, 30, 0, Math.PI * 2)
  x.fill()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  const g = new THREE.Group()
  g.add(boite(l + 0.12, h + 0.12, 0.06, 0.02, '#1b1c22'))
  g.add(a(aplat(l, h, new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.45 })), 0, 0, 0.035))
  return g
}

/** Vertical wooden slats behind the stage, drawn on one panel. */
function lattes(l, h) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const x = c.getContext('2d')
  x.fillStyle = '#b07f55'
  x.fillRect(0, 0, 512, 256)
  for (let i = 0; i < 32; i++) {
    x.fillStyle = i % 3 ? 'rgba(60,30,10,0.10)' : 'rgba(255,240,220,0.08)'
    x.fillRect(i * 16, 0, 11, 256)
    x.fillStyle = 'rgba(40,20,8,0.55)'
    x.fillRect(i * 16 + 11, 0, 5, 256)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  t.repeat.set(l / 4, 1)
  return aplat(l, h, new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }))
}

/** The lectern, at the height of the city's people, with its gooseneck microphone. */
function lutrin() {
  const g = new THREE.Group()
  g.add(a(boite(0.56, 0.6, 0.36, 0.04, '#1f2a44'), 0, 0.3, 0))
  g.add(a(boite(0.4, 0.05, 0.03, 0.01, '#FFBD59'), 0, 0.46, 0.185))
  const plateau = boite(0.64, 0.04, 0.42, 0.02, '#2b3550')
  plateau.rotation.x = 0.3
  a(plateau, 0, 0.64, 0.0)
  g.add(plateau)
  const col = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.18, 0.64, -0.12), new THREE.Vector3(0.2, 0.86, -0.08), new THREE.Vector3(0.12, 0.9, 0.08))
  g.add(maille(new THREE.TubeGeometry(col, 8, 0.012, 6), '#1b1c22'))
  const tete = cylindre(0.025, 0.02, 0.07, '#1b1c22', 8)
  tete.rotation.x = Math.PI / 2 - 0.4
  g.add(a(tete, 0.11, 0.89, 0.11))
  return g
}

/** A hall seat facing +z: a padded seat, a tall back, one foot. */
function fauteuil() {
  const g = new THREE.Group()
  g.add(a(boite(0.5, 0.08, 0.42, 0.04, FAUTEUIL), 0, ASSISE - 0.04, 0))
  g.add(a(boite(0.5, 0.52, 0.08, 0.04, FAUTEUIL), 0, ASSISE + 0.24, -0.24))
  g.add(a(boite(0.08, ASSISE - 0.08, 0.3, 0.02, '#2b2f3a'), 0, (ASSISE - 0.08) / 2, -0.05))
  return g
}

/**
 * Places: `orateur` (behind the lectern, facing the room), `moderatrice` (on a stool at the
 * side of the stage), `public1` to `public16` (four rows of four, seated, facing the stage; the
 * seats at the ends of the rows stay empty).
 */
export function auditorium(scene) {
  fond(scene, '#14102a', '#05030f')
  scene.add(piece({ l: L, p: P, h: H, mur: MUR, soubassement: 0, sol: new THREE.MeshStandardMaterial({ color: MOQUETTE, roughness: 0.95 }) }))
  // The open sides seen from inside: the back of the hall with its doors and exit lights.
  const fondSalle = murVu(L, H, MUR, { plinthe: '#1f2a44' })
  fondSalle.rotation.y = Math.PI
  a(fondSalle, 0, 0, P / 2)
  scene.add(fondSalle)
  for (const x of [-2.6, 2.6]) {
    const porte = aplat(1.3, 2.2, '#6b4632')
    porte.rotation.y = Math.PI
    a(porte, x, 1.1, P / 2 - 0.03)
    const sortie = aplat(0.42, 0.18, mat('#22b066', { emissive: '#22b066', emissiveIntensity: 0.8 }))
    sortie.rotation.y = Math.PI
    a(sortie, x, 2.5, P / 2 - 0.03)
    scene.add(porte, sortie)
  }
  const cote = murVu(P, H, MUR, { plinthe: '#1f2a44' })
  cote.rotation.y = -Math.PI / 2
  a(cote, L / 2, 0, 0)
  scene.add(cote)
  for (const z of [-1.5, 2.0]) {
    const ap = applique()
    ap.rotation.y = Math.PI / 2
    scene.add(a(ap, -L / 2 + 0.02, 2.4, z))
    const ap2 = applique()
    ap2.rotation.y = -Math.PI / 2
    scene.add(a(ap2, L / 2 - 0.02, 2.4, z))
  }

  // The stage across the front of the hall, its wooden wall and the screen.
  const zScene = -P / 2 + 1.2
  scene.add(a(boite(L, SCENE, 2.4, 0.03, '#1f2a44'), 0, SCENE / 2, zScene))
  const plancher = maille(new THREE.BoxGeometry(L - 0.1, 0.04, 2.36), new THREE.MeshStandardMaterial({ map: parquet(BOIS, [4, 1]), roughness: 0.55 }))
  a(plancher, 0, SCENE + 0.0, zScene)
  scene.add(plancher)
  for (let i = 0; i < 2; i++) scene.add(a(boite(0.9, SCENE - i * 0.22, 0.32, 0.02, '#1f2a44'), -L / 2 + 1.4, (SCENE - i * 0.22) / 2, zScene + 1.36 + i * 0.3))
  const nez = boite(L, 0.04, 0.04, 0.01, mat('#fff2c4', { emissive: '#ffd66b', emissiveIntensity: 0.6 }))
  scene.add(a(nez, 0, SCENE - 0.05, zScene + 1.21))
  scene.add(a(lattes(L, H - SCENE), 0, SCENE + (H - SCENE) / 2, -P / 2 + 0.01))
  const ecran = diapositive(3.4, 1.9)
  a(ecran, -0.35, 2.55, -P / 2 + 0.08)
  scene.add(ecran)

  // The speaker behind the lectern, a spotlight on them.
  const O = { x: 1.55, z: zScene - 0.2 }
  const l = lutrin()
  a(l, O.x, SCENE, O.z + 0.42)
  l.rotation.y = -0.12
  scene.add(l)
  place(scene, 'orateur', O.x, SCENE, O.z, -0.12)
  const f = faisceau(H - SCENE, 0.85)
  a(f, O.x, SCENE, O.z + 0.1)
  scene.add(f)
  // The moderator on her stool, a low table with water beside her.
  const Mo = { x: -2.55, z: zScene - 0.1 }
  const t = tabouret('#2b2f3a', '#FFBD59', 0.5)
  t.rotation.y = 0.55
  a(t, Mo.x, SCENE, Mo.z)
  scene.add(t)
  place(scene, 'moderatrice', Mo.x, SCENE + surSiege(0.5), Mo.z, 0.55, { assis: true })
  scene.add(a(cylindre(0.22, 0.22, 0.03, '#f4f1ea', 20), Mo.x - 0.65, SCENE + 0.45, Mo.z + 0.15))
  scene.add(a(cylindre(0.03, 0.03, 0.44, '#2b2f3a', 8), Mo.x - 0.65, SCENE + 0.22, Mo.z + 0.15))
  scene.add(a(verre('#e7f0f7', '#cfe6ff'), Mo.x - 0.6, SCENE + 0.465, Mo.z + 0.12))
  scene.add(a(verre('#e7f0f7', '#cfe6ff'), Mo.x - 0.72, SCENE + 0.465, Mo.z + 0.2))
  scene.add(plante(-L / 2 + 0.6, -P / 2 + 0.6, 1.4).translateY(SCENE))
  scene.add(plante(L / 2 - 0.6, -P / 2 + 0.6, 1.4).translateY(SCENE))

  // The rows, rising towards the back; six seats a row, the four in the middle taken.
  const rangs = 4
  let k = 0
  for (let r = 0; r < rangs; r++) {
    const y = r * 0.2
    const z = -1.0 + r * 1.05
    if (y > 0) scene.add(a(boite(L - 0.02, y, 1.05, 0.02, '#26334f'), 0, y / 2, z + 0.05))
    for (let i = 0; i < 6; i++) {
      const x = -2.125 + i * 0.85
      const s = fauteuil()
      s.rotation.y = Math.PI
      a(s, x, y, z)
      scene.add(s)
      if (i > 0 && i < 5) place(scene, `public${++k}`, x, y + surSiege(), z, Math.PI, { assis: true })
    }
  }

  lumiereInterieure(scene, { cle: [-6, 12, 9], etendue: 9, intensite: 2.3, ciel: '#fff1e2', sol: '#2a2230' })
  return {
    vue: 'large',
    vues: {
      large: vue([2.0, 6.2, 8.6], [-0.1, 1.1, -2.1], 50),
      // From the third row: the speaker's face at the lectern, the screen beside.
      orateur: vue([0.5, 2.15, 1.2], [O.x, SCENE + 0.95, O.z], 34),
      // From behind the lectern: the faces of the rows.
      public: vue([1.8, SCENE + 2.4, O.z - 0.7], [-0.1, 0.8, 0.7], 54),
    },
  }
}
