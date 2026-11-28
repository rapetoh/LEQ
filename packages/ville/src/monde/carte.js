// The whole city: twenty-two places on three rings of blocks around the square, a fourth ring of
// low houses and gardens so the town goes on past the edge of the screen, the countryside beyond
// the outer boulevard, the free lots where a place Rebecca creates can stand, and where each
// place's door opens onto the street.
import * as THREE from 'three'
import { a, boite, maille } from './kit.js'
import {
  C,
  arbre,
  banc,
  cafe,
  fontaine,
  hasard,
  immeuble,
  incubateur,
  jardiniere,
  lampadaire,
  passagePieton,
  plan,
  radio,
  remettreHasard,
  terrasse,
  tiretsRoute,
  tribunal,
  trottoir,
  velo,
  voiture,
} from './batiments.js'
import {
  bureau,
  caisse,
  fac,
  kiosque,
  lieuKit,
  mairie,
  marche,
  salleDesFetes,
  theatre,
} from './batiments2.js'
import {
  auditorium,
  banque,
  bibliotheque,
  cabinet,
  ecole,
  gare,
  musee,
  quartierCalme,
  restaurant,
  stade,
  studioTv,
} from './batiments3.js'
import { JARDIN_MAISON, PORTE_MAISON, PROFONDEUR_MAISON } from './voisins.js'

// The grid: a square of 2·P0, roads of width RL, blocks of width B, RANGS rings of blocks.
const P0 = 3.4
const RL = 2.2
const B = 6
const B1 = P0 + RL
const RANGS = 4
/** The road lines' distances from the centre, on both axes, both signs: the square's, then one past each ring. */
export const ANNEAUX = [
  P0 + RL / 2,
  ...Array.from({ length: RANGS }, (_, k) => B1 + (k + 1) * B + k * RL + RL / 2),
]
const CB = [0, ...Array.from({ length: RANGS }, (_, k) => B1 + k * (B + RL) + B / 2)]
/** Half the town's width, the outer boulevard included: the countryside starts there. */
export const BORD_VILLE = ANNEAUX[RANGS] + RL / 2
export const ECHELLE_PERSO = 1.4

export function centre(k) {
  return Math.sign(k) * CB[Math.abs(k)]
}
function taille(k) {
  return k === 0 ? 2 * P0 : B
}

/**
 * Where each place stands: its block, the side its door faces (`z` or `x`, towards +), how high
 * its marker floats. The first rings hold what opens early; the later places stand further out,
 * along the diagonal the phone shows top to bottom, so the whole list fits « Toute la ville ».
 */
export const LIEUX = {
  tribunal: { bloc: [0, -1], face: 'z', y: 5.4 },
  radio: { bloc: [-1, -1], face: 'z', y: 6.9 },
  mairie: { bloc: [1, -1], face: 'z', y: 7.4 },
  cafe: { bloc: [-1, 0], face: 'x', y: 6.0 },
  chez_toi: { bloc: [1, 0], face: 'z', y: 6.4 },
  incubateur: { bloc: [0, 1], face: 'z', y: 4.6 },
  marche: { bloc: [-1, 1], face: 'z', y: 3.6 },
  parc: { bloc: [1, 1], face: 'z', y: 3.4 },
  bureau: { bloc: [0, -2], face: 'z', y: 8.6 },
  salle_des_fetes: { bloc: [-2, 0], face: 'x', y: 4.6 },
  fac: { bloc: [2, 0], face: 'z', y: 5.8 },
  theatre: { bloc: [-2, -1], face: 'x', y: 5.6 },
  gare: { bloc: [2, 1], face: 'z', y: 5.2 },
  restaurant: { bloc: [1, 2], face: 'x', y: 5.5 },
  bibliotheque: { bloc: [-2, -2], face: 'z', y: 5.6 },
  ecole: { bloc: [2, 2], face: 'z', y: 6.0 },
  cabinet: { bloc: [0, 2], face: 'z', y: 5.4 },
  banque: { bloc: [-2, -3], face: 'z', y: 5.6 },
  musee: { bloc: [-3, -1], face: 'x', y: 5.3 },
  studio_tv: { bloc: [-3, -2], face: 'z', y: 6.2 },
  stade: { bloc: [3, 3], face: 'z', y: 5.1 },
  auditorium: { bloc: [3, 1], face: 'x', y: 5.5 },
}

