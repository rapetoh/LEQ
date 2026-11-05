// The station hall: the departure board and the clock on the back wall, the ticket windows, the
// information desk where the announcements are made, benches and travellers with their luggage.
import * as THREE from 'three'
import { a, boite, cylindre, mat, maille, seg } from '../kit.js'
import { carrelage, fond, piece, plante } from '../interieur.js'
import { METAL, micro, panneau } from '../mobilier.js'
import { lumiereInterieure, place, vue } from './commun.js'

const L = 7.5
const P = 9
const H = 5.2
const FER = '#35564f'
const VITRE = mat('#cfe6ff', { emissive: '#bfdcff', emissiveIntensity: 0.55, roughness: 0.2 })
const VERRE = mat('#d9ecff', { transparent: true, opacity: 0.22, roughness: 0.05 })

/** A half disc of glass in a vertical plane facing +z (or +x with `cote`), its flat side down. */
function demiDisque(r, materiau, cote = false) {
  const m = maille(new THREE.CylinderGeometry(r, r, 0.08, seg(28), 1, false, cote ? 0 : Math.PI / 2, Math.PI), materiau, { ombre: false })
  if (cote) m.rotation.z = Math.PI / 2
  else m.rotation.x = Math.PI / 2
  return m
}

/** A tall arched window on the left wall: glass, iron frame, a few mullions. */
function fenetreArche(z, largeur = 1.6, hauteur = 2.2) {
  const g = new THREE.Group()
  const r = largeur / 2
  g.add(a(boite(0.1, hauteur, largeur, 0.02, VITRE), 0, hauteur / 2, 0))
  g.add(a(demiDisque(r, VITRE, true), 0, hauteur, 0))
  g.add(a(boite(0.14, hauteur + r, 0.06, 0.01, FER), 0.03, (hauteur + r) / 2, 0))
  for (const y of [hauteur * 0.36, hauteur * 0.72, hauteur]) g.add(a(boite(0.14, 0.06, largeur, 0.01, FER), 0.03, y, 0))
  g.add(a(boite(0.16, 0.08, largeur + 0.2, 0.02, '#fbf6ec'), 0.04, 0, 0))
  return a(g, -L / 2 + 0.06, 0.9, z)
}

/** The departure board: the times in yellow, the cities in white, the platform in a box. */
function tableauDeparts(l = 3.4, h = 1.5) {
  const g = new THREE.Group()
  g.add(a(boite(l + 0.16, h + 0.16, 0.12, 0.04, '#1b1c22'), 0, 0, 0))
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = Math.round((1024 * h) / l)
  const x = c.getContext('2d')
  x.fillStyle = '#0f2347'
  x.fillRect(0, 0, c.width, c.height)
  x.fillStyle = '#16305e'
  x.fillRect(0, 0, c.width, 92)
  x.fillStyle = '#ffd23f'
  x.font = '800 60px Manrope'
  x.textBaseline = 'middle'
  x.fillText('DÉPARTS', 36, 50)
  const lignes = [
    ['14h32', 'Lyon Part-Dieu', '3'],
    ['14h45', 'Marseille', '7'],
    ['15h02', 'Bordeaux', '1'],
    ['15h10', 'Lille Flandres', '4'],
    ['15h26', 'Nantes', '2'],
  ]
  const pas = (c.height - 110) / lignes.length
  lignes.forEach(([heure, ville, voie], i) => {
    const y = 110 + pas * (i + 0.5)
    x.fillStyle = i % 2 ? '#13295a' : '#0f2347'
    x.fillRect(0, y - pas / 2, c.width, pas)
    x.font = '800 44px Manrope'
    x.fillStyle = '#ffd23f'
    x.fillText(heure, 36, y)
    x.fillStyle = '#ffffff'
    x.font = '700 44px Manrope'
    x.fillText(ville, 210, y)
    x.strokeStyle = '#ffffff'
    x.lineWidth = 4
    x.strokeRect(c.width - 110, y - 30, 64, 60)
    x.font = '800 42px Manrope'
    x.fillText(voie, c.width - 92, y + 2)
  })
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  const ecran = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.55, roughness: 0.5 }))
  a(ecran, 0, 0, 0.065)
  g.add(ecran)
  return g
}

