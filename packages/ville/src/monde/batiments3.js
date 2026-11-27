// The ten places of 2026-11-05 on the map (station, restaurant, library, school, medical practice,
// bank, museum, sports ground, television studio, auditorium) and the low houses of the town's
// outer ring. Same kit and rules as batiments.js: each building faces +z locally, sits on y = 0
// and fits a 6 m block; what makes it readable is what shows from the map's 48° view.
import * as THREE from 'three'
import { a, boite, cylindre, mat, maille, seg, sphere } from './kit.js'
import { C, arbre, banc, enseigne, fenetre, hasard, jardiniere } from './batiments.js'

/** A sign in the city's panel and font, its letters sized to fit the panel. */
function panneau(texte, l, h, fond, encre) {
  const n = [...texte].length
  const taille = Math.round(Math.min((0.7 * 1024 * h) / l, (1024 * 0.88) / (0.74 * n)))
  return enseigne(texte, l, h, { fond, encre, taille })
}

/** A pitched roof over l × p, ridge along x: the two slopes and the gable walls under them. */
function toitDeuxPans(l, p, h, couleurToit, couleurMur, debord = 0.16) {
  const g = new THREE.Group()
  const forme = new THREE.Shape()
  forme.moveTo(-p / 2, 0)
  forme.lineTo(p / 2, 0)
  forme.lineTo(0, h)
  forme.closePath()
  const geo = new THREE.ExtrudeGeometry(forme, { depth: l, bevelEnabled: false })
  geo.translate(0, 0, -l / 2)
  const pignons = maille(geo, couleurMur)
  pignons.rotation.y = Math.PI / 2
  g.add(pignons)
  const long = Math.hypot(p / 2, h)
  const angle = Math.atan2(h, p / 2)
  const tuile = mat(couleurToit, { roughness: 0.6 })
  for (const s of [-1, 1]) {
    const pan = boite(l + 2 * debord, 0.1, long + debord, 0.03, tuile)
    pan.rotation.x = s * angle
    const dz = p / 4 + (Math.cos(angle) * debord) / 2 + 0.05 * Math.sin(angle)
    const dy = h / 2 - (Math.sin(angle) * debord) / 2 + 0.05 * Math.cos(angle)
    a(pan, 0, dy, s * dz)
    g.add(pan)
  }
  return g
}

/** A clock face in a gold rim, facing +z. */
function horloge(r) {
  const g = new THREE.Group()
  const bord = cylindre(r + 0.06, r + 0.06, 0.06, mat(C.or, { roughness: 0.35, metalness: 0.4 }), 32)
  bord.rotation.x = Math.PI / 2
  g.add(bord)
  const cadran = cylindre(r, r, 0.08, '#fbf8f2', 32)
  cadran.rotation.x = Math.PI / 2
  g.add(cadran)
  g.add(a(boite(0.04, r * 0.8, 0.02, 0.01, C.nuit), 0, r * 0.36, 0.05))
  const petite = boite(r * 0.6, 0.045, 0.02, 0.01, C.nuit)
  petite.rotation.z = 0.5
  a(petite, r * 0.24, r * 0.13, 0.055)
  g.add(petite)
  return g
}

/** A small French flag on its pole, leaning out from a wall that faces +z. */
function drapeau(x, y, z) {
  const g = new THREE.Group()
  const hampe = cylindre(0.025, 0.025, 1.1, C.fer, 8)
  hampe.rotation.x = 0.6
  a(hampe, 0, 0, 0.3)
  g.add(hampe)
  const d = new THREE.Group()
  ;['#1f4ea8', '#fbfbf8', '#e33b3b'].forEach((c, i) => d.add(a(boite(0.2, 0.4, 0.02, 0.005, c), i * 0.2 + 0.1, 0, 0)))
  d.rotation.y = -0.5
  a(d, 0.02, 0.28, 0.62)
  g.add(d)
  return a(g, x, y, z)
}

/** A simple window: frame and pane, with shutters when asked. */
function croisee(l, h, { cadre = C.cadre, volets = null } = {}) {
  const g = new THREE.Group()
  g.add(a(boite(l + 0.12, h + 0.12, 0.08, 0.03, cadre), 0, 0, 0))
  g.add(a(boite(l, h, 0.1, 0.02, mat(C.vitre, { roughness: 0.18, metalness: 0.1 })), 0, 0, 0.005))
  if (volets) for (const s of [-1, 1]) g.add(a(boite(l * 0.5, h + 0.04, 0.05, 0.02, volets), s * (l * 0.75 + 0.08), 0, 0.03))
  return g
}

function lumiere(couleur, intensite = 0.6) {
  return mat(couleur, { emissive: couleur, emissiveIntensity: intensite, roughness: 0.4 })
}

// ── The station ────────────────────────────────────────────────────────────────────────────