/** Every block of the grid but the square. */
function blocs() {
  const tous = []
  for (let bx = -RANGS; bx <= RANGS; bx++) {
    for (let bz = -RANGS; bz <= RANGS; bz++) if (bx !== 0 || bz !== 0) tous.push([bx, bz])
  }
  return tous
}

/** The blocks no place uses: where a created place may stand, nearest to the square first. */
export function lotsLibres(ajoutes = []) {
  const pris = new Set([...Object.values(LIEUX), ...ajoutes].map((l) => l.bloc.join(',')))
  const lots = blocs().filter((b) => !pris.has(b.join(',')))
  return lots.sort(
    (p, q) => Math.max(Math.abs(p[0]), Math.abs(p[1])) - Math.max(Math.abs(q[0]), Math.abs(q[1])),
  )
}

/** At most this many players' houses in a city (« Le quartier », docs/VILLE.md): two per block. */
export const MAX_VOISINS = 24

/** A block of the outer ring: the calm houses, or the players' houses. */
export function anneauExterieur([bx, bz]) {
  return Math.max(Math.abs(bx), Math.abs(bz)) === RANGS
}

/**
 * The part of the outer ring « Toute la ville » shows on every phone. That view is 48 metres wide
 * (page/carte.ts, LARGEUR_VILLE) around the town's middle, so a block more than 18 metres across
 * the screen from it runs off a side, and one more than 36 metres up or down it slides under the
 * header or the bottom of the screen on a short phone. The ring's four corners do one or the
 * other: a house there is a house nobody finds.
 */
const VU_EN_TRAVERS = 18
const VU_EN_LONG = 36

/**
 * How far a block's middle stands outside that part, in metres; 0 inside it. A metre across
 * counts ten: the sides are cut on every phone, while a taller phone shows more of the length.
 */
function horsDeVue([bx, bz]) {
  const x = centre(bx)
  const z = centre(bz)
  const travers = Math.max(0, Math.abs(x - z) * Math.SQRT1_2 - VU_EN_TRAVERS)
  const long = Math.max(0, Math.abs(x + z) * Math.SQRT1_2 - VU_EN_LONG)
  return Math.round((10 * travers + long) * 10) / 10
}

/**
 * The lots of the players' houses: the outer ring's blocks that no place uses, those « Toute la
 * ville » shows first, then those nearest to it (`horsDeVue`), and at equal distance from the view
 * nearest home first (from home's door to the block's middle). Each block is cut in two lots side
 * by side whose houses face +z, the lot nearer home first. Two lots per block, `MAX_VOISINS` lots
 * at most.
 * Each lot says where its house stands, where its player waits at the door, the path a visitor
 * walks from the street, where the visitor stops and which way they turn there.
 */
export function lotsDuQuartier(ajoutes = []) {
  const pris = new Set([...Object.values(LIEUX), ...ajoutes].map((l) => l.bloc.join(',')))
  const chezToi = acces(LIEUX.chez_toi.bloc, LIEUX.chez_toi.face).porte
  const distance = (x, z) => Math.hypot(x - chezToi.x, z - chezToi.z)
  const candidats = blocs()
    .filter((b) => anneauExterieur(b) && !pris.has(b.join(',')))
    .map(([bx, bz]) => ({
      bloc: [bx, bz],
      dehors: horsDeVue([bx, bz]),
      d: distance(centre(bx), centre(bz)),
    }))
    .sort(
      (p, q) => p.dehors - q.dehors || p.d - q.d || p.bloc[0] - q.bloc[0] || p.bloc[1] - q.bloc[1],
    )
  const lots = []
  for (const { bloc } of candidats) {
    const [bx, bz] = bloc
    const cx = centre(bx)
    const cz = centre(bz)
    const lx = taille(bx)
    const lz = taille(bz)
    // The lawn's front edge, the house's front, the door on the side away from the twin house.
    const bord = cz + lz / 2 - 0.2
    const facade = bord - JARDIN_MAISON
    const paire = [-1, 1].map((cote) => {
      const x = cx + (cote * lx) / 4
      const porte = x + cote * PORTE_MAISON
      return {
        bloc,
        cote,
        centre: { x: cx, z: cz },
        l: lx / 2,
        p: lz,
        x,
        z: facade - PROFONDEUR_MAISON / 2,
        facade,
        seuil: { x: porte, z: facade + 0.42 },
        // Through the gate, then a step aside on the path: the visitor and the player both show.
        allee: [{ x: porte, z: bord + 0.15 }],
        porte: { x: porte - 0.35, z: facade + 1.4 },
        cap: 2.5,
        rue: { x: porte, z: cz + lz / 2 + RL / 2 },
      }
    })
    paire.sort((p, q) => distance(p.seuil.x, p.seuil.z) - distance(q.seuil.x, q.seuil.z))
    lots.push(...paire)
    if (lots.length >= MAX_VOISINS) break
  }
  return lots.slice(0, MAX_VOISINS)
}

