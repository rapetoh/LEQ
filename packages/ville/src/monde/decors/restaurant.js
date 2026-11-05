// The restaurant: a warm bistro dining room. The person dines at a table for four at the front,
// the waiter comes to it, the owner keeps the zinc bar at the back, regulars at the small tables.
import * as THREE from 'three'
import { a, boite, cylindre, mat, sphere } from '../kit.js'
import { carrelage, fenetreMurGauche, fond, piece, plante } from '../interieur.js'
import { verre } from '../mobilier.js'
import { lumiereInterieure, place, vue } from './commun.js'
import { aplat, applique, chaiseBasse, murVu, surSiege } from './amenagement.js'

const L = 7.0
const P = 9.5
const H = 3.4
const TABLE = 0.56
const BOIS = '#5e3a26'
const CANNAGE = '#d9b98a'
const NAPPE = '#fbf8f2'
const ZINC = mat('#b9bec7', { roughness: 0.32, metalness: 0.55 })
const LAITON = mat('#c9a14a', { roughness: 0.3, metalness: 0.5 })

function assiette(x, z) {
  return a(cylindre(0.11, 0.09, 0.016, '#ffffff', 20), x, TABLE + 0.008, z)
}

/** A square table under a white cloth: the chairs at its four sides, plates, glasses, a candle. */
function tablePourQuatre() {
  const g = new THREE.Group()
  g.add(a(boite(0.92, 0.1, 0.92, 0.03, NAPPE), 0, TABLE - 0.05, 0))
  g.add(a(boite(0.5, 0.012, 0.92, 0.004, '#a8323a'), 0, TABLE + 0.006, 0))
  g.add(a(cylindre(0.05, 0.05, TABLE - 0.1, BOIS, 10), 0, (TABLE - 0.1) / 2, 0))
  g.add(a(cylindre(0.24, 0.26, 0.03, BOIS, 16), 0, 0.015, 0))
  for (const [x, z] of [[0, 0.3], [0, -0.3], [-0.3, 0], [0.3, 0]]) g.add(assiette(x, z))
  for (const [x, z] of [[0.17, 0.17], [-0.17, -0.17], [-0.17, 0.17], [0.17, -0.17]]) g.add(a(verre('#e7f0f7', '#8a1f2a'), x, TABLE, z))
  // The bottle and the candle in the middle.
  g.add(a(cylindre(0.045, 0.05, 0.2, mat('#2f4a2a', { roughness: 0.25 }), 12), -0.08, TABLE + 0.1, -0.06))
  g.add(a(cylindre(0.016, 0.02, 0.08, mat('#2f4a2a', { roughness: 0.25 }), 8), -0.08, TABLE + 0.24, -0.06))
  g.add(a(cylindre(0.025, 0.025, 0.1, '#fbf6ec', 10), 0.1, TABLE + 0.05, 0.08))
  const flamme = sphere(0.02, mat('#ffd66b', { emissive: '#ffb33b', emissiveIntensity: 1.4 }), 8)
  flamme.scale.y = 1.6
  flamme.castShadow = false
  g.add(a(flamme, 0.1, TABLE + 0.125, 0.08))
  return g
}

/** A small round bistro table, marble on a cast-iron foot, set for two. */
function gueridon() {
  const g = new THREE.Group()
  g.add(a(cylindre(0.36, 0.36, 0.04, '#f2eee6', 24), 0, TABLE - 0.02, 0))
  g.add(a(cylindre(0.035, 0.035, TABLE - 0.04, '#1f2128', 8), 0, (TABLE - 0.04) / 2, 0))
  g.add(a(cylindre(0.2, 0.22, 0.03, '#1f2128', 14), 0, 0.015, 0))
  for (const x of [-0.18, 0.18]) {
    g.add(a(cylindre(0.09, 0.075, 0.014, '#ffffff', 16), x, TABLE + 0.007, 0))
    g.add(a(verre('#e7f0f7', '#f4d35e'), x * 0.5, TABLE, 0.16))
  }
  return g
}

