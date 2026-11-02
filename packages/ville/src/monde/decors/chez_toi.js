// The player's flat: a studio under the roof with the mirror for the morning warm-up, the frames of
// the cases won, the desk, the sofa, the robe on its stand.
import * as THREE from 'three'
import { a, boite, cylindre, mat, maille, sphere } from '../kit.js'
import { fenetreMurGauche, fond, parquet, piece, plante } from '../interieur.js'
import { lumiereInterieure, place, vue } from './commun.js'

function livres(n, x0, y, z, couleurs) {
  const g = new THREE.Group()
  let x = x0
  for (let i = 0; i < n; i++) {
    const l = 0.07 + ((i * 37) % 5) * 0.012
    const h = 0.32 + ((i * 53) % 4) * 0.04
    g.add(a(boite(l, h, 0.24, 0.01, couleurs[i % couleurs.length]), x + l / 2, y + h / 2, z))
    x += l + 0.008
  }
  return g
}

function cadre(texteHaut, couleur = '#114DA8') {
  const g = new THREE.Group()
  g.add(a(boite(0.62, 0.8, 0.05, 0.02, '#c9a14a'), 0, 0, 0))
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 340
  const x = c.getContext('2d')
  x.fillStyle = '#fbf6ec'
  x.fillRect(0, 0, 256, 340)
  x.fillStyle = couleur
  x.beginPath()
  x.arc(128, 150, 70, 0, Math.PI * 2)
  x.fill()
  x.fillStyle = '#001636'
  x.fillRect(40, 250, 176, 26)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  const p = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.66), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }))
  a(p, 0, 0, 0.03)
  g.add(p)
  return g
}