/** A place's door on the sidewalk, and the point of the street in front of it. */
export function acces(bloc, face) {
  const [bx, bz] = bloc
  const x = centre(bx)
  const z = centre(bz)
  if (face === 'x') {
    const bord = x + taille(bx) / 2
    return { porte: { x: bord - 0.35, z }, rue: { x: bord + RL / 2, z } }
  }
  const bord = z + taille(bz) / 2
  return { porte: { x, z: bord - 0.35 }, rue: { x, z: bord + RL / 2 } }
}

/** The four crossings out of the square, where the character steps onto the streets. */
export const SORTIES_PLACE = [
  { x: 0, z: ANNEAUX[0] },
  { x: 0, z: -ANNEAUX[0] },
  { x: ANNEAUX[0], z: 0 },
  { x: -ANNEAUX[0], z: 0 },
]

/** Where the player stands when they are on the square. */
export const DEPART = { x: 0.2, z: 2.1 }

/** Who waits outside which place, and where (local to the door, metres). */
export const HOTES = {
  cafe: { cle: 'ines', decalage: [0.4, -1.6], cap: 1.1 },
  tribunal: { cle: 'retor', decalage: [1.6, -0.2], cap: 0.5 },
  bureau: { cle: 'karim', decalage: [-1.2, -0.1], cap: 0.6 },
  theatre: { cle: 'lea', decalage: [-0.2, 1.2], cap: 1.4 },
  radio: { cle: 'sam', decalage: [1.3, -0.1], cap: 0.3 },
  marche: { cle: 'mamadou', decalage: [-0.6, -0.4], cap: 0.2 },
  incubateur: { cle: 'diallo', decalage: [1.4, 0.0], cap: 0.4 },
  fac: { cle: 'okafor', decalage: [1.3, -0.1], cap: 0.5 },
  mairie: { cle: 'maire', decalage: [-1.3, 0.0], cap: 0.4 },
  gare: { cle: 'chef_gare', decalage: [-0.9, -0.45], cap: 0.5 },
  restaurant: { cle: 'patron_resto', decalage: [-0.55, 0.5], cap: 1.1 },
  bibliotheque: { cle: 'bibliothecaire', decalage: [0.7, -0.5], cap: 0.5 },
  ecole: { cle: 'maitresse', decalage: [0.1, -0.3], cap: 0.6 },
  cabinet: { cle: 'medecin', decalage: [0.1, -0.15], cap: 0.5 },
  banque: { cle: 'banquiere', decalage: [1.35, -0.4], cap: 0.4 },
  musee: { cle: 'guide_musee', decalage: [-0.4, -0.9], cap: 1.2 },
  studio_tv: { cle: 'presentatrice', decalage: [0.6, -0.7], cap: 0.5 },
  stade: { cle: 'coach', decalage: [0, -0.03], cap: 0.6 },
  auditorium: { cle: 'organisatrice', decalage: [-0.45, 1.35], cap: 1.1 },
}

function dallage() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const x = c.getContext('2d')
  x.fillStyle = C.dalle
  x.fillRect(0, 0, 256, 256)
  x.strokeStyle = 'rgba(150,120,80,0.16)'
  x.lineWidth = 3
  for (let i = 0; i <= 4; i++) {
    x.beginPath()
    x.moveTo(i * 64, 0)
    x.lineTo(i * 64, 256)
    x.stroke()
    x.beginPath()
    x.moveTo(0, i * 64)
    x.lineTo(256, i * 64)
    x.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(3.5, 3.5)
  return t
}

/**
 * Builds the city in `scene`. `ajoutes` are the places created from the admin: a block and the
 * settings of `lieuKit`. Answers each place's position, door and street point, and its hit box
 * for taps, and the calm blocks of the outer ring by their coordinates (`"bx,bz"`).
 */