/** The station: a stone hall with its clock in the gable, a platform under a glass canopy, a train. */
export function gare() {
  const g = new THREE.Group()
  const mur = '#f1dcc0'
  const vert = '#2f6b55'
  // The hall, gable to the street.
  const L = 3.1
  const P = 3.4
  const H = 2.8
  const cx = -1.25
  const cz = -0.5
  const avant = cz + P / 2
  g.add(a(boite(L, H, P, 0.05, mur), cx, H / 2, cz))
  g.add(a(boite(L + 0.06, 0.45, P + 0.06, 0.04, C.pierreOmbre), cx, 0.23, cz))
  const toit = toitDeuxPans(P, L, 1.5, C.zinc, mur, 0.18)
  toit.rotation.y = Math.PI / 2
  a(toit, cx, H, cz)
  g.add(toit)
  // The arched glass portal and its door.
  const cadre = C.cadre
  g.add(a(boite(1.36, 1.98, 0.08, 0.03, cadre), cx, 0.99, avant + 0.02))
  const arc = cylindre(0.68, 0.68, 0.08, cadre, 32)
  arc.rotation.x = Math.PI / 2
  a(arc, cx, 1.98, avant + 0.02)
  g.add(arc)
  const vitre = mat(C.vitre, { roughness: 0.15, metalness: 0.1 })
  g.add(a(boite(1.2, 1.9, 0.1, 0.02, vitre), cx, 1.0, avant + 0.04))
  const imposte = cylindre(0.6, 0.6, 0.1, vitre, 32)
  imposte.rotation.x = Math.PI / 2
  a(imposte, cx, 1.98, avant + 0.04)
  g.add(imposte)
  g.add(a(boite(0.04, 2.5, 0.12, 0.01, cadre), cx, 1.3, avant + 0.05))
  g.add(a(boite(0.76, 1.2, 0.1, 0.03, vert), cx, 0.6, avant + 0.07))
  g.add(a(boite(0.56, 0.8, 0.11, 0.02, vitre), cx, 0.7, avant + 0.075))
  for (const x of [cx - 1.08, cx + 1.08]) {
    const f = fenetre(0.42, 0.8, { appui: false })
    a(f, x, 1.45, avant + 0.02)
    g.add(f)
  }
  const nom = panneau('GARE', 1.3, 0.34, vert, '#ffffff')
  a(nom, cx, H + 0.22, avant + 0.03)
  g.add(nom)
  const h = horloge(0.31)
  a(h, cx, H + 0.78, avant + 0.05)
  g.add(h)
  // The platform, the track and the train.
  g.add(a(boite(1.15, 0.3, 4.9, 0.04, '#e3d5bd'), 0.95, 0.15, -0.25))
  g.add(a(boite(0.07, 0.01, 4.9, 0.005, C.or), 1.45, 0.305, -0.25))
  g.add(a(boite(1.05, 0.06, 5.5, 0.02, '#c2b6a4'), 2.15, 0.03, -0.15))
  for (let i = 0; i < 7; i++) g.add(a(boite(0.85, 0.04, 0.16, 0.01, '#7a5a40'), 2.15, 0.07, -2.6 + i * 0.8))
  for (const x of [1.9, 2.4]) g.add(a(boite(0.05, 0.07, 5.5, 0.01, '#8d93a1'), x, 0.11, -0.15))
  for (const z of [-2.82, 2.5]) g.add(a(boite(0.75, 0.32, 0.14, 0.04, '#e8463a'), 2.15, 0.26, z))
  g.add(a(boite(0.6, 0.14, 2.4, 0.03, '#2b2f3a'), 2.15, 0.2, -0.95))
  g.add(a(boite(0.8, 0.85, 2.9, 0.16, C.bleu), 2.15, 0.66, -0.95))
  g.add(a(boite(0.82, 0.26, 2.5, 0.05, '#2a3f63'), 2.15, 0.82, -0.95))
  g.add(a(boite(0.82, 0.07, 2.92, 0.02, C.or), 2.15, 0.52, -0.95))
  g.add(a(boite(0.66, 0.08, 2.7, 0.04, '#dfe5ee'), 2.15, 1.1, -0.95))
  g.add(a(boite(0.6, 0.28, 0.04, 0.02, '#2a3f63'), 2.15, 0.84, 0.51))
  const b = banc(0, 0, Math.PI / 2)
  a(b, 0.9, 0.3, -1.45)
  g.add(b)
  // The canopy: green iron, glass that lets the light through.
  for (const z of [-2.2, -0.7, 0.8]) g.add(a(cylindre(0.045, 0.045, 1.95, vert, 10), 0.55, 1.28, z))
  g.add(a(boite(0.12, 0.12, 4.9, 0.03, vert), 0.55, 2.28, -0.25))
  const verriere = boite(2.5, 0.04, 5.0, 0.01, mat('#d6ecfa', { roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.5 }))
  verriere.rotation.z = -0.1
  verriere.castShadow = false
  a(verriere, 1.7, 2.32, -0.25)
  g.add(verriere)
  for (const z of [-2.7, -1.45, -0.25, 0.95, 2.2]) {
    const nervure = boite(2.55, 0.06, 0.07, 0.01, vert)
    nervure.rotation.z = -0.1
    a(nervure, 1.7, 2.35, z)
    g.add(nervure)
  }
  return g
}

// ── The restaurant ─────────────────────────────────────────────────────────────────────────

function chaise(couleur) {
  const ch = new THREE.Group()
  ch.add(a(boite(0.32, 0.05, 0.32, 0.02, couleur), 0, 0.44, 0))
  ch.add(a(boite(0.32, 0.34, 0.04, 0.02, couleur), 0, 0.64, -0.15))
  for (const x of [-0.13, 0.13]) ch.add(a(boite(0.03, 0.43, 0.28, 0.01, couleur), x, 0.22, 0))
  return ch
}

/** The restaurant: an ochre house, a burgundy shopfront lit inside, tables laid on the sidewalk. */
export function restaurant() {
  const g = new THREE.Group()
  const L = 5.0
  const P = 3.4
  const H = 3.6
  const cz = -1.1
  const avant = cz + P / 2
  const bordeaux = '#7a1f2b'
  const mur = '#f2d39b'
  g.add(a(boite(L, H, P, 0.05, mur), 0, H / 2, cz))
  g.add(a(boite(L + 0.04, 2.0, 0.16, 0.04, bordeaux), 0, 1.0, avant))
  const salle = mat('#ffe2b0', { emissive: '#ffcf8a', emissiveIntensity: 0.35, roughness: 0.3 })
  for (const x of [-1.45, 1.45]) {
    g.add(a(boite(1.5, 1.2, 0.1, 0.03, salle), x, 0.95, avant + 0.06))
    g.add(a(boite(0.04, 1.2, 0.12, 0.01, bordeaux), x, 0.95, avant + 0.07))
  }
  g.add(a(boite(0.85, 1.6, 0.1, 0.03, '#4a1520'), 0, 0.82, avant + 0.06))
  g.add(a(boite(0.6, 0.9, 0.11, 0.02, salle), 0, 1.0, avant + 0.065))
  // The awning in two reds, the upper floor with its shutters and flowers.
  const auvent = new THREE.Group()
  const toile = boite(L - 0.2, 0.05, 1.0, 0.02, '#8c2433')
  toile.rotation.x = 0.38
  a(toile, 0, 0, 0.42)
  auvent.add(toile)
  auvent.add(a(boite(L - 0.2, 0.42, 0.05, 0.02, bordeaux), 0, -0.3, 0.9))
  const nom = panneau('RESTAURANT', 3.4, 0.38, bordeaux, C.or)
  a(nom, 0, -0.3, 0.93)
  auvent.add(nom)
  a(auvent, 0, 2.25, avant)
  g.add(auvent)
  const fleurs = ['#e8463a', '#ff8fa3', '#FFBD59']
  for (const x of [-1.6, 0, 1.6]) {
    const f = croisee(0.6, 0.8, { volets: bordeaux })
    a(f, x, 2.95, avant + 0.02)
    g.add(f)
    g.add(a(boite(0.72, 0.14, 0.2, 0.03, '#7a5a40'), x, 2.45, avant + 0.1))
    for (let k = 0; k < 3; k++) g.add(a(sphere(0.08, fleurs[k], 10), x - 0.22 + k * 0.22, 2.56, avant + 0.1))
  }
  const toit = toitDeuxPans(L, P, 1.1, '#c7714d', mur)
  a(toit, 0, H, cz)
  g.add(toit)
  g.add(a(boite(0.45, 0.9, 0.45, 0.05, '#b5654a'), 1.6, H + 0.85, cz - 0.6))
  // Two tables laid in white, the menu on its slate.
  for (const x of [-1.7, 1.7]) {
    g.add(a(boite(0.7, 0.28, 0.7, 0.04, '#fbfbf8'), x, 0.6, 1.75))
    g.add(a(boite(0.76, 0.04, 0.76, 0.02, '#ffffff'), x, 0.76, 1.75))
    g.add(a(cylindre(0.035, 0.035, 0.14, '#e8463a', 8), x, 0.85, 1.75))
    for (const s of [-1, 1]) {
      const ch = chaise('#2b2f3a')
      ch.rotation.y = s * -Math.PI / 2
      a(ch, x + s * 0.58, 0, 1.75)
      g.add(ch)
    }
  }
  for (const s of [-1, 1]) {
    const ardoise = boite(0.42, 0.62, 0.04, 0.02, '#2b2f3a')
    ardoise.rotation.x = s * 0.22
    a(ardoise, 0.75, 0.31, 1.05 + s * 0.07)
    g.add(ardoise)
  }
  for (const x of [-2.15, 2.15]) {
    const j = jardiniere(0, 0, 0.6)
    a(j, x, 0, avant + 0.35)
    g.add(j)
  }
  return g
}

