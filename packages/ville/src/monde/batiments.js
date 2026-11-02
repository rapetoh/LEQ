// The first neighbourhood of LEQ's city: a French square with its courthouse, café, radio,
// incubator and the player's building. Every piece is a function so the phone can build the same
// world (merged by material for the draw calls).
import * as THREE from 'three'
import { a, boite, cylindre, groupe, mat, maille, sphere, texture } from './kit.js'

export const C = {
  herbe: '#93c46c',
  herbeClaire: '#a8d47f',
  route: '#9ca7ba',
  marquage: '#f4f2ec',
  trottoir: '#f3ebdd',
  bordure: '#ddd1bd',
  dalle: '#f4e5cb',
  pierre: '#f5e8d0',
  pierreOmbre: '#e3d5bd',
  zinc: '#7387a6',
  zincClair: '#93a3bd',
  vitre: '#a9cdee',
  cadre: '#fbf8f2',
  bois: '#6b4632',
  fer: '#2b2f3a',
  eau: '#86c3ec',
  tronc: '#8a5e43',
  feuille: '#5fae4e',
  feuilleClaire: '#7cc25e',
  orange: '#FF5E01',
  or: '#FFBD59',
  bleu: '#114DA8',
  nuit: '#001636',
}

// ── Ground ──────────────────────────────────────────────────────────────────────────────────

export function plan(l, p, couleur, y = 0) {
  const m = maille(new THREE.PlaneGeometry(l, p), couleur, { ombre: false })
  m.rotation.x = -Math.PI / 2
  m.position.y = y
  return m
}

/** A raised sidewalk slab with its curb. */
export function trottoir(x, z, l, p) {
  const g = new THREE.Group()
  g.add(a(boite(l, 0.16, p, 0.06, C.bordure), x, 0.08, z))
  g.add(a(boite(l - 0.18, 0.04, p - 0.18, 0.02, C.trottoir), x, 0.165, z))
  return g
}

export function passagePieton(x, z, longueur, sens = 'x') {
  const g = new THREE.Group()
  const n = Math.floor(longueur / 0.6)
  for (let i = 0; i < n; i++) {
    const b = boite(sens === 'x' ? 0.32 : 1.3, 0.02, sens === 'x' ? 1.3 : 0.32, 0.01, C.marquage)
    const d = -longueur / 2 + 0.3 + i * 0.6
    a(b, sens === 'x' ? x + d : x, 0.025, sens === 'x' ? z : z + d)
    b.castShadow = false
    g.add(b)
  }
  return g
}

export function tiretsRoute(x1, z1, x2, z2) {
  const g = new THREE.Group()
  const l = Math.hypot(x2 - x1, z2 - z1)
  const n = Math.floor(l / 1.4)
  const ang = Math.atan2(x2 - x1, z2 - z1)
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    const b = boite(0.09, 0.015, 0.6, 0.01, C.marquage)
    a(b, x1 + (x2 - x1) * t, 0.02, z1 + (z2 - z1) * t)
    b.rotation.y = ang
    b.castShadow = false
    g.add(b)
  }
  return g
}

// ── Street furniture ───────────────────────────────────────────────────────────────────────

let graine = 7
/** The same city every time it is built: the seeded draws start over. */
export function remettreHasard(depart = 7) {
  graine = depart
}
export function hasard() {
  graine = (graine * 16807) % 2147483647
  return (graine - 1) / 2147483646
}

export function arbre(x, z, taille = 1, teinte = 0) {
  const g = new THREE.Group()
  const tronc = cylindre(0.09 * taille, 0.13 * taille, 1.1 * taille, C.tronc, 12)
  a(tronc, 0, 0.55 * taille, 0)
  g.add(tronc)
  const couleurs = [C.feuille, C.feuilleClaire, '#5f9e55']
  const boules = [
    [0, 1.55, 0, 0.62],
    [0.32, 1.35, 0.12, 0.42],
    [-0.28, 1.4, -0.1, 0.46],
    [0.05, 1.95, -0.05, 0.42],
  ]
  boules.forEach(([bx, by, bz, r], i) => {
    const s = sphere(r * taille, mat(couleurs[(i + teinte) % 3], { roughness: 0.9 }), 24)
    a(s, bx * taille, by * taille, bz * taille)
    g.add(s)
  })
  // A ring of soil at the foot.
  const pied = cylindre(0.32 * taille, 0.34 * taille, 0.05, '#9b7a5c', 20)
  a(pied, 0, 0.19, 0)
  g.add(pied)
  return a(g, x, 0, z)
}

