// The players' houses of the outer ring (« Le quartier », docs/VILLE.md): a pavillon in colours
// drawn from the player's key, a front garden with its path, a gate, a mailbox, flowers and one
// thing of theirs (a table under a parasol, a vegetable patch, a bicycle, a bench), and the name
// plate over the door. The character at the door, the marker and the taps are the page's.
// Every house is built in its lot's frame: the lot's middle at the origin, the street towards +z.
import * as THREE from 'three'
import { a, boite, cylindre, mat, maille } from './kit.js'
import { C, arbre, banc, velo } from './batiments.js'
import { pavillon } from './batiments3.js'

/** The house: a pavillon a little larger than the calm ones, so its player stands below the eaves. */
const L = 2.3
const P = 2.3
const ECHELLE = 1.12
/** From the house's middle to its door, along its front. */
export const PORTE_MAISON = (ECHELLE * L) / 4
/** From the house's front to its back. */
export const PROFONDEUR_MAISON = ECHELLE * P
/** The depth of the front garden, from the house's front to the lawn's edge. */
export const JARDIN_MAISON = 2.0

// This city's colours, warmer than the calm houses so a home that belongs to someone reads apart.
const MURS = [
  '#f5c99b',
  '#f0d79a',
  '#f2bfb0',
  '#c9dcec',
  '#cfe3bd',
  '#e0cde6',
  '#f6ead6',
  '#e9cfa6',
]
const TOITS = ['#c7714d', '#b9694a', '#a85a3f', '#8f9cb2', '#6f7f99', '#9c6b4f']
const PORTES = [
  '#114DA8',
  '#2f6b55',
  '#c2410c',
  '#7a4e8c',
  '#e8705a',
  '#26334f',
  '#b5562b',
  '#3f7fbf',
]
const VOLETS = [
  '#9bb7cf',
  '#a8c49a',
  '#c9a27e',
  '#7fb3e8',
  '#e8a87c',
  '#b8c3d6',
  '#f2c14e',
  '#86c06a',
]
const FLEURS = ['#e85d4a', '#f2c14e', '#c96f8a', '#fbf8f2', '#7a4e8c', '#FF5E01']
const JARDINS = ['table', 'potager', 'velo', 'banc']

/** A number from a key, the same on every phone (FNV-1a, 32 bits). */
function empreinte(cle) {
  let h = 0x811c9dc5
  for (let i = 0; i < cle.length; i++) {
    h ^= cle.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h
}

/** The draws of a key, in order (mulberry32): the same house for the same player everywhere. */
function tirages(cle) {
  let s = empreinte(cle)
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A player's colours and garden, from their key alone. */
export function couleursDeVoisin(cle) {
  const t = tirages(cle)
  const choisir = (liste) => liste[Math.floor(t() * liste.length)]
  return {
    mur: choisir(MURS),
    toit: choisir(TOITS),
    porte: choisir(PORTES),
    volets: choisir(VOLETS),
    fleurs: choisir(FLEURS),
    jardin: choisir(JARDINS),
    arbre: t() < 0.6,
  }
}

export const PALETTE_VOISINS = { MURS, TOITS, PORTES, VOLETS, FLEURS, JARDINS }

const LARGEUR_CASE = 320
const HAUTEUR_CASE = 64

/**
 * The name plates of the whole neighbourhood, written in one texture so they draw together: a
 * white enamel plate with a blue border, the name in the app's font, as large as the plate allows.
 * Answers the texture, its material and a plate maker for the i-th name.
 */
export function plaques(libelles) {
  const colonnes = 2
  const lignes = Math.max(1, Math.ceil(libelles.length / colonnes))
  const c = document.createElement('canvas')
  c.width = LARGEUR_CASE * colonnes
  c.height = HAUTEUR_CASE * lignes
  const x = c.getContext('2d')
  libelles.forEach((texte, i) => {
    const ox = (i % colonnes) * LARGEUR_CASE
    const oy = Math.floor(i / colonnes) * HAUTEUR_CASE
    x.fillStyle = C.bleu
    x.beginPath()
    x.roundRect(ox + 2, oy + 2, LARGEUR_CASE - 4, HAUTEUR_CASE - 4, 12)
    x.fill()
    x.fillStyle = '#fbf8f2'
    x.beginPath()
    x.roundRect(ox + 7, oy + 7, LARGEUR_CASE - 14, HAUTEUR_CASE - 14, 8)
    x.fill()
    let taille = 34
    x.font = `800 ${taille}px Manrope`
    const largeur = x.measureText(texte).width
    if (largeur > LARGEUR_CASE - 36) {
      taille = Math.max(14, Math.floor((taille * (LARGEUR_CASE - 36)) / largeur))
      x.font = `800 ${taille}px Manrope`
    }
    x.fillStyle = C.bleu
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.fillText(texte, ox + LARGEUR_CASE / 2, oy + HAUTEUR_CASE / 2 + taille * 0.06)
  })
  const texture = new THREE.CanvasTexture(c)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  const materiau = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.45 })
  const plaque = (i, l, h) => {
    const geo = new THREE.PlaneGeometry(l, h)
    const u0 = ((i % colonnes) * LARGEUR_CASE) / c.width
    const u1 = u0 + LARGEUR_CASE / c.width
    const vHaut = 1 - (Math.floor(i / colonnes) * HAUTEUR_CASE) / c.height
    const vBas = vHaut - HAUTEUR_CASE / c.height
    const uv = geo.attributes.uv
    for (let k = 0; k < uv.count; k++) {
      uv.setXY(k, u0 + uv.getX(k) * (u1 - u0), vBas + uv.getY(k) * (vHaut - vBas))
    }
    const m = new THREE.Mesh(geo, materiau)
    m.receiveShadow = true
    return m
  }
  return { materiau, texture, plaque }
}