// ── The library ────────────────────────────────────────────────────────────────────────────

/** The library: stone, windows full of books, a glass reading-room vault, an open book on top. */
export function bibliotheque() {
  const g = new THREE.Group()
  const L = 5.2
  const P = 3.8
  const H = 3.6
  const cz = -0.8
  const avant = cz + P / 2
  const mur = '#eadfcb'
  const marine = '#24324f'
  g.add(a(boite(L, H, P, 0.05, mur), 0, H / 2, cz))
  g.add(a(boite(L + 0.06, 0.4, P + 0.06, 0.04, '#d8c9ae'), 0, 0.2, cz))
  g.add(a(boite(L + 0.24, 0.24, P + 0.24, 0.05, C.pierre), 0, H + 0.08, cz))
  // Two windows full of shelves.
  const dos = '#4a3326'
  const couvertures = ['#b8323a', marine, '#FFBD59', '#2f6b55', '#f4efe6', '#7fb3e8', '#c96f4a', '#7a4e8c']
  for (const x of [-1.55, 1.55]) {
    g.add(a(boite(1.5, 1.95, 0.08, 0.03, C.cadre), x, 1.45, avant + 0.02))
    g.add(a(boite(1.3, 1.75, 0.1, 0.02, dos), x, 1.45, avant + 0.03))
    for (const y of [0.7, 1.28, 1.86]) {
      g.add(a(boite(1.3, 0.04, 0.16, 0.01, '#7a5a40'), x, y - 0.03, avant + 0.1))
      let bx = x - 0.6
      while (bx < x + 0.56) {
        const l = 0.07 + hasard() * 0.05
        const h = 0.3 + hasard() * 0.14
        g.add(a(boite(l, h, 0.12, 0.01, couvertures[Math.floor(hasard() * couvertures.length)]), bx + l / 2, y + h / 2 - 0.01, avant + 0.11))
        bx += l + 0.012
      }
    }
  }
  g.add(a(boite(1.3, 2.25, 0.08, 0.03, C.pierre), 0, 1.12, avant + 0.02))
  g.add(a(boite(1.0, 1.95, 0.1, 0.03, marine), 0, 0.98, avant + 0.04))
  g.add(a(boite(0.03, 1.9, 0.11, 0.01, C.or), 0, 0.98, avant + 0.05))
  const nom = panneau('BIBLIOTHÈQUE', 3.4, 0.4, marine, '#ffffff')
  a(nom, 0, 2.85, avant + 0.03)
  g.add(nom)
  // The reading room's glass vault.
  const verre = mat('#b9d8f0', { roughness: 0.1, metalness: 0.2 })
  g.add(a(boite(3.8, 0.22, 2.3, 0.04, C.pierre), 0, H + 0.3, cz - 0.1))
  const voute = maille(new THREE.CylinderGeometry(1.0, 1.0, 3.6, seg(20), 1, true, 0, Math.PI), verre)
  voute.rotation.z = Math.PI / 2
  a(voute, 0, H + 0.41, cz - 0.1)
  g.add(voute)
  for (const s of [-1, 1]) {
    const fond = maille(new THREE.CircleGeometry(1.0, seg(20), 0, Math.PI), C.cadre)
    fond.rotation.y = (s * Math.PI) / 2
    a(fond, s * 1.8, H + 0.41, cz - 0.1)
    g.add(fond)
  }
  for (const x of [-1.2, 0, 1.2]) {
    const nervure = maille(new THREE.TorusGeometry(1.0, 0.035, 4, seg(16), Math.PI), C.cadre)
    nervure.rotation.y = Math.PI / 2
    a(nervure, x, H + 0.41, cz - 0.1)
    g.add(nervure)
  }
  // The open book standing on the parapet.
  const livre = new THREE.Group()
  for (const s of [-1, 1]) {
    const couverture = boite(0.72, 0.62, 0.05, 0.02, '#b8323a')
    couverture.rotation.y = s * -0.32
    a(couverture, s * 0.34, 0, -0.06)
    livre.add(couverture)
    const pages = boite(0.64, 0.55, 0.06, 0.02, '#fbf8f2')
    pages.rotation.y = s * -0.32
    a(pages, s * 0.33, 0.01, -0.02)
    livre.add(pages)
    for (const y of [0.12, 0, -0.12]) {
      const ligne = boite(0.42, 0.025, 0.02, 0.005, '#9aa6ba')
      ligne.rotation.y = s * -0.32
      a(ligne, s * 0.33, y, 0.02)
      livre.add(ligne)
    }
  }
  livre.scale.setScalar(1.35)
  a(livre, 0, H + 0.62, avant - 0.1)
  g.add(livre)
  // The reading bench, a pile of books on it.
  const bc = banc(0, 0, 0)
  a(bc, -1.7, 0, 1.75)
  g.add(bc)
  ;['#b8323a', '#FFBD59', marine].forEach((c, i) => {
    const l = boite(0.28 - i * 0.03, 0.06, 0.2, 0.01, c)
    l.rotation.y = i * 0.25
    a(l, -1.4, 0.49 + i * 0.06, 1.75)
    g.add(l)
  })
  return g
}

// ── The school ─────────────────────────────────────────────────────────────────────────────