/** The menu board: chalk lines on slate in a wooden frame (no words: the room speaks by itself). */
function ardoise(l = 1.1, h = 1.4) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = Math.round((256 * h) / l)
  const x = c.getContext('2d')
  x.fillStyle = '#23272b'
  x.fillRect(0, 0, c.width, c.height)
  x.strokeStyle = 'rgba(245,240,230,0.85)'
  x.lineCap = 'round'
  x.lineWidth = 5
  x.beginPath()
  x.moveTo(60, 34)
  x.bezierCurveTo(100, 20, 150, 46, 196, 30)
  x.stroke()
  x.lineWidth = 3
  for (let i = 0; i < 6; i++) {
    const y = 80 + i * ((c.height - 110) / 6)
    const long = 110 + ((i * 37) % 4) * 18
    x.beginPath()
    x.moveTo(28, y)
    for (let k = 0; k <= 8; k++) x.lineTo(28 + (k * long) / 8, y + (k % 2 ? -4 : 3))
    x.stroke()
    x.beginPath()
    x.arc(214, y, 8, 0, Math.PI * 2)
    x.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  const g = new THREE.Group()
  g.add(boite(l + 0.12, h + 0.12, 0.05, 0.02, BOIS))
  g.add(a(aplat(l, h, new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })), 0, 0, 0.03))
  return g
}

/** The zinc bar along the back wall, its stools, and the shelves of bottles behind. */
function bar(l = 3.2) {
  const g = new THREE.Group()
  const hc = 0.66
  g.add(a(boite(l, hc - 0.04, 0.56, 0.03, '#6e3b26'), 0, (hc - 0.04) / 2, 0))
  for (let i = 0; i < 4; i++) g.add(a(boite(l / 4 - 0.16, hc - 0.24, 0.02, 0.01, '#8a5236'), -l / 2 + l / 8 + (i * l) / 4, hc / 2 - 0.02, 0.285))
  g.add(a(boite(l + 0.1, 0.05, 0.68, 0.02, ZINC), 0, hc - 0.02, 0.04))
  const rampe = cylindre(0.02, 0.02, l, LAITON, 8)
  rampe.rotation.z = Math.PI / 2
  g.add(a(rampe, 0, 0.12, 0.38))
  // The coffee machine and the tap on the counter.
  g.add(a(boite(0.5, 0.36, 0.34, 0.06, '#c0392b'), l / 2 - 0.45, hc + 0.18, -0.05))
  g.add(a(boite(0.44, 0.06, 0.3, 0.02, ZINC), l / 2 - 0.45, hc + 0.39, -0.05))
  g.add(a(cylindre(0.035, 0.035, 0.12, ZINC, 10), l / 2 - 0.55, hc + 0.06, 0.16))
  g.add(a(cylindre(0.03, 0.03, 0.34, LAITON, 10), -l / 2 + 0.6, hc + 0.17, 0.0))
  g.add(a(boite(0.05, 0.16, 0.05, 0.02, '#1f2128'), -l / 2 + 0.6, hc + 0.42, 0.04))
  // Glasses upside down on a tray.
  for (let i = 0; i < 3; i++) g.add(a(verre(), -0.3 + i * 0.12, hc, 0.05))
  return g
}