export function lampadaire(x, z) {
  const g = new THREE.Group()
  g.add(a(cylindre(0.035, 0.05, 2.2, C.fer, 10), 0, 1.25, 0))
  g.add(a(cylindre(0.09, 0.11, 0.12, C.fer, 12), 0, 0.22, 0))
  const lumiere = mat('#fff4d6', { emissive: '#ffe7a8', emissiveIntensity: 0.25 })
  lumiere.name = 'lanterne'
  const lanterne = cylindre(0.12, 0.08, 0.22, lumiere, 12)
  a(lanterne, 0, 2.42, 0)
  g.add(lanterne)
  g.add(a(cylindre(0.15, 0.15, 0.04, C.fer, 12), 0, 2.55, 0))
  return a(g, x, 0, z)
}

export function banc(x, z, rot = 0) {
  const g = new THREE.Group()
  g.add(a(boite(1.1, 0.06, 0.34, 0.02, C.bois), 0, 0.42, 0))
  const dossier = boite(1.1, 0.26, 0.05, 0.02, C.bois)
  a(dossier, 0, 0.62, -0.16)
  dossier.rotation.x = -0.12
  g.add(dossier)
  for (const cx of [-0.45, 0.45]) g.add(a(boite(0.06, 0.4, 0.3, 0.015, C.fer), cx, 0.22, 0))
  g.rotation.y = rot
  return a(g, x, 0.17, z)
}

export function jardiniere(x, z, l = 1.2) {
  const g = new THREE.Group()
  g.add(a(boite(l, 0.32, 0.45, 0.06, '#d8c6a8'), 0, 0.16, 0))
  g.add(a(boite(l - 0.1, 0.06, 0.35, 0.03, '#7a5a40'), 0, 0.31, 0))
  const fleurs = ['#ff8fa3', '#FFBD59', '#ffffff', '#FF5E01', '#c9a7f2']
  for (let i = 0; i < Math.round(l * 7); i++) {
    const f = sphere(0.055 + hasard() * 0.03, fleurs[i % fleurs.length], 10)
    a(f, -l / 2 + 0.12 + hasard() * (l - 0.24), 0.36 + hasard() * 0.05, -0.12 + hasard() * 0.24)
    g.add(f)
  }
  for (let i = 0; i < Math.round(l * 4); i++) {
    const b = sphere(0.1, C.feuille, 12)
    a(b, -l / 2 + 0.15 + hasard() * (l - 0.3), 0.33, -0.1 + hasard() * 0.2)
    g.add(b)
  }
  return a(g, x, 0.17, z)
}

export function fontaine(x, z) {
  const g = new THREE.Group()
  g.add(a(cylindre(1.45, 1.55, 0.42, C.pierre, 48), 0, 0.21, 0))
  g.add(a(cylindre(1.25, 1.25, 0.06, mat(C.eau, { roughness: 0.15, metalness: 0.05 }), 48), 0, 0.38, 0))
  g.add(a(cylindre(0.2, 0.28, 0.9, C.pierre, 24), 0, 0.7, 0))
  g.add(a(cylindre(0.62, 0.3, 0.18, C.pierre, 32), 0, 1.15, 0))
  g.add(a(cylindre(0.52, 0.52, 0.04, mat(C.eau, { roughness: 0.15 }), 32), 0, 1.23, 0))
  g.add(a(cylindre(0.08, 0.12, 0.35, C.pierre, 16), 0, 1.4, 0))
  const jet = sphere(0.12, mat('#cfeaff', { roughness: 0.1, transparent: true, opacity: 0.8 }), 16)
  a(jet, 0, 1.65, 0)
  jet.scale.y = 1.6
  g.add(jet)
  return a(g, x, 0.17, z)
}

export function velo(x, z, rot = 0, couleur = C.bleu) {
  const g = new THREE.Group()
  for (const dx of [-0.32, 0.32]) {
    const roue = maille(new THREE.TorusGeometry(0.2, 0.025, 8, 24), C.fer)
    a(roue, dx, 0.22, 0)
    g.add(roue)
  }
  const cadre = boite(0.62, 0.05, 0.04, 0.02, couleur)
  a(cadre, 0, 0.36, 0)
  g.add(cadre)
  const selle = boite(0.14, 0.04, 0.08, 0.02, C.fer)
  a(selle, -0.12, 0.5, 0)
  g.add(selle)
  g.add(a(boite(0.04, 0.16, 0.04, 0.01, couleur), -0.12, 0.42, 0))
  g.add(a(boite(0.04, 0.2, 0.04, 0.01, couleur), 0.24, 0.44, 0))
  g.add(a(boite(0.04, 0.03, 0.34, 0.01, C.fer), 0.24, 0.55, 0))
  g.rotation.y = rot
  return a(g, x, 0.17, z)
}

