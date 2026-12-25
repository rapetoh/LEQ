// The open-air decors where a crowd gathers or walks away: the park and its crate, the market
// stall, the square for a campaign meeting. Each answers `foule`: the spots where listeners
// stand facing the speaker, and the points they come from and leave by.
import * as THREE from 'three'
import { a, boite, lumieres } from '../kit.js'
import { C, arbre, banc, fontaine, hasard, immeuble, jardiniere, lampadaire, plan, remettreHasard, store, trottoir } from '../batiments.js'
import { caisse, kiosque, mairie, marche as halles } from '../batiments2.js'
import { micro } from '../mobilier.js'
import { place, vue } from './commun.js'

/** Listeners in arcs in front of a speaker at (cx, cz), facing them. */
function arcs(cx, cz, { rangs = [2.0, 2.9, 3.8], par = [5, 7, 8], ouverture = 1.5, devant = 1 } = {}) {
  const spots = []
  rangs.forEach((r, k) => {
    const n = par[k]
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : -ouverture / 2 + (i / (n - 1)) * ouverture
      const x = cx + Math.sin(t) * r
      const z = cz + devant * Math.cos(t) * r
      spots.push({ x, z, cap: Math.atan2(cx - x, cz - z) })
    }
  })
  return spots
}

function ciel(scene, couleur = '#cfe0f5') {
  scene.background = new THREE.Color(couleur)
}

/** The park: the person on the wooden crate, the bandstand behind, passers-by in front. */
export function parc(scene) {
  remettreHasard(11)
  ciel(scene)
  scene.add(plan(80, 80, C.route, 0))
  scene.add(a(boite(16, 0.06, 14, 0.3, C.herbe), 0, 0.03, 0))
  scene.add(a(boite(1.4, 0.07, 14, 0.05, C.dalle), -3.2, 0.065, 0))
  for (const [x, z, t] of [[-6.5, -4.5, 1.2], [5.8, -4.2, 1.1], [-6.8, 3.5, 1.15], [6.4, 3.2, 1.0], [2.5, -5.6, 1.25], [-3.8, -5.8, 1.0]]) scene.add(a(arbre(0, 0, t, Math.floor(hasard() * 3)), x, 0.06, z))
  const k = kiosque()
  a(k, 3.2, 0.06, -3.6)
  scene.add(k)
  for (const [x, z] of [[-5.4, 0.6], [5.6, 0.2]]) scene.add(a(lampadaire(0, 0), x, 0.06, z))
  scene.add(banc(-4.4, -1.6, Math.PI / 2))
  scene.add(banc(4.6, 2.6, -Math.PI / 2))
  scene.add(a(caisse(), 0, 0.06, -1.0))
  place(scene, 'orateur', 0, 0.48, -1.0, 0, { echelle: 1.15 })
  lumieres(scene, { cible: new THREE.Vector3(0, 0, 0), etendue: 10, soleil: [-7, 11, 9], intensite: 2.6 })
  return {
    vue: 'large',
    vues: {
      large: vue([0.6, 4.2, 9.6], [0, 1.4, -0.6], 34),
      orateur: vue([0.3, 2.4, 3.6], [0, 1.9, -1.0], 30),
    },
    foule: {
      spots: arcs(0, -1.0),
      entrees: [{ x: -8, z: 5 }, { x: 8, z: 5 }, { x: -8, z: -2 }, { x: 8, z: -2 }, { x: 0, z: 8 }],
      echelle: 1.0,
    },
  }
}