/** The school: two floors under slate, a bell turret, a fenced playground in front. */
export function ecole() {
  const g = new THREE.Group()
  const L = 5.4
  const P = 2.6
  const H = 3.2
  const cz = -1.55
  const avant = cz + P / 2
  const mur = '#f3e7d3'
  const brique = '#c96f4a'
  g.add(a(boite(L, H, P, 0.05, mur), 0, H / 2, cz))
  g.add(a(boite(L + 0.06, 0.5, P + 0.06, 0.04, brique), 0, 0.25, cz))
  for (const x of [-L / 2, L / 2]) g.add(a(boite(0.3, H, P + 0.04, 0.03, brique), x, H / 2, cz))
  g.add(a(boite(L + 0.08, 0.14, P + 0.08, 0.03, brique), 0, 1.62, cz))
  for (const y of [1.0, 2.35]) {
    for (const x of [-1.95, -1.05, 1.05, 1.95]) {
      const f = croisee(0.55, y < 1.5 ? 0.75 : 0.8, { cadre: '#ffffff' })
      a(f, x, y, avant + 0.02)
      g.add(f)
    }
  }
  g.add(a(boite(0.9, 1.45, 0.1, 0.03, C.bleu), 0, 0.73, avant + 0.04))
  const nom = panneau('ÉCOLE', 1.5, 0.4, C.bleu, '#ffffff')
  a(nom, 0, 2.2, avant + 0.04)
  g.add(nom)
  g.add(drapeau(0.95, 2.55, avant + 0.02))
  const toit = toitDeuxPans(L, P, 1.0, C.zinc, mur)
  a(toit, 0, H, cz)
  g.add(toit)
  // The bell turret on the ridge.
  const tourelle = new THREE.Group()
  const yc = 0
  tourelle.add(a(boite(0.62, 0.3, 0.62, 0.04, '#ffffff'), 0, yc, 0))
  for (const x of [-0.24, 0.24]) for (const z of [-0.24, 0.24]) tourelle.add(a(boite(0.07, 0.6, 0.07, 0.02, '#ffffff'), x, yc + 0.45, z))
  const cloche = cylindre(0.08, 0.17, 0.24, mat(C.or, { roughness: 0.35, metalness: 0.4 }), 16)
  a(cloche, 0, yc + 0.45, 0)
  tourelle.add(cloche)
  const chapeau = maille(new THREE.ConeGeometry(0.52, 0.55, 4), mat(C.zinc, { roughness: 0.5 }))
  chapeau.rotation.y = Math.PI / 4
  a(chapeau, 0, yc + 1.02, 0)
  tourelle.add(chapeau)
  tourelle.scale.setScalar(1.35)
  a(tourelle, 0, H + 0.9, cz)
  g.add(tourelle)
  // The playground: hopscotch, a slide, a tree, a white fence with its gate.
  g.add(a(boite(5.5, 0.04, 2.75, 0.02, '#d5d8de'), 0, 0.02, 1.25))
  const marelle = ['#FFBD59', '#86c3ec', '#e8705a', '#86c06a', '#FFBD59', '#86c3ec']
  marelle.forEach((c, i) => g.add(a(boite(0.32, 0.01, 0.32, 0.005, c), -1.7 + (i === 2 || i === 3 ? (i === 2 ? -0.18 : 0.18) : 0), 0.045, 2.35 - (i < 3 ? i : i - 1) * 0.36)))
  const jaune = '#f2c14e'
  g.add(a(boite(0.5, 0.06, 0.5, 0.02, jaune), 1.55, 0.75, 0.55))
  for (const x of [1.33, 1.77]) for (const z of [0.33, 0.77]) g.add(a(boite(0.05, 0.75, 0.05, 0.01, C.bleu), x, 0.38, z))
  const toboggan = boite(0.42, 0.05, 1.1, 0.02, jaune)
  toboggan.rotation.x = 0.62
  a(toboggan, 1.55, 0.42, 1.2)
  g.add(toboggan)
  const ar = arbre(0, 0, 0.75, 1)
  a(ar, 2.15, 0.04, 1.95)
  g.add(ar)
  const blanc = '#fbf8f2'
  const cloture = (x1, z1, x2, z2) => {
    const l = Math.hypot(x2 - x1, z2 - z1)
    const n = Math.max(1, Math.round(l / 0.55))
    for (let i = 0; i <= n; i++) g.add(a(boite(0.05, 0.55, 0.05, 0.015, blanc), x1 + ((x2 - x1) * i) / n, 0.28, z1 + ((z2 - z1) * i) / n))
    for (const y of [0.22, 0.45]) {
      const rail = boite(Math.abs(x2 - x1) + 0.04, 0.04, Math.abs(z2 - z1) + 0.04, 0.01, blanc)
      a(rail, (x1 + x2) / 2, y, (z1 + z2) / 2)
      g.add(rail)
    }
  }
  cloture(-2.75, 0, -2.75, 2.7)
  cloture(2.75, 0, 2.75, 2.7)
  cloture(-2.75, 2.7, -0.6, 2.7)
  cloture(0.6, 2.7, 2.75, 2.7)
  return g
}

// ── The medical practice ───────────────────────────────────────────────────────────────────

/** The medical practice: a white house under a hipped roof, the green cross lit at the corner. */
export function cabinet() {
  const g = new THREE.Group()
  const L = 4.4
  const P = 3.4
  const H = 3.3
  const cz = -1.0
  const avant = cz + P / 2
  const mur = '#f7f5f0'
  const vert = '#22b066'
  g.add(a(boite(L, H, P, 0.05, mur), 0, H / 2, cz))
  g.add(a(boite(L + 0.06, 0.45, P + 0.06, 0.04, '#dcd8cf'), 0, 0.23, cz))
  g.add(a(boite(L + 0.24, 0.16, P + 0.24, 0.04, C.pierre), 0, H, cz))
  const pyramide = new THREE.ConeGeometry(1, 1.3, 4)
  pyramide.rotateY(Math.PI / 4)
  const toit = maille(pyramide, mat('#7f8ea8', { roughness: 0.55 }))
  toit.scale.set((L + 0.3) / Math.SQRT2, 1, (P + 0.3) / Math.SQRT2)
  a(toit, 0, H + 0.73, cz)
  g.add(toit)
  for (const x of [-1.45, 1.45]) {
    const f = croisee(0.65, 0.85, { volets: '#9bb7cf' })
    a(f, x, 1.2, avant + 0.02)
    g.add(f)
  }
  for (const x of [-1.45, 0, 1.45]) {
    const f = croisee(0.6, 0.8, { volets: '#9bb7cf' })
    a(f, x, 2.6, avant + 0.02)
    g.add(f)
  }
  g.add(a(boite(0.95, 1.7, 0.08, 0.03, '#ffffff'), 0, 0.85, avant + 0.02))
  g.add(a(boite(0.8, 1.6, 0.1, 0.03, '#5b7fa8'), 0, 0.8, avant + 0.04))
  const nom = panneau('CABINET MÉDICAL', 2.7, 0.34, '#1f7a4c', '#ffffff')
  a(nom, 0, 1.93, avant + 0.04)
  g.add(nom)
  // The green cross: lit, on its bracket, and again flat on the wall.
  const croix = (echelle) => {
    const c = new THREE.Group()
    const m = lumiere(vert, 0.75)
    c.add(a(boite(0.24 * echelle, 0.74 * echelle, 0.12, 0.04, m), 0, 0, 0))
    c.add(a(boite(0.74 * echelle, 0.24 * echelle, 0.12, 0.04, m), 0, 0, 0))
    return c
  }
  const potence = croix(1.3)
  potence.rotation.y = Math.PI / 2
  potence.add(a(boite(0.04, 0.04, 0.6, 0.01, C.fer), 0, 0, -0.5))
  a(potence, L / 2 + 0.6, 2.1, avant - 0.35)
  g.add(potence)
  const plaque = croix(0.62)
  a(plaque, -1.55, 1.93, avant + 0.06)
  g.add(plaque)
  // The front garden: two hedges and the path.
  for (const x of [-1.45, 1.45]) g.add(a(boite(1.7, 0.38, 0.38, 0.12, '#5f9e55'), x, 0.19, 2.3))
  g.add(a(boite(0.95, 0.02, 1.6, 0.01, '#e3d5bd'), 0, 0.05, 1.7))
  g.add(a(boite(4.4, 0.04, 1.5, 0.02, C.herbe), 0, 0.02, 1.45))
  return g
}