export function voiture(x, z, rot = 0, couleur = '#e85d4a') {
  const g = new THREE.Group()
  g.add(a(boite(1.7, 0.45, 0.9, 0.18, couleur), 0, 0.42, 0))
  g.add(a(boite(0.95, 0.38, 0.8, 0.16, couleur), -0.1, 0.78, 0))
  const vitre = mat('#2d3b55', { roughness: 0.2 })
  g.add(a(boite(0.97, 0.26, 0.82, 0.1, vitre), -0.1, 0.8, 0))
  for (const dx of [-0.55, 0.55]) {
    for (const dz of [-0.43, 0.43]) {
      const roue = cylindre(0.19, 0.19, 0.14, '#22252d', 20)
      roue.rotation.x = Math.PI / 2
      a(roue, dx, 0.2, dz)
      g.add(roue)
    }
  }
  g.add(a(boite(0.05, 0.1, 0.2, 0.02, mat('#fff6d8', { emissive: '#fff1c2', emissiveIntensity: 0.3 })), 0.86, 0.45, 0.28))
  g.add(a(boite(0.05, 0.1, 0.2, 0.02, mat('#fff6d8', { emissive: '#fff1c2', emissiveIntensity: 0.3 })), 0.86, 0.45, -0.28))
  g.rotation.y = rot
  return a(g, x, 0, z)
}

// ── Facades ────────────────────────────────────────────────────────────────────────────────

/** A window with its white frame, set on a wall facing +z at z. */
export function fenetre(l, h, { volets = null, appui = true, cadre = C.cadre } = {}) {
  const g = new THREE.Group()
  g.add(a(boite(l + 0.14, h + 0.14, 0.08, 0.03, cadre), 0, 0, 0))
  g.add(a(boite(l, h, 0.1, 0.02, mat(C.vitre, { roughness: 0.18, metalness: 0.1 })), 0, 0, 0.005))
  g.add(a(boite(0.04, h, 0.12, 0.01, cadre), 0, 0, 0.01))
  g.add(a(boite(l, 0.04, 0.12, 0.01, cadre), 0, h * 0.15, 0.01))
  if (appui) g.add(a(boite(l + 0.26, 0.06, 0.18, 0.02, cadre), 0, -h / 2 - 0.08, 0.06))
  if (volets) {
    for (const cote of [-1, 1]) g.add(a(boite(l * 0.5, h + 0.06, 0.05, 0.02, volets), cote * (l * 0.75 + 0.1), 0, 0.03))
  }
  return g
}

export function balcon(l) {
  const g = new THREE.Group()
  g.add(a(boite(l, 0.06, 0.4, 0.02, C.pierreOmbre), 0, 0, 0.2))
  g.add(a(boite(l, 0.04, 0.04, 0.01, C.fer), 0, 0.42, 0.38))
  const n = Math.round(l / 0.12)
  for (let i = 0; i <= n; i++) g.add(a(boite(0.018, 0.4, 0.018, 0.005, C.fer), -l / 2 + (i * l) / n, 0.22, 0.38))
  return g
}

/** A mansard roof in zinc, the Paris kind, on a block of l × p. */
export function mansarde(l, p, h = 1.1, couleur = C.zinc) {
  const g = new THREE.Group()
  const forme = new THREE.Shape()
  const retrait = 0.45
  forme.moveTo(-p / 2, 0)
  forme.lineTo(p / 2, 0)
  forme.lineTo(p / 2 - retrait, h)
  forme.lineTo(-p / 2 + retrait, h)
  forme.closePath()
  const geo = new THREE.ExtrudeGeometry(forme, { depth: l, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 })
  geo.translate(0, 0, -l / 2)
  const toit = maille(geo, mat(couleur, { roughness: 0.55 }))
  toit.rotation.y = Math.PI / 2
  g.add(toit)
  // Cornice under the roof.
  g.add(a(boite(l + 0.2, 0.14, p + 0.2, 0.04, C.pierre), 0, -0.02, 0))
  return g
}

