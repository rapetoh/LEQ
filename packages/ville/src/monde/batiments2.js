// The seven places that grow the city from five to twelve: town hall, university, theatre,
// office tower, party hall, market and the park's bandstand with its soapbox. Same kit, same
// rules as ville.js: each building faces +z locally and sits on y = 0.
import * as THREE from 'three'
import { a, boite, cylindre, mat, maille, sphere } from './kit.js'
import { C, balcon, enseigne, fenetre, hasard, lampadaire, mansarde, store } from './batiments.js'

function drapeauFr(x, y, z, rot = -0.35) {
  const g = new THREE.Group()
  g.add(a(cylindre(0.03, 0.03, 1.4, C.fer, 8), 0, 0.7, 0))
  const d = new THREE.Group()
  ;['#1f4ea8', '#fbfbf8', '#e33b3b'].forEach((c, i) => d.add(a(boite(0.26, 0.5, 0.02, 0.005, c), i * 0.26 + 0.13, 0, 0)))
  a(d, 0.02, 1.15, 0)
  d.rotation.y = rot
  g.add(d)
  return a(g, x, y, z)
}

/** The town hall: stone, a clock belfry, flags on the balcony, the motto over the door. */
export function mairie() {
  const g = new THREE.Group()
  const L = 6.4
  const P = 4.2
  const H = 3.9
  g.add(a(boite(L + 0.4, 0.4, P + 0.4, 0.06, C.pierreOmbre), 0, 0.2, 0))
  g.add(a(boite(L, H, P, 0.06, '#f3e6cc'), 0, 0.4 + H / 2, 0))
  // Central forward bay.
  g.add(a(boite(2.4, H + 0.3, 0.5, 0.05, '#efe0c2'), 0, 0.4 + (H + 0.3) / 2, P / 2 + 0.2))
  for (let i = 0; i < 3; i++) g.add(a(boite(2.6 - i * 0.2, 0.14, 0.36, 0.03, C.pierre), 0, 0.07 + i * 0.13, P / 2 + 0.75 - i * 0.3))
  g.add(a(boite(1.0, 1.7, 0.1, 0.04, '#1f3e73'), 0, 1.25, P / 2 + 0.46))
  const devise = enseigne('LIBERTÉ ÉGALITÉ FRATERNITÉ', 2.2, 0.2, { fond: '#efe0c2', encre: '#6a5638', taille: 64 })
  a(devise, 0, 2.3, P / 2 + 0.46)
  g.add(devise)
  const b = balcon(2.0)
  a(b, 0, 2.55, P / 2 + 0.45)
  g.add(b)
  for (const x of [-0.55, 0.55]) {
    const fe = fenetre(0.5, 0.95, { appui: false })
    a(fe, x, 3.2, P / 2 + 0.46)
    g.add(fe)
  }
  g.add(drapeauFr(-0.95, 2.7, P / 2 + 0.75, -0.6))
  g.add(drapeauFr(0.75, 2.7, P / 2 + 0.75, -0.2))
  const nom = enseigne('MAIRIE', 2.0, 0.4, { fond: '#efe0c2', encre: '#5b4a35', taille: 300 })
  a(nom, 0, 4.05, P / 2 + 0.46)
  g.add(nom)
  // Wings: two rows of tall windows.
  for (const x of [-2.5, -1.75, 1.75, 2.5]) {
    for (const y of [1.45, 3.05]) {
      const fe = fenetre(0.48, 0.95, { volets: null })
      a(fe, x, y, P / 2 + 0.02)
      g.add(fe)
    }
  }
  const toit = mansarde(L, P, 1.0, C.zinc)
  a(toit, 0, 0.4 + H, 0)
  g.add(toit)
  // The belfry with its clock.
  g.add(a(boite(1.3, 1.3, 1.3, 0.05, '#efe0c2'), 0, 0.4 + H + 1.3, 0.6))
  const cadran = cylindre(0.42, 0.42, 0.06, '#fbf8f2', 32)
  cadran.rotation.x = Math.PI / 2
  a(cadran, 0, 0.4 + H + 1.35, 1.27)
  g.add(cadran)
  g.add(a(boite(0.04, 0.3, 0.04, 0.01, C.nuit), 0, 0.4 + H + 1.47, 1.31))
  const aiguille = boite(0.22, 0.04, 0.04, 0.01, C.nuit)
  aiguille.rotation.z = 0.5
  a(aiguille, 0.08, 0.4 + H + 1.38, 1.31)
  g.add(aiguille)
  const dome = maille(new THREE.ConeGeometry(0.95, 1.1, 4), mat(C.zinc, { roughness: 0.5 }))
  dome.rotation.y = Math.PI / 4
  a(dome, 0, 0.4 + H + 2.5, 0.6)
  g.add(dome)
  g.add(a(sphere(0.08, mat(C.or, { metalness: 0.4, roughness: 0.35 }), 12), 0, 0.4 + H + 3.1, 0.6))
  return g
}