export function construireVille(scene, { ajoutes = [] } = {}) {
  remettreHasard()
  // The meadow all around, the town's asphalt inside the outer boulevard.
  scene.add(plan(320, 320, '#a6cf84', 0))
  scene.add(plan(2 * BORD_VILLE, 2 * BORD_VILLE, C.route, 0.004))
  scene.add(a(boite(2 * P0, 0.16, 2 * P0, 0.08, C.bordure), 0, 0.08, 0))
  const dalles = maille(
    new THREE.PlaneGeometry(2 * P0 - 0.2, 2 * P0 - 0.2),
    new THREE.MeshStandardMaterial({ map: dallage(), roughness: 0.9 }),
    { ombre: false },
  )
  dalles.rotation.x = -Math.PI / 2
  dalles.position.y = 0.165
  scene.add(dalles)

  const pris = new Set([...Object.values(LIEUX), ...ajoutes].map((l) => l.bloc.join(',')))
  const libres = []
  for (const [bx, bz] of blocs()) {
    scene.add(trottoir(centre(bx), centre(bz), taille(bx), taille(bz)))
    if (!pris.has(`${bx},${bz}`)) libres.push([bx, bz])
  }
  for (const k of ANNEAUX) {
    for (const s of [-1, 1]) {
      scene.add(tiretsRoute(-BORD_VILLE, s * k, BORD_VILLE, s * k))
      scene.add(tiretsRoute(s * k, -BORD_VILLE, s * k, BORD_VILLE))
    }
  }
  for (const k of [-1, 1]) {
    scene.add(passagePieton(0, k * ANNEAUX[0], 3.2, 'x'))
    scene.add(passagePieton(k * ANNEAUX[0], 0, 3.2, 'z'))
  }

  // Past the boulevard: a row of plane trees on the verge, then trees scattered in the fields.
  const verge = BORD_VILLE + 1.6
  const n = Math.round((2 * verge) / 4.6)
  for (let i = 0; i <= n; i++) {
    const t = -verge + (2 * verge * i) / n
    const cotes =
      i === 0 || i === n
        ? [
            [t, -verge],
            [t, verge],
          ]
        : [
            [t, -verge],
            [t, verge],
            [-verge, t],
            [verge, t],
          ]
    for (const [x, z] of cotes)
      scene.add(a(arbre(0, 0, 1.05 + hasard() * 0.2, Math.floor(hasard() * 3)), x, 0, z))
  }
  for (let i = 0; i < 70; i++) {
    const angle = hasard() * Math.PI * 2
    const r = BORD_VILLE + 4 + hasard() * 22
    const x = Math.cos(angle) * r
    const z = Math.sin(angle) * r
    if (Math.max(Math.abs(x), Math.abs(z)) < BORD_VILLE + 4) continue
    scene.add(a(arbre(0, 0, 0.9 + hasard() * 0.45, Math.floor(hasard() * 3)), x, 0, z))
  }

  // The square.
  scene.add(fontaine(0, 0))
  for (const [x, z] of [
    [-2.5, -2.5],
    [2.5, -2.5],
    [-2.5, 2.5],
    [2.5, 2.5],
  ])
    scene.add(a(arbre(0, 0, 0.95, Math.abs(x + z) % 3), x, 0.17, z))
  scene.add(banc(-2.65, 0, Math.PI / 2))
  scene.add(banc(0, -2.7, 0))
  for (const [x, z] of [
    [-3.1, -3.1],
    [3.1, -3.1],
    [-3.1, 3.1],
    [3.1, 3.1],
  ])
    scene.add(a(lampadaire(0, 0), x, 0.17, z))

  const position = (cle) => [centre(LIEUX[cle].bloc[0]), centre(LIEUX[cle].bloc[1])]
  const poser = (cle, objet, { dx = 0, dz = 0, rot = 0, echelle = 1 } = {}) => {
    const [x, z] = position(cle)
    objet.rotation.y = rot
    if (typeof echelle === 'number') objet.scale.setScalar(echelle)
    else objet.scale.set(...echelle)
    a(objet, x + dx, 0.17, z + dz)
    scene.add(objet)
    return objet
  }
  poser('tribunal', tribunal(), { dz: -0.35, echelle: 0.78 })
  poser('radio', radio(), { dz: -0.4 })
  poser('mairie', mairie(), { dz: -0.3, echelle: 0.8 })
  poser('cafe', cafe(), { dx: -0.75, rot: Math.PI / 2 })
  const ter = terrasse()
  ter.rotation.y = Math.PI / 2
  ter.scale.setScalar(0.9)
  a(ter, -B1 - 0.75, 0.17, 0.1)
  scene.add(ter)
  poser('chez_toi', immeuble({ L: 4.6, P: 3.8, couleur: '#f7d3ae', toit: '#c7714d' }), { dz: -0.9 })
  poser('incubateur', incubateur(), { dz: -0.2, echelle: [0.95, 0.8, 0.85] })
  poser('marche', marche(), { dz: -0.6, echelle: 0.9 })
  poser('bureau', bureau(), { dz: -0.4 })
  poser('salle_des_fetes', salleDesFetes(), { dx: -0.4, rot: Math.PI / 2, echelle: 0.85 })
  poser('fac', fac(), { dz: -0.5, echelle: 0.85 })
  poser('theatre', theatre(), { dx: -0.3, rot: Math.PI / 2, echelle: 0.85 })
  poser('gare', gare(), { echelle: 0.92 })
  poser('restaurant', restaurant(), { rot: Math.PI / 2, echelle: 0.9 })
  poser('bibliotheque', bibliotheque(), { echelle: 0.9 })
  poser('ecole', ecole(), { echelle: 0.92 })
  poser('cabinet', cabinet(), { echelle: 0.95 })
  poser('banque', banque(), { echelle: 0.9 })
  poser('musee', musee(), { rot: Math.PI / 2, echelle: 0.9 })
  poser('studio_tv', studioTv(), { echelle: 0.92 })
  poser('stade', stade())
  poser('auditorium', auditorium(), { rot: Math.PI / 2, echelle: 0.9 })

  // The park: lawn, trees, the bandstand and the crate.
  const [px, pz] = position('parc')
  scene.add(a(boite(B - 0.4, 0.06, B - 0.4, 0.3, C.herbe), px, 0.2, pz))
  scene.add(a(boite(0.9, 0.07, B - 0.4, 0.05, C.dalle), px - 1.4, 0.205, pz))
  for (const [x, z] of [
    [-2.2, -2.1],
    [2.0, -2.0],
    [-2.1, 2.2],
    [2.1, 2.0],
    [1.9, 0.1],
  ])
    scene.add(a(arbre(0, 0, 0.95 + hasard() * 0.25, Math.floor(hasard() * 3)), px + x, 0.2, pz + z))
  const k = kiosque()
  k.scale.setScalar(0.8)
  a(k, px + 0.4, 0.2, pz - 0.6)
  scene.add(k)
  scene.add(a(caisse(), px - 1.4, 0.24, pz + 1.3))
  scene.add(banc(px - 0.6, pz + 2.0, Math.PI))

  // The places created from the admin, each on its lot, facing +z.
  for (const l of ajoutes) {
    const b = lieuKit(l.reglages)
    a(b, centre(l.bloc[0]), 0.17, centre(l.bloc[1]) - 0.5)
    scene.add(b)
  }

  // Street life.
  scene.add(jardiniere(-B1 - 0.5, -2.6, 1.2))
  scene.add(jardiniere(-B1 - 0.5, 2.6, 1.2))
  for (const [x, z] of [
    [-B1 - 0.6, -B1 - 0.8],
    [-3.0, B1 + 0.7],
    [3.0, B1 + 0.7],
    [B1 + 5.2, 2.6],
    [-3.0, -B1 - 0.6],
  ]) {
    scene.add(a(arbre(0, 0, 0.85 + hasard() * 0.2, Math.floor(hasard() * 3)), x, 0.17, z))
  }
  for (const [x, z] of [
    [-3.6, -B1 - 0.3],
    [3.6, -B1 - 0.3],
    [B1 + 0.3, -3.6],
    [B1 + 0.3, 3.6],
    [-B1 - 0.3, 3.6],
  ])
    scene.add(a(lampadaire(0, 0), x, 0.17, z))
  scene.add(velo(B1 + 0.9, 2.55, 0.1, C.orange))
  scene.add(velo(B1 + 1.5, 2.55, 0.1, C.bleu))
  scene.add(voiture(-ANNEAUX[0] + 0.55, -CB[1] - 1.5, Math.PI / 2, '#e8705a'))
  scene.add(voiture(ANNEAUX[0] - 0.55, CB[1] + 0.5, -Math.PI / 2, '#7fb3e8'))
  scene.add(voiture(-CB[1] + 1.2, ANNEAUX[0] - 0.55, 0, '#f2c14e'))
  scene.add(voiture(CB[2] - 1.0, -ANNEAUX[1] + 0.55, 0, '#86c06a'))
  scene.add(voiture(-ANNEAUX[1] + 0.55, CB[2] - 2.0, Math.PI / 2, '#e85d4a'))
  scene.add(voiture(-8.0, ANNEAUX[2] - 0.55, 0, '#7fb3e8'))
  scene.add(voiture(ANNEAUX[3] - 0.55, -6.0, -Math.PI / 2, '#f2c14e'))
  scene.add(voiture(-20.0, -ANNEAUX[4] + 0.55, 0, '#e8705a'))

  // Every free block of the first three rings is a street of ordinary buildings, muted so the
  // places stand out, or now and then a garden. The fourth ring is lower: houses and gardens.
  const couleurs = ['#efe8dc', '#ece6de', '#e4e8ee', '#eee4dc', '#e6ebe0']
  const portes = ['#8fa3c4', '#9aa8bf', '#b3a596']
  // Each block of the outer ring is kept apart by its coordinates: a player's house takes its
  // place when the neighbourhood is drawn, and the seeded draws stay the same either way.
  const calmes = new Map()
  for (const [bx, bz] of libres) {
    const cx = centre(bx),
      cz = centre(bz),
      lx = taille(bx),
      lz = taille(bz)
    if (anneauExterieur([bx, bz])) {
      const calme = quartierCalme(cx, cz, lx, lz)
      scene.add(calme)
      calmes.set(`${bx},${bz}`, calme)
      continue
    }
    if (hasard() < 0.18) {
      scene.add(a(boite(lx - 0.4, 0.06, lz - 0.4, 0.3, C.herbe), cx, 0.2, cz))
      for (let i = 0; i < 4; i++)
        scene.add(
          a(
            arbre(0, 0, 0.9 + hasard() * 0.3, Math.floor(hasard() * 3)),
            cx - lx / 3 + hasard() * ((lx * 2) / 3),
            0.2,
            cz - lz / 3 + hasard() * ((lz * 2) / 3),
          ),
        )
      continue
    }
    const nx = Math.max(1, Math.round(lx / 5))
    const nz = Math.max(1, Math.round(lz / 5))
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const x = cx - lx / 2 + (lx / nx) * (i + 0.5)
        const z = cz - lz / 2 + (lz / nz) * (j + 0.5)
        const b = immeuble({
          etages: 1 + Math.floor(hasard() * 2),
          L: lx / nx - 1.2,
          P: lz / nz - 1.4,
          porte: portes[Math.floor(hasard() * portes.length)],
          couleur: couleurs[Math.floor(hasard() * couleurs.length)],
          numero: String(2 + Math.floor(hasard() * 40)),
          toit: ['#9aa6ba', '#a6b0c2', '#8f9cb2'][Math.floor(hasard() * 3)],
        })
        a(b, x, 0.17, z - 0.3)
        scene.add(b)
      }
    }
  }

  // What the runtime needs: positions, doors, street points, hit boxes.
  const lieux = {}
  const tous = [
    ...Object.entries(LIEUX).map(([cle, l]) => [cle, l]),
    ...ajoutes.map((l) => [
      l.cle,
      { bloc: l.bloc, face: 'z', y: 1.5 + l.reglages.etages * 1.1 + 1.6 },
    ]),
  ]
  for (const [cle, l] of tous) {
    const x = centre(l.bloc[0])
    const z = centre(l.bloc[1])
    const { porte, rue } = acces(l.bloc, l.face)
    const demi = Math.min(taille(l.bloc[0]), taille(l.bloc[1])) / 2
    const boiteTap = new THREE.Box3(
      new THREE.Vector3(x - demi, 0, z - demi),
      new THREE.Vector3(x + demi, l.y, z + demi),
    )
    lieux[cle] = { x, z, y: l.y, porte, rue, boite: boiteTap }
  }
  return { lieux, calmes }
}

/** The map's orthographic camera, looking down at 48° from the south-east. */
export function cameraCarte(l, h, { cx = -0.9, cz = -0.9, largeur = 18.5, elevation = 48 } = {}) {
  const hauteur = (largeur * h) / l
  const cam = new THREE.OrthographicCamera(
    -largeur / 2,
    largeur / 2,
    hauteur / 2,
    -hauteur / 2,
    0.1,
    500,
  )
  orienterCamera(cam, cx, cz, elevation)
  return cam
}

export function orienterCamera(cam, cx, cz, elevation = 48) {
  const el = THREE.MathUtils.degToRad(elevation)
  const az = THREE.MathUtils.degToRad(45)
  cam.position.set(
    cx + 120 * Math.cos(el) * Math.sin(az),
    120 * Math.sin(el),
    cz + 120 * Math.cos(el) * Math.cos(az),
  )
  cam.lookAt(cx, 0, cz)
  cam.updateMatrixWorld()
}