export function lucarne(l = 0.55) {
  const g = new THREE.Group()
  g.add(a(boite(l + 0.16, 0.7, 0.5, 0.05, C.cadre), 0, 0, 0))
  g.add(a(boite(l - 0.06, 0.48, 0.1, 0.02, mat(C.vitre, { roughness: 0.2 })), 0, -0.04, 0.22))
  const chapeau = boite(l + 0.3, 0.1, 0.62, 0.04, mat(C.zincClair, { roughness: 0.5 }))
  a(chapeau, 0, 0.4, 0)
  g.add(chapeau)
  return g
}

export function enseigne(texte, l, h, { fond = C.cadre, encre = C.nuit, taille = 80 } = {}) {
  const t = texture(texte, { l: 1024, h: Math.round((1024 * h) / l), fond, encre, taille })
  const m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }))
  m.receiveShadow = true
  return m
}

/** Canvas stripes for an awning. */
function rayures(c1, c2, n = 8) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 64
  const x = c.getContext('2d')
  for (let i = 0; i < n; i++) {
    x.fillStyle = i % 2 ? c2 : c1
    x.fillRect((i * 512) / n, 0, 512 / n + 1, 64)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function store(l, c1 = C.orange, c2 = '#fff6ea') {
  const g = new THREE.Group()
  const m = new THREE.MeshStandardMaterial({ map: rayures(c1, c2, Math.round(l * 3)), roughness: 0.8 })
  const toile = new THREE.Mesh(new THREE.BoxGeometry(l, 0.04, 1.0), m)
  toile.rotation.x = 0.38
  toile.castShadow = true
  toile.receiveShadow = true
  a(toile, 0, 0, 0.42)
  g.add(toile)
  // The scalloped valance.
  const n = Math.round(l * 3)
  for (let i = 0; i < n; i++) {
    const v = boite(l / n - 0.01, 0.16, 0.03, 0.015, i % 2 ? c2 : c1)
    a(v, -l / 2 + (i + 0.5) * (l / n), -0.24, 0.885)
    g.add(v)
  }
  return g
}

// ── Buildings (each faces +z locally) ──────────────────────────────────────────────────────

export function tribunal() {
  const g = new THREE.Group()
  const L = 7.4
  g.add(a(boite(L + 0.8, 0.5, 5.6, 0.08, C.pierreOmbre), 0, 0.25, 0))
  // Steps.
  for (let i = 0; i < 3; i++) g.add(a(boite(4.6 - i * 0.2, 0.17, 0.42, 0.04, C.pierre), 0, 0.085 + i * 0.165, 3.1 - i * 0.38))
  g.add(a(boite(L - 0.4, 3.2, 4.0, 0.08, C.pierre), 0, 0.5 + 1.6, -0.5))
  // Columns with their bases and capitals.
  const colonnes = 6
  for (let i = 0; i < colonnes; i++) {
    const x = -2.85 + (i * 5.7) / (colonnes - 1)
    g.add(a(cylindre(0.2, 0.23, 2.7, C.cadre, 24), x, 0.5 + 1.35, 2.0))
    g.add(a(boite(0.56, 0.14, 0.56, 0.03, C.pierre), x, 0.57, 2.0))
    g.add(a(boite(0.56, 0.16, 0.56, 0.03, C.pierre), x, 3.27, 2.0))
  }
  // Entablature and pediment.
  g.add(a(boite(L + 0.2, 0.55, 1.5, 0.05, C.pierre), 0, 3.62, 1.7))
  g.add(a(boite(L + 0.2, 0.55, 4.2, 0.05, C.pierre), 0, 3.62, -0.5))
  const fronton = new THREE.Shape()
  fronton.moveTo(-L / 2 - 0.1, 0)
  fronton.lineTo(L / 2 + 0.1, 0)
  fronton.lineTo(0, 1.25)
  fronton.closePath()
  const geo = new THREE.ExtrudeGeometry(fronton, { depth: 5.6, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 })
  geo.translate(0, 0, -5.6 / 2)
  const f = maille(geo, C.pierre)
  a(f, 0, 3.9, -0.2)
  g.add(f)
  // The roof behind the pediment.
  const toit = maille(geo.clone(), mat(C.zinc, { roughness: 0.6 }))
  toit.scale.set(0.98, 0.95, 0.97)
  a(toit, 0, 3.93, -0.32)
  g.add(toit)
  // Tympanum with a gold medallion.
  const medaillon = cylindre(0.32, 0.32, 0.06, mat(C.or, { roughness: 0.35, metalness: 0.4 }), 32)
  medaillon.rotation.x = Math.PI / 2
  a(medaillon, 0, 4.35, 2.66)
  g.add(medaillon)
  // Name on the entablature.
  const nom = enseigne('TRIBUNAL', 4.2, 0.42, { fond: C.pierre, encre: '#5b4a35', taille: 300 })
  a(nom, 0, 3.6, 2.46)
  g.add(nom)
  // Doors and tall windows behind the columns.
  g.add(a(boite(1.3, 2.1, 0.12, 0.04, C.bois), 0, 1.55, 1.52))
  g.add(a(boite(0.04, 2.0, 0.14, 0.01, '#4d3122'), 0, 1.55, 1.56))
  for (const x of [-2.2, 2.2]) {
    const fe = fenetre(0.8, 1.6, { appui: false })
    a(fe, x, 1.85, 1.52)
    g.add(fe)
  }
  // Flag.
  g.add(a(cylindre(0.03, 0.03, 1.8, C.fer, 8), -3.2, 4.7, -0.5))
  const drapeau = new THREE.Group()
  ;['#1f4ea8', '#fbfbf8', '#e33b3b'].forEach((c, i) => {
    const b = boite(0.3, 0.6, 0.02, 0.005, c)
    a(b, i * 0.3 + 0.15, 0, 0)
    drapeau.add(b)
  })
  a(drapeau, -3.18, 5.25, -0.5)
  drapeau.rotation.y = -0.35
  g.add(drapeau)
  return g
}

export function cafe() {
  const g = new THREE.Group()
  const L = 5.2
  const P = 4
  g.add(a(boite(L, 4.2, P, 0.06, '#f6d6bd'), 0, 2.1, 0))
  // The ground floor shopfront in deep green.
  g.add(a(boite(L + 0.04, 1.95, 0.2, 0.04, '#2f6b55'), 0, 1.0, P / 2 - 0.02))
  for (const x of [-1.5, 1.5]) {
    const v = boite(1.7, 1.35, 0.12, 0.03, mat(C.vitre, { roughness: 0.15, metalness: 0.1 }))
    a(v, x, 0.95, P / 2 + 0.07)
    g.add(v)
  }
  g.add(a(boite(0.95, 1.6, 0.12, 0.03, '#244f3f'), 0, 0.82, P / 2 + 0.07))
  g.add(a(boite(0.75, 1.2, 0.13, 0.02, mat(C.vitre, { roughness: 0.15 })), 0, 0.9, P / 2 + 0.08))
  const nom = enseigne('CAFÉ', 1.7, 0.36, { fond: '#2f6b55', encre: '#FFBD59', taille: 300 })
  a(nom, 0, 1.78, P / 2 + 0.115)
  g.add(nom)
  const s = store(L - 0.2)
  a(s, 0, 2.15, P / 2)
  g.add(s)
  // Upper floor with balconies and flower boxes.
  for (const x of [-1.6, 0, 1.6]) {
    const fe = fenetre(0.7, 1.05, { volets: '#7fa8c9' })
    a(fe, x, 3.2, P / 2 + 0.02)
    g.add(fe)
    const b = balcon(1.0)
    a(b, x, 2.62, P / 2)
    g.add(b)
  }
  const toit = mansarde(L, P)
  a(toit, 0, 4.2, 0)
  g.add(toit)
  for (const x of [-1.4, 1.4]) {
    const l = lucarne()
    a(l, x, 4.65, 1.25)
    g.add(l)
  }
  g.add(a(boite(0.5, 0.7, 0.4, 0.05, '#c9775a'), 1.8, 5.5, -0.6))
  return g
}

export function terrasse() {
  const g = new THREE.Group()
  const tables = [[-1.4, 0], [0.2, 0.15], [1.8, 0]]
  for (const [x, z] of tables) {
    g.add(a(cylindre(0.33, 0.33, 0.04, '#f4f1ea', 24), x, 0.74, z))
    g.add(a(cylindre(0.03, 0.03, 0.7, C.fer, 8), x, 0.38, z))
    g.add(a(cylindre(0.18, 0.2, 0.03, C.fer, 16), x, 0.03, z))
    for (const dx of [-0.52, 0.52]) {
      const ch = new THREE.Group()
      ch.add(a(boite(0.34, 0.05, 0.34, 0.03, '#c96b3c'), 0, 0.45, 0))
      ch.add(a(boite(0.34, 0.34, 0.04, 0.02, '#c96b3c'), 0, 0.64, -0.16))
      for (const lx of [-0.13, 0.13]) for (const lz of [-0.13, 0.13]) ch.add(a(boite(0.03, 0.45, 0.03, 0.01, C.fer), lx, 0.22, lz))
      ch.rotation.y = dx < 0 ? Math.PI / 2 : -Math.PI / 2
      a(ch, x + dx, 0, z)
      g.add(ch)
    }
    const tasse = cylindre(0.05, 0.04, 0.07, '#ffffff', 12)
    a(tasse, x + 0.08, 0.8, z + 0.05)
    g.add(tasse)
  }
  return g
}

export function radio() {
  const g = new THREE.Group()
  const L = 4.6
  const P = 4
  g.add(a(boite(L, 3.8, P, 0.1, '#e9a68a'), 0, 1.9, 0))
  g.add(a(boite(L + 0.1, 0.25, P + 0.1, 0.06, '#f5e8d0'), 0, 3.9, 0))
  g.add(a(boite(L + 0.06, 1.0, P + 0.06, 0.05, '#d98f72'), 0, 0.5, 0))
  // A wide studio window with a red light above it.
  g.add(a(boite(3.2, 1.3, 0.12, 0.05, '#ffffff'), 0, 2.75, P / 2 + 0.01))
  g.add(a(boite(3.0, 1.1, 0.14, 0.04, mat('#2a3f63', { roughness: 0.2 })), 0, 2.75, P / 2 + 0.02))
  const voyant = boite(1.6, 0.34, 0.12, 0.08, mat('#e8463a', { emissive: '#ff3b2e', emissiveIntensity: 0.55 }))
  a(voyant, 0, 3.6, P / 2 + 0.05)
  g.add(voyant)
  const sa = enseigne('SUR ANTENNE', 1.5, 0.26, { fond: '#e8463a', encre: '#ffffff', taille: 150 })
  a(sa, 0, 3.6, P / 2 + 0.115)
  g.add(sa)
  g.add(a(boite(1.0, 1.9, 0.12, 0.04, C.bleu), -1.3, 0.95, P / 2 + 0.03))
  const nom = enseigne('RADIO', 1.8, 0.42, { fond: C.nuit, encre: '#ffffff', taille: 320 })
  a(nom, 0.8, 1.55, P / 2 + 0.07)
  g.add(nom)
  // The mast.
  g.add(a(cylindre(0.05, 0.07, 2.6, '#c9ced8', 10), 1.2, 5.3, -0.8))
  for (let i = 0; i < 3; i++) g.add(a(maille(new THREE.TorusGeometry(0.22 - i * 0.05, 0.02, 8, 24), '#c9ced8'), 1.2, 4.6 + i * 0.6, -0.8))
  g.add(a(sphere(0.09, mat('#ff3b2e', { emissive: '#ff3b2e', emissiveIntensity: 0.8 }), 12), 1.2, 6.65, -0.8))
  const parabole = maille(new THREE.SphereGeometry(0.4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 3), '#eef1f6')
  parabole.rotation.x = 1.1
  a(parabole, -1.2, 4.35, 0.2)
  g.add(parabole)
  return g
}

export function incubateur() {
  const g = new THREE.Group()
  const L = 5.4
  const P = 4.4
  const verre = mat('#9fc4ea', { roughness: 0.12, metalness: 0.25 })
  g.add(a(boite(L, 5.0, P, 0.06, verre), 0, 2.5, 0))
  // Mullions on the two visible faces.
  for (let i = 0; i <= 6; i++) {
    g.add(a(boite(0.07, 5.0, 0.08, 0.02, '#f2f4f8'), -L / 2 + (i * L) / 6, 2.5, P / 2 + 0.01))
  }
  for (let i = 0; i <= 5; i++) {
    g.add(a(boite(0.08, 5.0, 0.07, 0.02, '#f2f4f8'), L / 2 + 0.01, 2.5, -P / 2 + (i * P) / 5))
  }
  for (let j = 1; j <= 4; j++) {
    g.add(a(boite(L + 0.02, 0.12, 0.1, 0.02, '#f2f4f8'), 0, j * 1.25, P / 2 + 0.01))
    g.add(a(boite(0.1, 0.12, P + 0.02, 0.02, '#f2f4f8'), L / 2 + 0.01, j * 1.25, 0))
  }
  g.add(a(boite(L + 0.2, 0.25, P + 0.2, 0.06, '#f2f4f8'), 0, 5.1, 0))
  // Roof garden.
  for (let i = 0; i < 6; i++) g.add(a(sphere(0.3 + hasard() * 0.15, C.feuilleClaire, 16), -2 + i * 0.8, 5.35, -1 + hasard() * 1.6))
  const nom = enseigne('INCUBATEUR', 2.8, 0.36, { fond: C.nuit, encre: '#ffffff', taille: 120 })
  a(nom, 0, 1.6, P / 2 + 0.07)
  g.add(nom)
  g.add(a(boite(1.3, 1.1, 0.1, 0.03, mat('#20324f', { roughness: 0.2 })), 0, 0.55, P / 2 + 0.04))
  // A few lit desks seen through the glass.
  for (const [x, y] of [[-1.6, 1.85], [1.4, 3.1], [-0.4, 3.1], [1.6, 1.85]]) {
    const lampe = boite(0.5, 0.22, 0.05, 0.03, mat('#fff3cf', { emissive: '#ffe7a6', emissiveIntensity: 0.5 }))
    a(lampe, x, y, P / 2 - 0.15)
    g.add(lampe)
  }
  return g
}

/** The player's building: Haussmann stone, three floors, an orange door. */
export function immeuble({ etages = 3, L = 4.6, P = 4, porte = C.orange, couleur = C.pierre, numero = '12', toit: couleurToit = C.zinc } = {}) {
  const g = new THREE.Group()
  const H = 1.2 + etages * 1.15
  g.add(a(boite(L, H, P, 0.05, couleur), 0, H / 2, 0))
  g.add(a(boite(L + 0.06, 1.15, P + 0.06, 0.04, C.pierreOmbre), 0, 0.58, 0))
  const p = boite(0.9, 1.6, 0.12, 0.04, porte)
  a(p, 0, 0.8, P / 2 + 0.03)
  g.add(p)
  g.add(a(sphere(0.04, C.or, 10), 0.3, 0.85, P / 2 + 0.1))
  const n = enseigne(numero, 0.36, 0.26, { fond: C.bleu, encre: '#ffffff', taille: 200 })
  a(n, 0.75, 1.5, P / 2 + 0.035)
  g.add(n)
  for (const x of [-1.5, 1.5]) {
    const fe = fenetre(0.75, 0.75, { appui: false })
    a(fe, x, 0.75, P / 2 + 0.03)
    g.add(fe)
  }
  for (let e = 0; e < etages; e++) {
    for (const x of [-1.5, 0, 1.5]) {
      const fe = fenetre(0.62, 0.85, { volets: e % 2 ? null : '#9bb7cf' })
      a(fe, x, 1.75 + e * 1.15, P / 2 + 0.02)
      g.add(fe)
    }
    if (e === 0) {
      const b = balcon(L - 0.3)
      a(b, 0, 1.25, P / 2)
      g.add(b)
    }
  }
  // Side windows (east face).
  for (let e = 0; e < etages; e++) {
    for (const z of [-0.9, 0.9]) {
      const fe = fenetre(0.6, 0.8, {})
      fe.rotation.y = Math.PI / 2
      a(fe, L / 2 + 0.02, 1.75 + e * 1.15, z)
      g.add(fe)
    }
  }
  const toit = mansarde(L, P, 1.1, couleurToit)
  a(toit, 0, H, 0)
  g.add(toit)
  for (const x of [-1.2, 1.2]) {
    const l = lucarne()
    a(l, x, H + 0.45, 1.25)
    g.add(l)
  }
  g.add(a(boite(0.45, 0.8, 0.35, 0.04, '#c9775a'), -1.6, H + 1.1, -0.7))
  g.add(a(boite(0.45, 0.8, 0.35, 0.04, '#c9775a'), 1.7, H + 1.1, -0.7))
  return g
}

export function boulangerie() {
  const g = immeuble({ etages: 2, L: 4.2, P: 3.6, porte: '#7a4e8c', couleur: '#f3e3cf', numero: '8' })
  const s = store(4.0, '#7a4e8c', '#f7efe6')
  a(s, 0, 1.95, 1.8)
  g.add(s)
  return g
}