// ── The bank ───────────────────────────────────────────────────────────────────────────────

/** The bank: cool grey stone, four square pillars, its name in gold, barred windows, a cash machine. */
export function banque() {
  const g = new THREE.Group()
  const L = 5.4
  const P = 3.6
  const H = 4.0
  const cz = -1.0
  const avant = cz + P / 2
  const pierre = '#e4e6ec'
  const marine = '#24324f'
  g.add(a(boite(L, H, P, 0.05, pierre), 0, H / 2, cz))
  for (const y of [0.45, 0.9, 1.35, 1.8]) g.add(a(boite(L + 0.02, 0.04, P + 0.02, 0.01, '#c9cdd6'), 0, y, cz))
  g.add(a(boite(L + 0.3, 0.3, P + 0.3, 0.05, '#d5d8e0'), 0, H + 0.1, cz))
  // The podium, its steps, the pillars and the entablature with the name.
  g.add(a(boite(4.2, 0.45, 1.0, 0.04, '#d5d8e0'), 0, 0.23, avant + 0.5))
  for (let i = 0; i < 2; i++) g.add(a(boite(3.0 - i * 0.2, 0.15, 0.3, 0.03, '#d5d8e0'), 0, 0.075 + i * 0.15, avant + 1.15 - i * 0.25))
  for (const x of [-1.65, -0.55, 0.55, 1.65]) {
    g.add(a(boite(0.32, 2.55, 0.32, 0.03, '#f0f1f4'), x, 0.45 + 1.28, avant + 0.62))
    g.add(a(boite(0.44, 0.12, 0.44, 0.03, '#d5d8e0'), x, 0.51, avant + 0.62))
    g.add(a(boite(0.44, 0.14, 0.44, 0.03, '#d5d8e0'), x, 3.0, avant + 0.62))
  }
  g.add(a(boite(4.3, 0.6, 1.15, 0.04, '#f0f1f4'), 0, 3.37, avant + 0.5))
  const nom = panneau('BANQUE', 2.5, 0.42, marine, C.or)
  a(nom, 0, 3.37, avant + 1.08)
  g.add(nom)
  g.add(a(boite(1.05, 1.9, 0.1, 0.03, '#8a6a3a'), 0, 1.4, avant + 0.03))
  g.add(a(boite(0.03, 1.85, 0.11, 0.01, '#5e4626'), 0, 1.4, avant + 0.04))
  // The gold coin on the parapet.
  const piece = cylindre(0.42, 0.42, 0.1, mat(C.or, { roughness: 0.3, metalness: 0.5 }), 32)
  piece.rotation.x = Math.PI / 2
  a(piece, 0, H + 0.68, avant - 0.2)
  g.add(piece)
  g.add(a(boite(0.14, 0.45, 0.12, 0.03, mat(C.or, { roughness: 0.3, metalness: 0.5 })), 0, H + 0.32, avant - 0.2))
  // Barred windows on both visible faces, the cash machine by the door.
  const grille = (fe) => {
    for (let i = -1; i <= 1; i++) fe.add(a(boite(0.025, 1.0, 0.03, 0.005, C.fer), i * 0.13, 0, 0.08))
    return fe
  }
  for (const x of [-2.4, 2.4]) {
    const f = grille(croisee(0.45, 1.0))
    a(f, x, 2.8, avant + 0.02)
    g.add(f)
  }
  const f = grille(croisee(0.45, 1.0))
  a(f, -2.4, 1.3, avant + 0.02)
  g.add(f)
  g.add(a(boite(0.55, 0.95, 0.12, 0.03, marine), 2.4, 1.15, avant + 0.04))
  g.add(a(boite(0.36, 0.26, 0.13, 0.02, lumiere('#7fb3e8', 0.6)), 2.4, 1.32, avant + 0.05))
  g.add(a(boite(0.3, 0.05, 0.14, 0.01, '#9aa6ba'), 2.4, 1.0, avant + 0.05))
  for (const z of [-2.2, -1.0, 0.2]) {
    const fe = grille(croisee(0.45, 1.0))
    fe.rotation.y = Math.PI / 2
    a(fe, L / 2 + 0.02, 2.8, z)
    g.add(fe)
  }
  return g
}

// ── The museum ─────────────────────────────────────────────────────────────────────────────