/** The market: the person behind a stall of fruit, the market hall behind, shoppers in front. */
export function marche(scene) {
  remettreHasard(13)
  ciel(scene)
  scene.add(plan(80, 80, C.route, 0))
  scene.add(trottoir(0, -0.5, 18, 12))
  const h = halles()
  h.scale.setScalar(0.95)
  a(h, -1.5, 0.17, -4.2)
  scene.add(h)
  // The person's own stall, front and centre. The counter comes to the chest: at 0.8 the fruit
  // rose above the seller's mouth seen from the street.
  const H_ETAL = 0.62
  const etal = new THREE.Group()
  etal.add(a(boite(2.4, H_ETAL, 0.9, 0.04, '#b98a5e'), 0, H_ETAL / 2, 0))
  const s = store(2.5, C.orange, '#fff6ea')
  a(s, 0, 2.0, -0.85)
  etal.add(s)
  for (const x of [-1.15, 1.15]) etal.add(a(boite(0.07, 2.0, 0.07, 0.02, C.bois), x, 1.0, -0.4))
  const fruits = ['#e8463a', '#f28c38', '#7cc25e', '#f4d35e']
  fruits.forEach((f, i) => {
    etal.add(a(boite(0.5, 0.16, 0.5, 0.03, '#d8b48a'), -0.84 + i * 0.56, H_ETAL + 0.08, 0.12))
    for (let k = 0; k < 6; k++) etal.add(a(new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshStandardMaterial({ color: f, roughness: 0.6 })), -1.0 + i * 0.56 + (k % 3) * 0.16, H_ETAL + 0.2, 0.0 + Math.floor(k / 3) * 0.2))
  })
  a(etal, 0, 0.17, -0.2)
  scene.add(etal)
  place(scene, 'vendeur', 0, 0.17, -0.95, 0, { echelle: 1.1 })
  place(scene, 'client', 0.5, 0.17, 1.2, Math.PI - 0.2, { echelle: 1.1 })
  for (const [x, z] of [[-5.2, 1.5], [5.4, 1.2]]) scene.add(a(lampadaire(0, 0), x, 0.17, z))
  scene.add(jardiniere(-4.0, -1.8, 1.2))
  lumieres(scene, { cible: new THREE.Vector3(0, 0, 0), etendue: 10, soleil: [-7, 11, 9], intensite: 2.6 })
  return {
    vue: 'large',
    vues: {
      large: vue([0.8, 4.0, 9.2], [0, 1.3, -0.4], 34),
      client: vue([-1.2, 2.2, 3.4], [0.4, 1.4, 0.6], 34),
    },
    foule: {
      spots: arcs(0, -0.4, { rangs: [2.2, 3.1, 4.0], par: [4, 6, 7], ouverture: 1.3 }),
      entrees: [{ x: -9, z: 3 }, { x: 9, z: 3 }, { x: -9, z: 6 }, { x: 9, z: 6 }],
      echelle: 1.0,
    },
  }
}

/** The square on a campaign day: the town hall behind, a small stage with a microphone, the crowd. */
export function meeting(scene) {
  remettreHasard(17)
  ciel(scene)
  scene.add(plan(90, 90, C.route, 0))
  scene.add(a(boite(18, 0.16, 14, 0.08, C.bordure), 0, 0.08, 0))
  scene.add(a(boite(17.8, 0.04, 13.8, 0.02, C.dalle), 0, 0.17, 0))
  const m = mairie()
  m.scale.setScalar(0.9)
  a(m, 0, 0.17, -6.2)
  scene.add(m)
  for (const x of [-7.6, 7.6]) {
    const b = immeuble({ etages: 2, L: 4.2, P: 3.6, couleur: x < 0 ? '#f2c9b8' : '#dbe7f7' })
    a(b, x, 0.17, -5.6)
    scene.add(b)
  }
  scene.add(fontaine(-5.5, 2.5))
  // The stage: a low platform with a microphone and a banner.
  scene.add(a(boite(3.2, 0.4, 1.8, 0.05, '#2b3550'), 0, 0.37, -1.8))
  scene.add(a(boite(3.2, 0.12, 0.08, 0.02, C.orange), 0, 0.5, -0.88))
  const m2 = micro()
  a(m2, 0.25, 0.57, -1.35)
  scene.add(m2)
  place(scene, 'orateur', 0, 0.57, -1.8, 0, { echelle: 1.15 })
  for (const [x, z] of [[-3.0, -3.0], [3.0, -3.0]]) scene.add(a(lampadaire(0, 0), x, 0.17, z))
  lumieres(scene, { cible: new THREE.Vector3(0, 0, 0), etendue: 12, soleil: [-7, 11, 9], intensite: 2.6 })
  return {
    vue: 'large',
    vues: {
      large: vue([0.8, 5.0, 11.5], [0, 1.6, -1.2], 34),
      orateur: vue([0.3, 2.6, 2.8], [0, 2.0, -1.8], 32),
    },
    foule: {
      spots: arcs(0, -1.8, { rangs: [2.4, 3.3, 4.2, 5.1], par: [5, 7, 8, 9], ouverture: 1.4 }),
      entrees: [{ x: -10, z: 4 }, { x: 10, z: 4 }, { x: -10, z: 8 }, { x: 10, z: 8 }, { x: 0, z: 10 }],
      echelle: 1.0,
    },
  }
}