/** What a player keeps in their front garden, on the lawn (y = 0 is the lawn's top). */
function objetDuJardin(genre, couleurs) {
  const g = new THREE.Group()
  if (genre === 'table') {
    g.add(a(cylindre(0.3, 0.3, 0.05, C.cadre, 16), 0, 0.5, 0))
    g.add(a(cylindre(0.035, 0.035, 0.5, C.fer, 8), 0, 0.25, 0))
    g.add(a(cylindre(0.02, 0.02, 1.25, C.fer, 6), 0, 0.62, 0))
    g.add(a(cylindre(0.03, 0.62, 0.26, couleurs.porte, 12), 0, 1.3, 0))
    for (const s of [-1, 1]) g.add(a(boite(0.26, 0.32, 0.26, 0.04, C.cadre), s * 0.48, 0.16, 0.05))
  } else if (genre === 'potager') {
    g.add(a(boite(1.0, 0.1, 0.8, 0.03, '#8a6a4e'), 0, 0.05, 0))
    const feuilles = mat('#4f9a45', { roughness: 0.9 })
    for (const z of [-0.24, 0, 0.24]) {
      for (const x of [-0.3, 0, 0.3]) {
        const s = maille(new THREE.SphereGeometry(0.1, 6, 4), feuilles)
        s.castShadow = false
        g.add(a(s, x, 0.15, z))
      }
    }
  } else if (genre === 'velo') {
    const v = velo(0, 0, 0.35, couleurs.porte)
    v.position.y = 0
    g.add(v)
  } else {
    const b = banc(0, 0, 0)
    b.position.y = 0
    g.add(b)
  }
  return g
}

/**
 * A player's house in its lot, `l` × `p`: the pavillon at the back of a front garden, its door on
 * the side `cote` (away from the twin house), the path from the gate to the step, a hedge either
 * side of the gate, a mailbox in the door's colour, a flower bed under the window, their thing in
 * the garden, a tree behind now and then, and `plaque` (a mesh) over the door. `facade` is the
 * house front's z in the lot.
 */