/** The museum: a white portico under a pediment, exhibition banners, a red sculpture, a skylight. */
export function musee() {
  const g = new THREE.Group()
  const L = 5.6
  const P = 3.6
  const H = 3.6
  const cz = -1.1
  const avant = cz + P / 2
  const blanc = '#f6efe6'
  const socle = '#e6dccd'
  g.add(a(boite(L, H, P, 0.05, blanc), 0, H / 2, cz))
  g.add(a(boite(L + 0.06, 0.5, P + 0.06, 0.04, socle), 0, 0.25, cz))
  g.add(a(boite(L + 0.24, 0.22, P + 0.24, 0.05, socle), 0, H + 0.05, cz))
  // Podium and steps, four columns, the entablature, the pediment.
  g.add(a(boite(4.4, 0.5, 1.3, 0.04, socle), 0, 0.25, avant + 0.65))
  for (let i = 0; i < 2; i++) g.add(a(boite(3.2 - i * 0.2, 0.16, 0.3, 0.03, socle), 0, 0.08 + i * 0.16, avant + 1.45 - i * 0.25))
  for (const x of [-1.8, -0.6, 0.6, 1.8]) {
    g.add(a(cylindre(0.16, 0.19, 2.6, '#fbf8f2', 24), x, 0.5 + 1.3, avant + 0.8))
    g.add(a(boite(0.46, 0.12, 0.46, 0.03, socle), x, 0.56, avant + 0.8))
    g.add(a(boite(0.46, 0.14, 0.46, 0.03, socle), x, 3.1, avant + 0.8))
  }
  g.add(a(boite(4.6, 0.5, 1.45, 0.05, blanc), 0, 3.42, avant + 0.65))
  const nom = panneau('MUSÉE', 2.4, 0.44, blanc, '#3b3a44')
  a(nom, 0, 3.42, avant + 1.38)
  g.add(nom)
  const forme = new THREE.Shape()
  forme.moveTo(-2.4, 0)
  forme.lineTo(2.4, 0)
  forme.lineTo(0, 0.95)
  forme.closePath()
  const geo = new THREE.ExtrudeGeometry(forme, { depth: 1.5, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 })
  const fronton = maille(geo, blanc)
  a(fronton, 0, 3.67, avant - 0.1)
  g.add(fronton)
  const tympan = new THREE.Shape()
  tympan.moveTo(-1.9, 0)
  tympan.lineTo(1.9, 0)
  tympan.lineTo(0, 0.7)
  tympan.closePath()
  const t = maille(new THREE.ShapeGeometry(tympan), '#e6dccd')
  a(t, 0, 3.78, avant + 1.46)
  g.add(t)
  g.add(a(boite(1.0, 1.9, 0.1, 0.03, '#5b4a35'), 0, 1.45, avant + 0.03))
  // The banners: two in the portico, two on the corners.
  const bannieres = [['#e8463a', -1.2, avant + 0.8], ['#114DA8', 1.2, avant + 0.8], ['#FFBD59', -2.45, avant + 0.08], ['#2f6b55', 2.45, avant + 0.08]]
  for (const [c, x, z] of bannieres) {
    g.add(a(boite(0.5, 1.75, 0.03, 0.01, c), x, 2.25, z))
    g.add(a(boite(0.5, 0.2, 0.035, 0.01, '#fbf8f2'), x, 1.47, z))
    g.add(a(boite(0.58, 0.04, 0.05, 0.01, C.fer), x, 3.15, z))
  }
  // The skylight over the galleries.
  const lanterneau = new THREE.Shape()
  lanterneau.moveTo(-0.7, 0)
  lanterneau.lineTo(0.7, 0)
  lanterneau.lineTo(0, 0.45)
  lanterneau.closePath()
  const prisme = new THREE.ExtrudeGeometry(lanterneau, { depth: 3.4, bevelEnabled: false })
  prisme.translate(0, 0, -1.7)
  const verre = maille(prisme, mat('#b9d8f0', { roughness: 0.1, metalness: 0.2 }))
  verre.rotation.y = Math.PI / 2
  a(verre, 0, H + 0.16, cz - 0.5)
  g.add(verre)
  // The red sculpture on its plinth.
  g.add(a(boite(0.6, 0.45, 0.6, 0.04, socle), -2.3, 0.23, 2.15))
  const anneau = maille(new THREE.TorusGeometry(0.42, 0.1, seg(10), seg(28)), '#e8463a')
  anneau.rotation.y = 0.6
  a(anneau, -2.3, 0.98, 2.15)
  g.add(anneau)
  return g
}

// ── The sports ground ──────────────────────────────────────────────────────────────────────

/** The sports ground: a striped pitch on a red track, a covered stand, a side stand, floodlights. */
export function stade() {
  const g = new THREE.Group()
  const blanc = '#fbfbf8'
  g.add(a(boite(5.8, 0.05, 5.8, 0.03, C.herbe), 0, 0.025, 0))
  // The track and the pitch.
  const px = 0.45
  const pz = 0.55
  const lx = 4.1
  const lz = 2.7
  g.add(a(boite(lx + 0.6, 0.02, lz + 0.6, 0.01, '#c8553d'), px, 0.06, pz))
  g.add(a(boite(lx, 0.025, lz, 0.01, '#5fae4e'), px, 0.075, pz))
  for (let i = 0; i < 5; i += 2) g.add(a(boite(lx / 5, 0.006, lz, 0.002, '#72c25c'), px - lx / 2 + (i + 0.5) * (lx / 5), 0.09, pz))
  const trait = (x, z, l, p) => g.add(a(boite(l, 0.006, p, 0.002, blanc), x, 0.095, z))
  const e = 0.04
  trait(px, pz - lz / 2 + 0.05, lx - 0.1, e)
  trait(px, pz + lz / 2 - 0.05, lx - 0.1, e)
  trait(px - lx / 2 + 0.05, pz, e, lz - 0.1)
  trait(px + lx / 2 - 0.05, pz, e, lz - 0.1)
  trait(px, pz, e, lz - 0.1)
  for (const s of [-1, 1]) {
    const bx = px + s * (lx / 2 - 0.05)
    trait(bx - s * 0.35, pz - 0.75, 0.7, e)
    trait(bx - s * 0.35, pz + 0.75, 0.7, e)
    trait(bx - s * 0.7, pz, e, 1.5)
    // The goal.
    for (const dz of [-0.4, 0.4]) g.add(a(boite(0.05, 0.45, 0.05, 0.01, blanc), bx, 0.31, pz + dz))
    g.add(a(boite(0.05, 0.05, 0.85, 0.01, blanc), bx, 0.53, pz))
    const filet = boite(0.03, 0.4, 0.8, 0.01, mat('#ffffff', { transparent: true, opacity: 0.45, roughness: 0.8 }))
    filet.castShadow = false
    a(filet, bx + s * 0.2, 0.3, pz)
    g.add(filet)
  }
  const rond = maille(new THREE.RingGeometry(0.4, 0.44, seg(32)), blanc, { ombre: false })
  rond.rotation.x = -Math.PI / 2
  a(rond, px, 0.097, pz)
  g.add(rond)
  // The covered stand at the back, its name on the roof's edge.
  const sieges = ['#114DA8', C.orange, '#114DA8']
  for (let i = 0; i < 3; i++) {
    const hz = 0.32 * (i + 1)
    g.add(a(boite(5.5, hz, 0.45, 0.03, '#d5d8de'), 0, hz / 2, -1.45 - i * 0.45))
    g.add(a(boite(5.3, 0.1, 0.24, 0.03, sieges[i]), 0, hz + 0.05, -1.4 - i * 0.45))
  }
  for (const x of [-2.5, 0, 2.5]) g.add(a(cylindre(0.05, 0.05, 2.0, '#c9ced8', 8), x, 1.0, -2.75))
  const auvent = boite(5.7, 0.1, 1.8, 0.03, '#f2f4f8')
  auvent.rotation.x = -0.12
  a(auvent, 0, 2.08, -2.0)
  g.add(auvent)
  const nom = panneau('STADE', 2.0, 0.36, C.nuit, '#ffffff')
  a(nom, 0, 1.97, -1.08)
  g.add(nom)
  // The side stand along the left touchline.
  for (let i = 0; i < 2; i++) {
    const hx = 0.28 * (i + 1)
    g.add(a(boite(0.38, hx, 2.9, 0.03, '#d5d8de'), -2.2 - i * 0.38, hx / 2, pz + 0.05))
    g.add(a(boite(0.22, 0.1, 2.8, 0.03, sieges[i + 1]), -2.16 - i * 0.38, hx + 0.05, pz + 0.05))
  }
  // Four floodlights, aimed at the centre spot.
  const lampe = lumiere('#fffbe8', 0.6)
  for (const [x, z] of [[-2.75, -2.8], [2.75, -2.8], [-2.75, 2.6], [2.75, 2.6]]) {
    g.add(a(cylindre(0.045, 0.065, 4.0, '#c9ced8', 8), x, 2.0, z))
    const tete = new THREE.Group()
    tete.add(a(boite(0.7, 0.42, 0.1, 0.03, '#2b2f3a'), 0, 0, 0))
    tete.add(a(boite(0.6, 0.32, 0.04, 0.02, lampe), 0, 0, 0.06))
    tete.lookAt(px - x, -2.5, pz - z)
    a(tete, x, 4.1, z)
    g.add(tete)
  }
  // The low wall along the street, open at the gate.
  for (const s of [-1, 1]) g.add(a(boite(2.3, 0.32, 0.12, 0.03, '#f2f4f8'), s * 1.65, 0.16, 2.85))
  return g
}