/** The university: warm brick, a stone portico with pilasters, a wide stair. */
export function fac() {
  const g = new THREE.Group()
  const L = 6.0
  const P = 4.4
  const H = 4.2
  g.add(a(boite(L, H, P, 0.06, '#d98a6c'), 0, H / 2, 0))
  g.add(a(boite(L + 0.08, 0.5, P + 0.08, 0.04, '#c97a5d'), 0, 0.25, 0))
  // Stone portico.
  g.add(a(boite(3.0, 3.3, 0.35, 0.05, C.pierre), 0, 1.65, P / 2 + 0.15))
  for (const x of [-1.2, -0.4, 0.4, 1.2]) g.add(a(boite(0.26, 2.9, 0.16, 0.04, C.cadre), x, 1.55, P / 2 + 0.38))
  g.add(a(boite(3.2, 0.32, 0.5, 0.05, C.pierre), 0, 3.2, P / 2 + 0.25))
  for (let i = 0; i < 3; i++) g.add(a(boite(3.2 - i * 0.2, 0.14, 0.4, 0.03, C.pierre), 0, 0.07 + i * 0.13, P / 2 + 0.85 - i * 0.32))
  g.add(a(boite(0.62, 1.5, 0.1, 0.04, C.bois), 0, 1.1, P / 2 + 0.36))
  const nom = enseigne('UNIVERSITÉ', 2.9, 0.3, { fond: C.pierre, encre: '#5b4a35', taille: 170 })
  a(nom, 0, 3.2, P / 2 + 0.51)
  g.add(nom)
  // Arched windows read as tall panes with a white head.
  for (const x of [-2.4, -1.85, 1.85, 2.4]) {
    for (const y of [1.4, 3.0]) {
      const fe = fenetre(0.38, 0.95, { appui: true })
      a(fe, x, y, P / 2 + 0.02)
      g.add(fe)
    }
  }
  g.add(a(boite(L + 0.3, 0.22, P + 0.3, 0.05, C.pierre), 0, H + 0.1, 0))
  const toit = mansarde(L - 0.2, P - 0.2, 0.9, '#b8644a')
  a(toit, 0, H + 0.2, 0)
  g.add(toit)
  // A small dome over the hall.
  const dome = maille(new THREE.SphereGeometry(0.75, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#7fa38f', { roughness: 0.5 }))
  a(dome, 0, H + 1.05, -0.3)
  g.add(dome)
  return g
}

/** The theatre: deep red, gold trim, a marquee of bulbs around its name, posters. */
export function theatre() {
  const g = new THREE.Group()
  const L = 5.2
  const P = 4.2
  const H = 4.6
  const rouge = '#a8323a'
  g.add(a(boite(L, H, P, 0.06, rouge), 0, H / 2, 0))
  g.add(a(boite(L + 0.1, 0.3, P + 0.1, 0.05, C.or), 0, H + 0.05, 0))
  g.add(a(boite(L - 0.6, 0.9, P - 0.6, 0.06, '#8f2a31'), 0, H + 0.6, 0))
  // The marquee.
  g.add(a(boite(3.4, 0.9, 0.5, 0.06, C.nuit), 0, 2.6, P / 2 + 0.25))
  const nom = enseigne('THÉÂTRE', 3.0, 0.5, { fond: C.nuit, encre: C.or, taille: 210 })
  a(nom, 0, 2.6, P / 2 + 0.51)
  g.add(nom)
  const ampoule = mat('#fff2c4', { emissive: '#ffd66b', emissiveIntensity: 0.9 })
  for (let i = 0; i <= 12; i++) {
    for (const y of [2.18, 3.02]) g.add(a(sphere(0.045, ampoule, 8), -1.62 + (i * 3.24) / 12, y, P / 2 + 0.52))
  }
  for (const y of [2.39, 2.6, 2.81]) for (const x of [-1.66, 1.66]) g.add(a(sphere(0.045, ampoule, 8), x, y, P / 2 + 0.52))
  // Doors and posters.
  for (const x of [-0.7, 0.7]) g.add(a(boite(0.9, 1.6, 0.1, 0.04, C.or), x, 0.8, P / 2 + 0.03))
  for (const x of [-0.7, 0.7]) g.add(a(boite(0.7, 1.4, 0.12, 0.03, '#5a1a20'), x, 0.8, P / 2 + 0.05))
  const affiches = ['#FFBD59', '#86c3ec', '#f2c9b8']
  ;[-2.05, 2.05].forEach((x, i) => {
    g.add(a(boite(0.7, 1.0, 0.06, 0.02, C.or), x, 1.1, P / 2 + 0.03))
    g.add(a(boite(0.6, 0.9, 0.07, 0.02, affiches[i]), x, 1.1, P / 2 + 0.05))
  })
  // Upper windows with gold frames.
  for (const x of [-1.6, 0, 1.6]) {
    const fe = fenetre(0.7, 0.8, { cadre: C.or, appui: false })
    a(fe, x, 3.8, P / 2 + 0.02)
    g.add(fe)
  }
  return g
}

/** The office tower: blue glass, white slabs, a lobby with the company's name. */
export function bureau() {
  const g = new THREE.Group()
  const L = 4.6
  const P = 4.2
  const etages = 7
  const hE = 0.95
  const verre = mat('#6f9fd8', { roughness: 0.1, metalness: 0.3 })
  g.add(a(boite(L, 1.3, P, 0.04, '#e9edf3'), 0, 0.65, 0))
  g.add(a(boite(L - 0.4, 1.0, 0.1, 0.03, mat('#20324f', { roughness: 0.2 })), 0, 0.6, P / 2 + 0.02))
  const nom = enseigne('BUREAUX', 2.2, 0.36, { fond: C.nuit, encre: '#ffffff', taille: 190 })
  a(nom, 0, 0.6, P / 2 + 0.08)
  g.add(nom)
  for (let e = 0; e < etages; e++) {
    const y = 1.3 + e * hE
    g.add(a(boite(L, hE - 0.1, P, 0.02, verre), 0, y + (hE - 0.1) / 2 + 0.05, 0))
    g.add(a(boite(L + 0.08, 0.1, P + 0.08, 0.02, '#f2f4f8'), 0, y + 0.02, 0))
  }
  for (let i = 0; i <= 4; i++) {
    g.add(a(boite(0.06, etages * hE, 0.06, 0.01, '#f2f4f8'), -L / 2 + (i * L) / 4, 1.3 + (etages * hE) / 2, P / 2 + 0.02))
    g.add(a(boite(0.06, etages * hE, 0.06, 0.01, '#f2f4f8'), L / 2 + 0.02, 1.3 + (etages * hE) / 2, -P / 2 + (i * P) / 4))
  }
  g.add(a(boite(L + 0.12, 0.18, P + 0.12, 0.03, '#f2f4f8'), 0, 1.3 + etages * hE + 0.05, 0))
  // A few lit offices.
  for (let k = 0; k < 7; k++) {
    const e = Math.floor(hasard() * etages)
    const x = -1.7 + Math.floor(hasard() * 4) * 1.15
    g.add(a(boite(0.9, 0.5, 0.04, 0.02, mat('#fff3cf', { emissive: '#ffe7a6', emissiveIntensity: 0.45 })), x, 1.3 + e * hE + 0.45, P / 2 - 0.1))
  }
  g.add(a(boite(1.2, 0.5, 0.9, 0.04, '#c9ced8'), 1.0, 1.3 + etages * hE + 0.4, -0.8))
  return g
}

/** The party hall: one wide floor, big windows, a string of lights and bunting. */
export function salleDesFetes() {
  const g = new THREE.Group()
  const L = 6.0
  const P = 4.0
  const H = 3.3
  g.add(a(boite(L, H, P, 0.06, '#f7e7c4'), 0, H / 2, 0))
  g.add(a(boite(L + 0.3, 0.25, P + 0.3, 0.06, '#e07a5f'), 0, H + 0.1, 0))
  // A low gable roof in terracotta.
  const forme = new THREE.Shape()
  forme.moveTo(-P / 2 - 0.15, 0)
  forme.lineTo(P / 2 + 0.15, 0)
  forme.lineTo(0, 1.0)
  forme.closePath()
  const geo = new THREE.ExtrudeGeometry(forme, { depth: L + 0.3, bevelEnabled: false })
  geo.translate(0, 0, -(L + 0.3) / 2)
  const toit = maille(geo, mat('#c7714d', { roughness: 0.7 }))
  toit.rotation.y = Math.PI / 2
  a(toit, 0, H + 0.22, 0)
  g.add(toit)
  for (const x of [-2.2, -1.1, 1.1, 2.2]) {
    const fe = fenetre(0.8, 1.3, { appui: true })
    a(fe, x, 1.35, P / 2 + 0.02)
    g.add(fe)
  }
  g.add(a(boite(1.1, 1.9, 0.1, 0.04, '#2f6b55'), 0, 0.95, P / 2 + 0.03))
  const nom = enseigne('SALLE DES FÊTES', 2.8, 0.34, { fond: '#f7e7c4', encre: '#a8323a', taille: 120 })
  a(nom, 0, 2.55, P / 2 + 0.04)
  g.add(nom)
  // String lights and bunting across the front.
  const ampoule = mat('#fff2c4', { emissive: '#ffd66b', emissiveIntensity: 0.9 })
  const fanions = ['#FF5E01', '#FFBD59', '#114DA8', '#22b066', '#e8463a']
  for (let i = 0; i <= 16; i++) {
    const t = i / 16
    const x = -L / 2 + t * L
    const y = 3.1 - Math.sin(t * Math.PI) * 0.28
    g.add(a(sphere(0.05, ampoule, 8), x, y + 0.12, P / 2 + 0.45))
    if (i < 16) {
      const f = maille(new THREE.ConeGeometry(0.1, 0.22, 3), fanions[i % fanions.length])
      f.rotation.x = Math.PI
      a(f, x + L / 32, y - 0.05, P / 2 + 0.45)
      g.add(f)
    }
  }
  return g
}

/** The market: four stalls under striped awnings, crates of produce, a sign on an arch. */
export function marche() {
  const g = new THREE.Group()
  const etals = [
    { x: -1.6, z: -0.9, c: ['#e8463a', '#fff6ea'], fruits: ['#e8463a', '#f28c38', '#7cc25e'] },
    { x: 1.6, z: -0.9, c: ['#22b066', '#fff6ea'], fruits: ['#7cc25e', '#f4d35e', '#a0643f'] },
    { x: -1.6, z: 1.3, c: [C.bleu, '#fff6ea'], fruits: ['#f4d35e', '#e8463a', '#c98b62'] },
    { x: 1.6, z: 1.3, c: [C.orange, '#fff6ea'], fruits: ['#7a4e8c', '#7cc25e', '#f28c38'] },
  ]
  for (const e of etals) {
    const s = new THREE.Group()
    s.add(a(boite(2.2, 0.75, 0.9, 0.04, '#b98a5e'), 0, 0.38, 0.1))
    for (const x of [-1.05, 1.05]) s.add(a(boite(0.07, 1.9, 0.07, 0.02, C.bois), x, 0.95, -0.35))
    const st = store(2.3, e.c[0], e.c[1])
    a(st, 0, 1.9, -0.75)
    s.add(st)
    e.fruits.forEach((f, i) => {
      const x0 = -0.7 + i * 0.7
      s.add(a(boite(0.6, 0.18, 0.5, 0.03, '#d8b48a'), x0, 0.84, 0.15))
      for (let k = 0; k < 6; k++) s.add(a(sphere(0.085, f, 12), x0 - 0.18 + (k % 3) * 0.18, 0.98, 0.04 + Math.floor(k / 3) * 0.2))
    })
    a(s, e.x, 0, e.z)
    g.add(s)
  }
  // The arch with the name.
  for (const x of [-2.9, 2.9]) g.add(a(cylindre(0.08, 0.08, 2.9, C.fer, 10), x, 1.45, 3.0))
  g.add(a(boite(6.0, 0.08, 0.08, 0.02, C.fer), 0, 2.9, 3.0))
  const nom = enseigne('MARCHÉ', 2.0, 0.42, { fond: C.or, encre: C.nuit, taille: 220 })
  a(nom, 0, 3.15, 3.0)
  g.add(nom)
  g.add(a(boite(2.0, 0.5, 0.06, 0.03, C.or), 0, 3.15, 2.96))
  return g
}

/** The park's bandstand, and the wooden crate people stand on to speak. */
export function kiosque() {
  const g = new THREE.Group()
  const r = 1.3
  g.add(a(cylindre(r, r + 0.1, 0.4, C.pierre, 8), 0, 0.2, 0))
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2 + Math.PI / 8
    g.add(a(cylindre(0.045, 0.045, 1.6, '#2f6b55', 8), Math.cos(t) * (r - 0.1), 1.2, Math.sin(t) * (r - 0.1)))
  }
  const toit = maille(new THREE.ConeGeometry(r + 0.25, 0.8, 8), mat('#2f6b55', { roughness: 0.55 }))
  toit.rotation.y = Math.PI / 8
  a(toit, 0, 2.4, 0)
  g.add(toit)
  g.add(a(sphere(0.09, mat(C.or, { metalness: 0.4, roughness: 0.35 }), 12), 0, 2.85, 0))
  g.add(a(cylindre(r - 0.05, r - 0.05, 0.08, '#e9dcc4', 8), 0, 0.43, 0))
  return g
}

export function caisse() {
  const g = new THREE.Group()
  g.add(a(boite(0.75, 0.42, 0.55, 0.03, '#c9955e'), 0, 0.21, 0))
  for (const y of [0.1, 0.3]) g.add(a(boite(0.77, 0.05, 0.57, 0.01, '#a87644'), 0, y, 0))
  const mot = enseigne('PARLE', 0.5, 0.12, { fond: '#c9955e', encre: '#5a3a1f', taille: 260 })
  a(mot, 0, 0.21, 0.28)
  g.add(mot)
  return g
}

export { lampadaire }

/**
 * A shop or office built only from settings, the way the admin's creator builds a new place:
 * size, floors, colours, sign, awning, shop window, and an optional lit cross (pharmacy).
 */
export function lieuKit({
  L = 4.6, P = 3.8, etages = 2, couleur = '#f4f1ea', toit = C.zinc, rezDeChaussee = '#2f6b55',
  enseigne: texteEnseigne = 'BOUTIQUE', encre = '#ffffff', fondEnseigne = '#2f6b55', auvent = null, croix = null,
} = {}) {
  const g = new THREE.Group()
  const H = 1.5 + etages * 1.1
  g.add(a(boite(L, H, P, 0.05, couleur), 0, H / 2, 0))
  g.add(a(boite(L + 0.04, 1.5, 0.18, 0.04, rezDeChaussee), 0, 0.75, P / 2 - 0.02))
  for (const x of [-L / 4 - 0.15, L / 4 + 0.15]) g.add(a(boite(L / 2 - 0.9, 1.0, 0.12, 0.03, mat(C.vitre, { roughness: 0.15, metalness: 0.1 })), x, 0.72, P / 2 + 0.06))
  g.add(a(boite(0.8, 1.3, 0.12, 0.03, mat(C.vitre, { roughness: 0.15 })), 0, 0.65, P / 2 + 0.07))
  const nom = enseigne(texteEnseigne, L - 1.0, 0.3, { fond: fondEnseigne, encre, taille: 96 })
  a(nom, 0, 1.33, P / 2 + 0.1)
  g.add(nom)
  if (auvent) {
    const s = store(L - 0.3, auvent[0], auvent[1])
    a(s, 0, 1.75, P / 2)
    g.add(s)
  }
  for (let e = 0; e < etages; e++) {
    for (const x of [-L / 3, 0, L / 3]) {
      const fe = fenetre(0.6, 0.8, { volets: e % 2 ? null : '#9bb7cf' })
      a(fe, x, 2.05 + e * 1.1, P / 2 + 0.02)
      g.add(fe)
    }
  }
  const t = mansarde(L, P, 1.0, toit)
  a(t, 0, H, 0)
  g.add(t)
  if (croix) {
    const lumiere = mat(croix, { emissive: croix, emissiveIntensity: 0.7 })
    const c = new THREE.Group()
    c.add(a(boite(0.24, 0.74, 0.12, 0.04, lumiere), 0, 0, 0))
    c.add(a(boite(0.74, 0.24, 0.12, 0.04, lumiere), 0, 0, 0))
    c.add(a(boite(0.04, 0.04, 0.4, 0.01, C.fer), 0, 0, -0.25))
    c.rotation.y = Math.PI / 2
    a(c, L / 2 + 0.45, 2.35, P / 2 - 0.25)
    g.add(c)
  }
  return g
}