export function maisonDeVoisin({ couleurs, cote, l, p, facade, plaque }) {
  const g = new THREE.Group()
  const maison = pavillon({
    L,
    P,
    couleur: couleurs.mur,
    toit: couleurs.toit,
    volets: couleurs.volets,
    porte: couleurs.porte,
    cotePorte: cote,
  })
  maison.scale.setScalar(ECHELLE)
  a(maison, 0, 0.17, facade - PROFONDEUR_MAISON / 2)
  g.add(maison)
  const porte = cote * PORTE_MAISON
  const bord = p / 2 - 0.2
  // The step and the path to the gate.
  g.add(a(boite(0.9, 0.08, 0.36, 0.03, C.pierreOmbre), porte, 0.24, facade + 0.18))
  const allee = boite(0.56, 0.04, bord - facade - 0.36, 0.02, C.dalle)
  allee.castShadow = false
  g.add(a(allee, porte, 0.235, (facade + 0.36 + bord) / 2))
  // A low hedge along the front, open at the gate, with its two white posts.
  const haie = mat('#5f9e55', { roughness: 0.9 })
  const gauche = -l / 2 + 0.2
  const droite = l / 2 - 0.2
  for (const [de, vers] of [
    [gauche, porte - 0.42],
    [porte + 0.42, droite],
  ]) {
    if (vers - de < 0.2) continue
    g.add(a(boite(vers - de, 0.34, 0.26, 0.1, haie), (de + vers) / 2, 0.38, bord - 0.18))
  }
  for (const s of [-1, 1])
    g.add(a(boite(0.12, 0.5, 0.12, 0.03, C.cadre), porte + s * 0.38, 0.45, bord - 0.18))
  // Half of the hedge between this garden and the twin one.
  g.add(
    a(
      boite(0.12, 0.3, bord - facade - 0.1, 0.05, haie),
      -cote * (l / 2 - 0.06),
      0.36,
      (facade + bord) / 2 - 0.1,
    ),
  )
  // The mailbox on the street side of the hedge, right of the gate, in the door's colour.
  const boiteAuxLettres = new THREE.Group()
  boiteAuxLettres.add(a(cylindre(0.025, 0.025, 0.5, C.fer, 8), 0, 0.25, 0))
  boiteAuxLettres.add(a(boite(0.3, 0.2, 0.24, 0.05, couleurs.porte), 0, 0.58, 0))
  a(boiteAuxLettres, porte + 0.62, 0.2, bord - 0.02)
  g.add(boiteAuxLettres)
  // The flower bed under the window.
  const fenetre = -cote * (L / 4 + 0.1) * ECHELLE
  g.add(a(boite(0.95, 0.08, 0.3, 0.03, '#9b7a5c'), fenetre, 0.25, facade + 0.2))
  const fleur = mat(couleurs.fleurs)
  for (let i = 0; i < 4; i++) {
    const s = maille(new THREE.SphereGeometry(0.085, 6, 4), fleur)
    s.castShadow = false
    g.add(a(s, fenetre - 0.33 + i * 0.22, 0.34 + (i % 2) * 0.03, facade + 0.2))
  }
  // Their thing, in the garden on the window's side.
  g.add(
    a(
      objetDuJardin(couleurs.jardin, couleurs),
      -cote * 0.62,
      0.23,
      (facade + 0.55 + bord - 0.45) / 2,
    ),
  )
  // A lamp by the door.
  g.add(a(boite(0.12, 0.18, 0.1, 0.03, '#fff1cc'), porte + cote * 0.48, 1.62, facade + 0.06))
  // The name over the door.
  if (plaque) {
    a(plaque, 0, 0.17 + 1.74 * ECHELLE, facade + 0.035)
    g.add(plaque)
  }
  if (couleurs.arbre)
    g.add(a(arbre(0, 0, 0.72, 1), cote * (l / 2 - 0.55), 0.2, facade - PROFONDEUR_MAISON - 0.3))
  return g
}

/** The half of a block with no player in it: lawn and two trees, nobody's. */
export function jardinSansMaison({ l, p }) {
  const g = new THREE.Group()
  g.add(a(arbre(0, 0, 0.85, 0), -l / 6, 0.2, -p / 5))
  g.add(a(arbre(0, 0, 0.75, 2), l / 6, 0.2, p / 8))
  return g
}

/** The lawn of a block of players' houses, the same as a calm block's. */
export function pelouseDeBloc(l, p) {
  return boite(l - 0.4, 0.06, p - 0.4, 0.25, C.herbe)
}