// ── The television studio ──────────────────────────────────────────────────────────────────

/** The television studio: white and black, a screen showing the test card, on-air light, mast, van. */
export function studioTv() {
  const g = new THREE.Group()
  const L = 4.2
  const P = 3.8
  const H = 3.6
  const cx = -0.7
  const cz = -0.9
  const avant = cz + P / 2
  g.add(a(boite(L, H, P, 0.05, '#f2f4f8'), cx, H / 2, cz))
  g.add(a(boite(L + 0.04, 1.4, 0.14, 0.03, '#2b2f3a'), cx, 0.7, avant))
  g.add(a(boite(L + 0.06, 0.12, P + 0.06, 0.03, C.orange), cx, 1.46, cz))
  g.add(a(boite(L + 0.2, 0.22, P + 0.2, 0.04, '#2b2f3a'), cx, H + 0.06, cz))
  // The screen with the test card.
  g.add(a(boite(2.3, 1.45, 0.1, 0.04, '#1b1c22'), cx - 0.6, 2.55, avant + 0.04))
  const mire = ['#ffffff', '#f4d35e', '#4fc3d9', '#5fbf5f', '#d45fd4', '#e8463a', '#3b5bdb']
  mire.forEach((c, i) => g.add(a(boite(0.3, 1.25, 0.04, 0.005, lumiere(c, 0.45)), cx - 0.6 - 0.9 + i * 0.3, 2.55, avant + 0.1)))
  // The door, the name, the on-air light.
  g.add(a(boite(0.95, 1.2, 0.1, 0.03, mat('#20324f', { roughness: 0.2 })), cx + 1.35, 0.6, avant + 0.06))
  const nom = panneau('STUDIO TÉLÉ', 2.4, 0.34, '#2b2f3a', '#ffffff')
  a(nom, cx - 0.6, 0.85, avant + 0.08)
  g.add(nom)
  g.add(a(boite(1.25, 0.36, 0.1, 0.06, lumiere('#e8463a', 0.6)), cx + 1.35, 2.05, avant + 0.04))
  const direct = panneau('EN DIRECT', 1.1, 0.24, '#e8463a', '#ffffff')
  a(direct, cx + 1.35, 2.05, avant + 0.1)
  g.add(direct)
  // The mast in red and white, the dishes.
  for (let i = 0; i < 4; i++) g.add(a(cylindre(0.06 - i * 0.01, 0.07 - i * 0.01, 0.55, i % 2 ? '#ffffff' : '#e8463a', 10), cx - 1.3, H + 0.45 + i * 0.55, cz - 1.0))
  g.add(a(sphere(0.08, lumiere('#ff3b2e', 0.8), 12), cx - 1.3, H + 2.43, cz - 1.0))
  for (const [x, z, r] of [[cx + 0.6, cz - 0.9, 0.5], [cx + 1.4, cz + 0.2, 0.38]]) {
    const parabole = maille(new THREE.SphereGeometry(r, seg(20), seg(10, 4), 0, Math.PI * 2, 0, Math.PI / 3), '#eef1f6')
    parabole.rotation.x = 1.0
    a(parabole, x, H + 0.5, z)
    g.add(parabole)
    g.add(a(cylindre(0.04, 0.05, 0.4, '#c9ced8', 8), x, H + 0.3, z - 0.1))
  }
  // The outside-broadcast van.
  const van = new THREE.Group()
  van.add(a(boite(0.9, 1.0, 1.6, 0.12, '#f4f6fa'), 0, 0.62, -0.25))
  van.add(a(boite(0.9, 0.75, 0.6, 0.12, '#f4f6fa'), 0, 0.5, 0.82))
  van.add(a(boite(0.92, 0.3, 0.3, 0.06, '#2a3f63'), 0, 0.7, 0.98))
  van.add(a(boite(0.92, 0.1, 2.25, 0.02, C.orange), 0, 0.45, 0.05))
  for (const z of [-0.55, 0.75]) for (const x of [-0.42, 0.42]) {
    const roue = cylindre(0.15, 0.15, 0.1, '#22252d', 14)
    roue.rotation.z = Math.PI / 2
    a(roue, x, 0.15, z)
    van.add(roue)
  }
  const antenne = maille(new THREE.SphereGeometry(0.32, seg(18), seg(8, 4), 0, Math.PI * 2, 0, Math.PI / 3), '#eef1f6')
  antenne.rotation.x = 1.1
  a(antenne, 0, 1.3, -0.4)
  van.add(antenne)
  a(van, 2.25, 0, -0.2)
  g.add(van)
  return g
}

// ── The auditorium ─────────────────────────────────────────────────────────────────────────