/** Places: `miroir` (facing the mirror), `bureau` (seated at the desk), `canape` (seated). */
export function chezToi(scene) {
  fond(scene, '#16335e', '#001636')
  const L = 7.2
  const P = 6.2
  scene.add(piece({ l: L, p: P, h: 3.4, mur: '#f4e7d2', soubassement: 0, sol: new THREE.MeshStandardMaterial({ map: parquet('#d2ab82', [2.5, 2.5]), roughness: 0.55 }) }))
  // Skirting boards.
  scene.add(a(boite(L, 0.14, 0.05, 0.01, '#fbf6ec'), 0, 0.07, -P / 2 + 0.03))
  scene.add(a(boite(0.05, 0.14, P, 0.01, '#fbf6ec'), -L / 2 + 0.03, 0.07, 0))
  scene.add(fenetreMurGauche(1.4, 1.75, 1.2, 1.6, -L / 2))

  // The mirror on the left wall, with its warm light: the warm-up spot.
  const miroir = new THREE.Group()
  miroir.add(a(boite(0.08, 1.9, 1.0, 0.04, '#c9a14a'), 0, 0, 0))
  miroir.add(a(boite(0.09, 1.76, 0.86, 0.03, mat('#e6f0fa', { roughness: 0.15, metalness: 0.1, emissive: '#cfe3f7', emissiveIntensity: 0.35 })), 0.01, 0, 0))
  for (let i = 0; i < 5; i++) miroir.add(a(sphere(0.04, mat('#fff5d6', { emissive: '#ffe9a8', emissiveIntensity: 1 }), 10), 0.06, 0.95, -0.36 + i * 0.18))
  a(miroir, -L / 2 + 0.06, 1.35, -1.4)
  scene.add(miroir)
  const tapisMiroir = cylindre(0.55, 0.55, 0.02, '#FFBD59', 32)
  a(tapisMiroir, -L / 2 + 1.0, 0.01, -1.4)
  scene.add(tapisMiroir)

  // Back wall: shelves with books and the trophies, three frames.
  scene.add(a(boite(2.6, 0.07, 0.32, 0.02, '#8a5a3c'), 0.9, 1.25, -P / 2 + 0.17))
  scene.add(a(boite(2.6, 0.07, 0.32, 0.02, '#8a5a3c'), 0.9, 1.85, -P / 2 + 0.17))
  scene.add(livres(14, -0.35, 1.29, -P / 2 + 0.2, ['#114DA8', '#FF5E01', '#2f6b55', '#FFBD59', '#7a4e8c', '#e85d4a']))
  scene.add(livres(6, 1.25, 1.89, -P / 2 + 0.2, ['#33415c', '#c9775a', '#86c06a']))
  const coupe = new THREE.Group()
  coupe.add(a(cylindre(0.13, 0.05, 0.18, mat('#e9bf62', { metalness: 0.6, roughness: 0.25 }), 20), 0, 0.22, 0))
  coupe.add(a(cylindre(0.03, 0.03, 0.1, mat('#e9bf62', { metalness: 0.6, roughness: 0.25 }), 10), 0, 0.09, 0))
  coupe.add(a(boite(0.18, 0.05, 0.12, 0.01, '#5e3a26'), 0, 0.03, 0))
  a(coupe, 0.55, 1.89, -P / 2 + 0.2)
  scene.add(coupe)
  const c1 = cadre('', '#FF5E01')
  a(c1, -2.3, 2.35, -P / 2 + 0.05)
  scene.add(c1)
  const c2 = cadre('', '#114DA8')
  a(c2, -1.5, 2.45, -P / 2 + 0.05)
  scene.add(c2)

  // The desk with a laptop and a lamp.
  const bureau = new THREE.Group()
  bureau.add(a(boite(1.7, 0.07, 0.75, 0.02, '#e9dcc6'), 0, 0.82, 0))
  for (const x of [-0.78, 0.78]) for (const z of [-0.32, 0.32]) bureau.add(a(cylindre(0.025, 0.025, 0.8, '#2b2f3a', 8), x, 0.4, z))
  const ecran = boite(0.6, 0.38, 0.03, 0.02, '#2b2f3a')
  ecran.rotation.x = -0.25
  a(ecran, -0.2, 1.06, -0.15)
  bureau.add(ecran, a(boite(0.62, 0.02, 0.4, 0.01, '#cfd4de'), -0.2, 0.87, 0.05))
  bureau.add(a(cylindre(0.07, 0.09, 0.03, '#FF5E01', 16), 0.55, 0.87, -0.15), a(cylindre(0.012, 0.012, 0.4, '#2b2f3a', 8), 0.55, 1.07, -0.15))
  bureau.add(a(cylindre(0.05, 0.14, 0.12, mat('#FF5E01', { roughness: 0.5 }), 20), 0.55, 1.29, -0.1))
  bureau.add(a(cylindre(0.09, 0.08, 0.1, '#ffffff', 16), 0.25, 0.9, 0.18))
  a(bureau, 2.2, 0, -P / 2 + 0.55)
  scene.add(bureau)
  const chaise = new THREE.Group()
  chaise.add(a(boite(0.48, 0.07, 0.46, 0.04, '#114DA8'), 0, 0.5, 0), a(boite(0.48, 0.5, 0.07, 0.04, '#114DA8'), 0, 0.8, 0.22))
  chaise.add(a(cylindre(0.03, 0.03, 0.45, '#2b2f3a', 8), 0, 0.25, 0))
  a(chaise, 2.0, 0, -P / 2 + 1.3)
  chaise.rotation.y = 0.3
  scene.add(chaise)

  // The sofa, the rug and the low table.
  const tapis = cylindre(1.45, 1.45, 0.02, '#cfdcf2', 48)
  a(tapis, 1.0, 0.01, 1.0)
  scene.add(tapis)
  const canape = new THREE.Group()
  canape.add(a(boite(2.3, 0.42, 0.95, 0.12, '#FF5E01'), 0, 0.33, 0))
  canape.add(a(boite(2.3, 0.62, 0.28, 0.12, '#e8540a'), 0, 0.68, -0.36))
  for (const x of [-1.08, 1.08]) canape.add(a(boite(0.26, 0.55, 0.95, 0.1, '#e8540a'), x, 0.45, 0))
  for (const x of [-0.5, 0.5]) canape.add(a(boite(0.95, 0.14, 0.7, 0.07, '#ff7a2e'), x, 0.6, 0.06))
  canape.add(a(boite(0.4, 0.36, 0.14, 0.07, '#FFBD59'), -0.65, 0.84, -0.18))
  canape.rotation.y = -Math.PI / 2
  a(canape, 2.85, 0, 1.0)
  scene.add(canape)
  const table = new THREE.Group()
  table.add(a(cylindre(0.45, 0.45, 0.06, '#8a5a3c', 32), 0, 0.4, 0), a(cylindre(0.06, 0.08, 0.38, '#5e3a26', 12), 0, 0.2, 0))
  table.add(a(boite(0.32, 0.03, 0.24, 0.01, '#114DA8'), 0.05, 0.45, 0.02))
  a(table, 1.2, 0, 1.1)
  scene.add(table)
  scene.add(plante(-2.95, -2.5, 1.5))
  scene.add(plante(3.25, -0.35, 1.0))
  // The robe on its stand by the door: the job, waiting.
  const portant = new THREE.Group()
  portant.add(a(cylindre(0.025, 0.03, 1.9, '#5e3a26', 10), 0, 0.95, 0), a(cylindre(0.22, 0.25, 0.05, '#5e3a26', 16), 0, 0.03, 0))
  const robe = maille(new THREE.LatheGeometry([[0, 0.3], [0.24, 0.32], [0.2, 0.9], [0.16, 1.4], [0.09, 1.55], [0, 1.56]].map(([r, y]) => new THREE.Vector2(r, y)), 32), '#1b1c22')
  robe.scale.z = 0.6
  robe.position.z = 0.12
  portant.add(robe)
  portant.add(a(boite(0.08, 0.12, 0.02, 0.01, '#fbfbf8'), -0.03, 1.38, 0.26), a(boite(0.08, 0.12, 0.02, 0.01, '#fbfbf8'), 0.06, 1.38, 0.26))
  a(portant, -1.75, 0, -2.65)
  portant.rotation.y = 0.2
  scene.add(portant)
  // A reading lamp beside the sofa.
  const lampe = new THREE.Group()
  lampe.add(a(cylindre(0.02, 0.02, 1.5, '#2b2f3a', 8), 0, 0.75, 0), a(cylindre(0.18, 0.2, 0.04, '#2b2f3a', 16), 0, 0.02, 0))
  lampe.add(a(cylindre(0.14, 0.26, 0.3, mat('#fff1d0', { emissive: '#ffe2a0', emissiveIntensity: 0.6 }), 24), 0, 1.6, 0))
  a(lampe, 3.0, 0, 2.55)
  scene.add(lampe)

  place(scene, 'miroir', -L / 2 + 1.1, 0, -1.25, -Math.PI / 2 + 0.35, { echelle: 1.15 })
  place(scene, 'bureau', 2.0, 0.08, -P / 2 + 1.25, Math.PI + 0.3, { assis: true, echelle: 1.1 })
  place(scene, 'canape', 2.7, 0.18, 1.0, -Math.PI / 2, { assis: true, echelle: 1.1 })

  lumiereInterieure(scene, { cle: [-8, 10, 7], etendue: 8, intensite: 2.4, sol: '#4a3a30' })
  return {
    vue: 'large',
    vues: {
      large: vue([3.9, 7.6, 10.2], [-0.1, 0.9, -0.3], 34),
      miroir: vue([0.4, 2.2, 0.6], [-L / 2 + 0.2, 1.6, -1.4], 40),
    },
  }
}