function etageres(l = 3.0) {
  const g = new THREE.Group()
  // The mirror behind the bottles.
  g.add(a(boite(l + 0.16, 1.16, 0.04, 0.02, LAITON), 0, 1.45, 0))
  g.add(a(boite(l, 1.0, 0.03, 0.01, mat('#cfdbe0', { roughness: 0.12, metalness: 0.4 })), 0, 1.45, 0.02))
  const couleurs = ['#2f4a2a', '#7a2e2e', '#c78a2f', '#e7f0f7', '#2f4a2a', '#c78a2f', '#7a2e2e', '#3b5a7a']
  for (const [k, y] of [[0, 0.98], [1, 1.5]]) {
    g.add(a(boite(l, 0.04, 0.22, 0.01, '#6e3b26'), 0, y, 0.12))
    for (let i = 0; i < 6; i++) {
      const c = couleurs[(i + k * 3) % couleurs.length]
      const m = mat(c, { roughness: 0.22, transparent: c === '#e7f0f7', opacity: 0.7 })
      const x = -l / 2 + 0.3 + i * ((l - 0.6) / 5) + (k ? 0.12 : 0)
      const hb = 0.2 + ((i + k) % 3) * 0.04
      g.add(a(cylindre(0.045, 0.05, hb, m, 10), x, y + 0.02 + hb / 2, 0.12))
      g.add(a(cylindre(0.015, 0.02, 0.09, m, 6), x, y + 0.02 + hb + 0.045, 0.12))
    }
  }
  return g
}

/**
 * Places: `convive` (the person, back to the room's front) and `face` across the table for four,
 * `voisin_gauche` and `voisin_droite` at its ends (on the left and the right of `convive`), all
 * seated; `serveur` standing by the table; `patron` behind the bar; `client1` to `client6` at the
 * small tables.
 */