/** The station clock: a white face in a green iron ring. */
function horloge(r = 0.42) {
  const g = new THREE.Group()
  const cadran = cylindre(r, r, 0.08, mat('#fbf8f2', { emissive: '#fff6e0', emissiveIntensity: 0.25 }), 32)
  cadran.rotation.x = Math.PI / 2
  g.add(cadran)
  const anneau = maille(new THREE.TorusGeometry(r, 0.05, seg(8, 4), seg(32)), FER)
  g.add(anneau)
  const aiguille = (longueur, angle, epaisseur) => {
    const m = boite(epaisseur, longueur, 0.02, 0.005, '#1b1c22')
    m.geometry.translate(0, longueur / 2, 0)
    m.rotation.z = -angle
    return a(m, 0, 0, 0.06)
  }
  g.add(aiguille(r * 0.55, Math.PI * 2 * (2.5 / 12), 0.05), aiguille(r * 0.8, Math.PI * 2 * (32 / 60), 0.035))
  return g
}

/** A station bench: wooden slats on an iron frame, seat at a seated figure's height. */
function banc(longueur = 2.2) {
  const g = new THREE.Group()
  g.add(a(boite(longueur, 0.06, 0.44, 0.02, '#a8774f'), 0, 0.2, 0))
  g.add(a(boite(longueur, 0.32, 0.06, 0.02, '#a8774f'), 0, 0.44, -0.21))
  for (const x of [-longueur / 2 + 0.12, longueur / 2 - 0.12]) g.add(a(boite(0.06, 0.6, 0.46, 0.02, FER), x, 0.28, -0.01))
  return g
}

/** A wheeled suitcase standing, its handle out. */
function valise(couleur, h = 0.42) {
  const g = new THREE.Group()
  g.add(a(boite(0.3, h, 0.18, 0.05, couleur), 0, h / 2 + 0.03, 0))
  g.add(a(boite(0.18, 0.28, 0.02, 0.01, METAL), 0, h + 0.17, -0.06))
  return g
}

/** The yellow ticket validator on its post. */
function composteur() {
  const g = new THREE.Group()
  g.add(a(cylindre(0.04, 0.05, 0.8, METAL, 10), 0, 0.4, 0))
  g.add(a(boite(0.26, 0.3, 0.2, 0.05, '#f2c230'), 0, 0.92, 0))
  g.add(a(boite(0.14, 0.03, 0.04, 0.01, '#1b1c22'), 0, 0.96, 0.1))
  return g
}

/**
 * Places: `micro` (at the information desk's microphone), `guichet` (the agent behind the ticket
 * window), `client` (facing the agent), `voyageur1` to `voyageur8` (seated on the benches or
 * standing with their luggage).
 */