/** The auditorium: a hall whose roof rises to a tall glass front, a white slab overhanging the steps. */
export function auditorium() {
  const g = new THREE.Group()
  const L = 5.6
  const arriere = -2.7
  const avant = 1.0
  const hA = 3.0
  const hF = 4.4
  const profil = new THREE.Shape()
  profil.moveTo(arriere, 0)
  profil.lineTo(avant, 0)
  profil.lineTo(avant, hF)
  profil.lineTo(arriere, hA)
  profil.closePath()
  const geo = new THREE.ExtrudeGeometry(profil, { depth: L, bevelEnabled: false })
  geo.translate(0, 0, -L / 2)
  const corps = maille(geo, '#e7e1d8')
  corps.rotation.y = -Math.PI / 2
  g.add(corps)
  // The copper roof and the white slab running out over the entrance.
  const pente = Math.atan2(hF - hA, avant - arriere)
  const toit = boite(L + 0.1, 0.1, Math.hypot(avant - arriere, hF - hA) + 0.05, 0.03, mat('#b07a4f', { roughness: 0.5, metalness: 0.2 }))
  toit.rotation.x = -pente
  a(toit, 0, (hA + hF) / 2 + 0.05, (arriere + avant) / 2)
  g.add(toit)
  const debord = 1.1
  const longDalle = Math.hypot(debord + 0.2, (debord + 0.2) * Math.tan(pente))
  const dalle = boite(L + 0.4, 0.14, longDalle, 0.04, '#f2f4f8')
  dalle.rotation.x = -pente
  a(dalle, 0, hF + 0.1 + ((debord - 0.2) / 2) * Math.tan(pente), avant + (debord - 0.2) / 2)
  g.add(dalle)
  for (const x of [-2.4, 2.4]) g.add(a(cylindre(0.07, 0.07, hF + 0.4, '#f2f4f8', 12), x, (hF + 0.4) / 2, avant + debord - 0.25))
  // The glass front: the lit lobby below, the blue glass above, white mullions.
  g.add(a(boite(L - 0.2, 1.45, 0.08, 0.02, mat('#ffe7b8', { emissive: '#ffd89a', emissiveIntensity: 0.35, roughness: 0.3 })), 0, 0.73, avant + 0.03))
  g.add(a(boite(L - 0.2, hF - 1.55, 0.08, 0.02, mat('#a9cdee', { roughness: 0.12, metalness: 0.25 })), 0, 1.45 + (hF - 1.55) / 2, avant + 0.03))
  for (let i = 0; i <= 6; i++) g.add(a(boite(0.06, hF - 0.1, 0.1, 0.01, '#f2f4f8'), -L / 2 + 0.1 + (i * (L - 0.2)) / 6, (hF - 0.1) / 2, avant + 0.05))
  for (const y of [1.45, 2.9]) g.add(a(boite(L - 0.2, 0.07, 0.1, 0.01, '#f2f4f8'), 0, y, avant + 0.05))
  for (const x of [-0.45, 0.45]) g.add(a(boite(0.8, 1.2, 0.1, 0.02, mat('#20324f', { roughness: 0.2 })), x, 0.6, avant + 0.07))
  const yBord = hF + 0.1 + debord * Math.tan(pente)
  g.add(a(boite(L + 0.4, 0.46, 0.1, 0.03, '#f2f4f8'), 0, yBord - 0.12, avant + debord))
  const nom = panneau('AUDITORIUM', 3.2, 0.38, C.nuit, '#ffffff')
  a(nom, 0, yBord - 0.12, avant + debord + 0.06)
  g.add(nom)
  // The wide steps.
  for (let i = 0; i < 2; i++) g.add(a(boite(4.4 - i * 0.3, 0.12, 0.42, 0.03, '#d8d2c8'), 0, 0.06 + i * 0.12, avant + 0.95 - i * 0.35))
  return g
}

// ── The outer ring ─────────────────────────────────────────────────────────────────────────

const MURS = ['#f3eadb', '#f1e2d6', '#e9edf0', '#eef0e2', '#f4e6cf']
const TOITS = ['#c7714d', '#b9694a', '#8f9cb2', '#9aa6ba']
const VOLETS = ['#9bb7cf', '#a8c49a', '#c9a27e', '#b8c3d6']

/**
 * A one-storey house under a pitched roof: the outer ring's quiet streets. The door is on the left
 * of the front (`cotePorte` -1) or on the right (1), the window on the other side.
 */
export function pavillon({ L = 2.5, P = 2.6, couleur = MURS[0], toit = TOITS[0], volets = VOLETS[0], porte = '#8fa3c4', cotePorte = -1 } = {}) {
  const g = new THREE.Group()
  const H = 2.0
  g.add(a(boite(L, H, P, 0.04, couleur), 0, H / 2, 0))
  g.add(a(boite(L + 0.04, 0.3, P + 0.04, 0.03, C.pierreOmbre), 0, 0.15, 0))
  const t = toitDeuxPans(L, P, 0.95, toit, couleur, 0.14)
  a(t, 0, H, 0)
  g.add(t)
  g.add(a(boite(0.62, 1.35, 0.08, 0.03, porte), (cotePorte * L) / 4, 0.68, P / 2 + 0.02))
  const f = croisee(0.5, 0.6, { volets })
  a(f, -cotePorte * (L / 4 + 0.1), 1.15, P / 2 + 0.02)
  g.add(f)
  const cote = croisee(0.5, 0.6, {})
  cote.rotation.y = Math.PI / 2
  a(cote, L / 2 + 0.02, 1.15, 0)
  g.add(cote)
  g.add(a(boite(0.32, 0.6, 0.32, 0.03, '#c9775a'), L / 4, H + 0.65, -P / 4))
  return g
}

/**
 * One block of the outer ring, centred on (cx, cz), l × p: a garden, two houses with their
 * gardens, or one house beside an orchard. Low on purpose: the places stand above it.
 */
export function quartierCalme(cx, cz, l, p) {
  const g = new THREE.Group()
  const tirage = hasard()
  const pelouse = (w, d, x, z) => g.add(a(boite(w, 0.06, d, 0.25, C.herbe), x, 0.2, z))
  const arbres = (n, x0, z0, w, d) => {
    for (let i = 0; i < n; i++) {
      g.add(a(arbre(0, 0, 0.8 + hasard() * 0.3, Math.floor(hasard() * 3)), x0 + (hasard() - 0.5) * w, 0.2, z0 + (hasard() - 0.5) * d))
    }
  }
  const maison = (x, z, L, P) => {
    const m = pavillon({
      L,
      P,
      couleur: MURS[Math.floor(hasard() * MURS.length)],
      toit: TOITS[Math.floor(hasard() * TOITS.length)],
      volets: VOLETS[Math.floor(hasard() * VOLETS.length)],
    })
    a(m, x, 0.17, z)
    g.add(m)
  }
  if (tirage < 0.3) {
    pelouse(l - 0.4, p - 0.4, cx, cz)
    g.add(a(boite(0.8, 0.07, p - 0.4, 0.04, C.dalle), cx + (hasard() - 0.5) * 2, 0.21, cz))
    arbres(5, cx, cz, l - 1.6, p - 1.6)
  } else if (tirage < 0.75) {
    pelouse(l - 0.4, p - 0.4, cx, cz)
    maison(cx - l / 4, cz - 0.55, l / 2 - 0.7, 2.5)
    maison(cx + l / 4, cz - 0.55, l / 2 - 0.7, 2.5)
    for (const s of [-1, 1]) g.add(a(boite(l / 2 - 1.0, 0.3, 0.22, 0.08, '#5f9e55'), cx + (s * l) / 4, 0.32, cz + p / 2 - 0.45))
    arbres(2, cx, cz - p / 2 + 0.7, l - 1.4, 0.4)
  } else {
    pelouse(l - 0.4, p - 0.4, cx, cz)
    maison(cx - l / 4 + 0.1, cz - 0.4, 2.8, 2.8)
    arbres(3, cx + l / 4, cz, 1.6, p - 1.8)
  }
  return g
}