export function restaurant(scene) {
  fond(scene, '#3a2420', '#160c0a')
  scene.add(piece({ l: L, p: P, h: H, mur: '#f0d6b0', boiserie: '#7a2e2e', soubassement: 1.05, sol: new THREE.MeshStandardMaterial({ map: carrelage('#f1e8d8', '#d6a487', [14, 19]), roughness: 0.6 }) }))
  for (const z of [-1.4, 1.9]) {
    scene.add(fenetreMurGauche(z, 1.85, 1.2, 1.7, -L / 2))
    // A café curtain over the lower half.
    scene.add(a(boite(0.04, 0.7, 1.24, 0.02, '#a8323a'), -L / 2 + 0.16, 1.35, z))
    scene.add(a(cylindre(0.015, 0.015, 1.4, LAITON, 6), -L / 2 + 0.17, 1.72, z).rotateX(Math.PI / 2))
  }
  // The two open sides, seen only from inside: the front with its door and the street's light,
  // the right with frames.
  const devant = murVu(L, H, '#f0d6b0', { soubassement: 1.05, boiserie: '#7a2e2e' })
  devant.rotation.y = Math.PI
  a(devant, 0, 0, P / 2)
  scene.add(devant)
  const jour = mat('#cfe6ff', { emissive: '#bfdcff', emissiveIntensity: 0.6, roughness: 0.2 })
  for (const [x, l] of [[-1.6, 2.4], [1.9, 1.1]]) {
    const vitrine = aplat(l, x < 0 ? 1.6 : 2.3, jour)
    vitrine.rotation.y = Math.PI
    a(vitrine, x, x < 0 ? 1.9 : 1.2, P / 2 - 0.03)
    scene.add(vitrine)
  }
  const droite = murVu(P, H, '#f0d6b0', { soubassement: 1.05, boiserie: '#7a2e2e' })
  droite.rotation.y = -Math.PI / 2
  a(droite, L / 2, 0, 0)
  scene.add(droite)
  for (const [z, c] of [[-0.6, '#3b5a7a'], [1.2, '#c78a2f']]) {
    const cadre = aplat(0.8, 1.0, LAITON)
    cadre.rotation.y = -Math.PI / 2
    a(cadre, L / 2 - 0.03, 2.05, z)
    const toile = aplat(0.66, 0.86, c)
    toile.rotation.y = -Math.PI / 2
    a(toile, L / 2 - 0.04, 2.05, z)
    scene.add(cadre, toile)
  }

  // The bar at the back on the right, the owner behind it, the bottles on the wall.
  const comptoir = bar(3.2)
  a(comptoir, 1.05, 0, -P / 2 + 1.25)
  scene.add(comptoir)
  const bouteilles = etageres(3.0)
  a(bouteilles, 1.05, 0, -P / 2 + 0.03)
  scene.add(bouteilles)
  place(scene, 'patron', 0.75, 0, -P / 2 + 0.62, 0)
  for (const x of [-0.05, 0.85, 1.75]) {
    const t = new THREE.Group()
    t.add(a(cylindre(0.17, 0.17, 0.05, CANNAGE, 16), 0, 0.42, 0))
    t.add(a(cylindre(0.025, 0.025, 0.4, '#1f2128', 8), 0, 0.2, 0))
    t.add(a(cylindre(0.15, 0.17, 0.03, '#1f2128', 14), 0, 0.015, 0))
    a(t, x, 0, -P / 2 + 1.95)
    scene.add(t)
  }
  // The menu on the slate, wall lamps on the panelling.
  const menu = ardoise(1.0, 1.25)
  a(menu, -2.3, 2.05, -P / 2 + 0.05)
  scene.add(menu)
  for (const x of [-1.3, 2.95]) scene.add(a(applique(), x, 2.15, -P / 2 + 0.02))
  for (const z of [0.25, 3.4]) {
    const ap = applique()
    ap.rotation.y = Math.PI / 2
    scene.add(a(ap, -L / 2 + 0.02, 2.15, z))
  }

  // The table for four at the front. `convive` has the room's front at their back.
  const M = { x: -0.15, z: 2.1 }
  const d = 0.72
  const tq = tablePourQuatre()
  a(tq, M.x, 0, M.z)
  scene.add(tq)
  const autour = [
    ['convive', 0, d, Math.PI],
    ['face', 0, -d, 0],
    ['voisin_gauche', -d, 0, Math.PI / 2 - 0.2],
    ['voisin_droite', d, 0, -Math.PI / 2 + 0.2],
  ]
  for (const [nom, dx, dz, cap] of autour) {
    const c = chaiseBasse(CANNAGE, BOIS)
    c.rotation.y = cap
    a(c, M.x + dx, 0, M.z + dz)
    scene.add(c)
    place(scene, nom, M.x + dx, surSiege(), M.z + dz, cap, { assis: true })
  }
  // The waiter, standing at the table's corner, turned to the person.
  const S = { x: M.x + 1.5, z: M.z - 0.4 }
  const capServeur = Math.atan2(M.x - S.x, M.z + d - S.z)
  place(scene, 'serveur', S.x, 0, S.z, capServeur)

  // Three small tables for the regulars, two at each, facing each other.
  const gueridons = [
    { x: -2.15, z: -2.2 },
    { x: 1.75, z: -1.3 },
    { x: -1.75, z: 0.3 },
  ]
  gueridons.forEach((t, i) => {
    scene.add(a(gueridon(), t.x, 0, t.z))
    for (const [k, cote] of [[0, -1], [1, 1]]) {
      const x = t.x + cote * 0.62
      const cap = (-cote * Math.PI) / 2
      const c = chaiseBasse(CANNAGE, BOIS)
      c.rotation.y = cap
      a(c, x, 0, t.z)
      scene.add(c)
      place(scene, `client${i * 2 + k + 1}`, x, surSiege(), t.z, cap, { assis: true })
    }
  })
  scene.add(plante(-L / 2 + 0.55, -P / 2 + 0.55, 1.35))
  scene.add(plante(L / 2 - 0.55, 3.9, 1.25))

  lumiereInterieure(scene, { cle: [-8, 11, 7], etendue: 8, intensite: 2.4, ciel: '#ffe9cf', sol: '#3a2a22' })
  return {
    vue: 'large',
    vues: {
      large: vue([1.4, 7.6, 10.0], [0, 0.6, -0.5], 56),
      // Over the person's shoulder: the three faces around the table, the room behind them.
      table: vue([M.x + 0.2, 3.5, M.z + 3.6], [M.x, 1.0, M.z - 0.4], 54),
      serveur: vue([M.x + 0.95, 2.45, M.z + 2.75], [S.x, 1.0, S.z], 38),
    },
  }
}