export function gare(scene) {
  fond(scene, '#1d2b45', '#0b1220')
  scene.add(piece({ l: L, p: P, h: H, mur: '#efe3cc', soubassement: 0.9, boiserie: '#5d7a70', sol: new THREE.MeshStandardMaterial({ map: carrelage('#e9e1d1', '#dcd1bd', [4, 5]), roughness: 0.6 }) }))

  // The back wall: the glazed lunette high up with the clock, the board, the ticket windows.
  const xL = 0.2
  const lunette = demiDisque(1.8, VITRE)
  a(lunette, xL, 3.2, -P / 2 + 0.05)
  scene.add(lunette)
  for (let i = 0; i < 5; i++) {
    const barre = boite(0.07, 1.8, 0.08, 0.01, FER)
    barre.geometry.translate(0, 0.9, 0)
    barre.rotation.z = (i / 4) * Math.PI - Math.PI / 2
    scene.add(a(barre, xL, 3.2, -P / 2 + 0.1))
  }
  scene.add(a(boite(3.8, 0.12, 0.12, 0.02, FER), xL, 3.2, -P / 2 + 0.1))
  const h = horloge()
  a(h, xL, 3.72, -P / 2 + 0.2)
  scene.add(h)

  const tableau = tableauDeparts(2.4, 1.25)
  a(tableau, 1.45, 2.1, -P / 2 + 0.1)
  scene.add(tableau)

  // The ticket windows: a counter along the back wall, two windows under glass, the second closed.
  const xG = -1.75
  const zG = -P / 2 + 0.95
  scene.add(a(boite(3.2, 0.62, 0.5, 0.04, '#c9a27a'), xG, 0.31, zG))
  scene.add(a(boite(3.3, 0.06, 0.6, 0.02, '#8a5a3c'), xG, 0.65, zG))
  scene.add(a(boite(3.2, 0.9, 0.04, 0.01, VERRE), xG, 1.13, zG + 0.02))
  for (const x of [-1.6, 0, 1.6]) scene.add(a(boite(0.08, 0.95, 0.08, 0.02, FER), xG + x, 1.12, zG + 0.02))
  scene.add(a(boite(3.3, 0.34, 0.14, 0.03, FER), xG, 1.75, zG + 0.02))
  const enseigne = panneau('GUICHETS', 1.6, 0.24, { fond: '#35564f', encre: '#ffffff', taille: 120 })
  a(enseigne, xG, 1.75, zG + 0.1)
  scene.add(enseigne)
  // The closed window, its blind down; a terminal on the open one.
  scene.add(a(boite(1.48, 0.82, 0.03, 0.01, '#d8cfbf'), xG + 0.8, 1.1, zG - 0.03))
  const terminal = boite(0.36, 0.24, 0.03, 0.01, METAL)
  terminal.rotation.y = 0.5
  scene.add(a(terminal, xG - 1.3, 0.84, zG - 0.1))
  scene.add(a(boite(0.08, 0.14, 0.06, 0.01, METAL), xG - 1.3, 0.72, zG - 0.12))
  place(scene, 'guichet', xG - 0.8, 0, zG - 0.6, 0)
  place(scene, 'client', xG - 0.95, 0, zG + 0.8, Math.PI + 0.12)

  // The left wall: an arched window, the information desk where the announcements are made.
  scene.add(fenetreArche(1.4, 1.5, 2.1))
  const xA = -L / 2 + 0.75
  const zA = -1.2
  scene.add(a(boite(0.5, 0.5, 1.5, 0.04, '#35564f'), xA + 0.4, 0.25, zA))
  scene.add(a(boite(0.6, 0.06, 1.6, 0.02, '#c9a27a'), xA + 0.4, 0.53, zA))
  const m = micro({ bureau: true })
  m.rotation.y = -Math.PI / 2 + 0.35
  a(m, xA + 0.5, 0.56, zA - 0.3)
  scene.add(m)
  scene.add(a(boite(0.3, 0.02, 0.22, 0.01, '#fbfbf8'), xA + 0.42, 0.57, zA + 0.42))
  const accueil = panneau('ACCUEIL', 1.2, 0.3, { fond: '#f2c230', encre: '#1b1c22', taille: 150 })
  accueil.rotation.y = Math.PI / 2
  a(accueil, -L / 2 + 0.07, 2.0, zA)
  scene.add(accueil)
  place(scene, 'micro', xA - 0.05, 0, zA, Math.PI / 2 - 0.3)

  // The hall: two benches back to back, the travellers, their luggage, the validator.
  const xB = 0.9
  const zB = -0.1
  const devant = banc()
  a(devant, xB, 0, zB + 0.28)
  scene.add(devant)
  const derriere = banc()
  derriere.rotation.y = Math.PI
  a(derriere, xB, 0, zB - 0.28)
  scene.add(derriere)
  place(scene, 'voyageur1', xB - 0.55, 0.17, zB + 0.3, 0, { assis: true })
  place(scene, 'voyageur2', xB + 0.55, 0.17, zB + 0.3, 0, { assis: true })
  place(scene, 'voyageur3', xB + 0.3, 0.17, zB - 0.3, Math.PI, { assis: true })
  scene.add(a(valise('#e85d4a'), xB - 1.3, 0, zB + 0.4))
  scene.add(a(valise('#114DA8', 0.36), xB + 1.05, 0, zB - 0.55))

  // Standing: one reading the board, a couple with their cases, one at the validator, one
  // listening near the desk, one waiting by the window.
  place(scene, 'voyageur4', 1.5, 0, -2.6, Math.PI + 0.15)
  scene.add(a(valise('#86c06a'), 2.05, 0, -2.5))
  const c = composteur()
  a(c, 2.45, 0, -1.6)
  scene.add(c)
  place(scene, 'voyageur5', 2.05, 0, -1.2, -2.3)
  place(scene, 'voyageur6', 2.2, 0, 1.4, -0.75)
  place(scene, 'voyageur7', 1.4, 0, 1.85, 0.75)
  scene.add(a(valise('#FFBD59'), 2.75, 0, 1.6))
  scene.add(a(valise('#7a4e8c', 0.5), 0.9, 0, 2.25))
  place(scene, 'voyageur8', -1.3, 0, 1.1, -2.2)
  scene.add(a(valise('#2b3550', 0.46), -0.85, 0, 1.4))

  scene.add(plante(-L / 2 + 0.55, 3.2, 1.2))
  lumiereInterieure(scene, { cle: [6, 12, 9], etendue: 9, intensite: 2.4, ciel: '#fff3e0', sol: '#3a2f28' })
  return {
    vue: 'large',
    vues: {
      large: vue([0.9, 8.4, 11.6], [-0.5, 1.0, -0.8], 52),
      micro: vue([0.6, 1.75, 1.6], [-3.0, 1.0, -1.25], 46),
      guichet: vue([0.3, 1.9, 2.4], [-2.45, 1.0, -3.3], 42),
    },
  }
}
