// Where work happens: the office's meeting room (an interview, the Monday meeting, a raise) and
// the incubator's pitch room, three investors behind their table.
import * as THREE from 'three'
import { a, boite, cylindre, mat } from '../kit.js'
import { carrelage, fenetreMurGauche, fond, plante, piece } from '../interieur.js'
import { ecranMural, fauteuilBureau, ordinateur, panneau, table, verre } from '../mobilier.js'
import { PLATEAU, surSiege } from './amenagement.js'
import { lumiereInterieure, place, vue } from './commun.js'

/**
 * Places: `presentateur` (standing at the screen), `manager` (head of the table), `collegue1` to
 * `collegue3` (seated), `candidat` and `recruteur` (facing each other across the table).
 */
export function bureau(scene) {
  fond(scene, '#16335e', '#001636')
  const L = 9
  const P = 7.5
  scene.add(piece({ l: L, p: P, h: 3.4, mur: '#eef1f6', soubassement: 0, sol: new THREE.MeshStandardMaterial({ map: carrelage('#d9dee8', '#cfd6e2', [5, 5]), roughness: 0.6 }) }))
  // A glass wall onto the open space, on the left.
  const vitre = boite(0.06, 2.6, 5.6, 0.02, mat('#bcd6f0', { transparent: true, opacity: 0.35, roughness: 0.1 }))
  a(vitre, -L / 2 + 0.05, 1.4, -0.4)
  scene.add(vitre)
  for (let i = 0; i < 5; i++) scene.add(a(boite(0.08, 2.7, 0.06, 0.01, '#d8dee8'), -L / 2 + 0.06, 1.4, -3.1 + i * 1.35))
  scene.add(fenetreMurGauche(2.6, 1.7, 1.2, 1.6, -L / 2))
  const ecran = ecranMural(2.2, 1.25)
  a(ecran, -0.6, 1.75, -P / 2 + 0.06)
  scene.add(ecran)
  const t = table(3.6, 1.3, '#f4f1ea', PLATEAU, '#cfd4de')
  a(t, 0.2, 0, -0.4)
  scene.add(t)
  scene.add(a(ordinateur(), 1.55, PLATEAU + 0.03, -0.75))
  scene.add(a(verre(), -0.4, PLATEAU + 0.03, -0.2))
  scene.add(a(verre(), 1.4, PLATEAU + 0.03, 0.0))
  scene.add(a(boite(0.3, 0.02, 0.22, 0.01, '#fbfbf8'), -0.9, PLATEAU + 0.04, 0.0))
  // Chairs: one at the head, three along the far side, two face to face for an interview.
  const sieges = [
    [2.35, -0.4, -Math.PI / 2],
    [-0.7, -1.4, 0],
    [0.4, -1.4, 0],
    [1.5, -1.4, 0],
    [0.2, 0.75, Math.PI],
  ]
  for (const [x, z, r] of sieges) {
    const f = fauteuilBureau()
    f.rotation.y = r
    a(f, x, 0, z)
    scene.add(f)
  }
  place(scene, 'manager', 2.35, surSiege(), -0.4, -Math.PI / 2, { assis: true })
  place(scene, 'collegue1', -0.7, surSiege(), -1.4, 0, { assis: true })
  place(scene, 'collegue2', 0.4, surSiege(), -1.4, 0, { assis: true })
  place(scene, 'collegue3', 1.5, surSiege(), -1.4, 0, { assis: true })
  place(scene, 'recruteur', 0.4, surSiege(), -1.4, 0, { assis: true })
  place(scene, 'candidat', 0.2, surSiege(), 0.75, Math.PI, { assis: true })
  place(scene, 'presentateur', -2.1, 0, -2.2, 0.45)
  scene.add(plante(3.8, -3.1, 1.4))
  scene.add(plante(-3.6, 2.8, 1.1))
  lumiereInterieure(scene, { cle: [-8, 10, 7], etendue: 8, ciel: '#f4f7ff', sol: '#3a3f4a' })
  return {
    vue: 'large',
    vues: {
      large: vue([4.6, 6.4, 8.6], [-0.2, 0.9, -0.8], 34),
      // Over the candidate's shoulder, high and back enough that their head stays in a corner:
      // closer, on a tall phone, it filled a third of the picture (2026-12-24).
      entretien: vue([1.0, 2.5, 3.2], [0.4, 0.95, -1.4], 34),
      presentation: vue([2.0, 2.4, 3.4], [-1.6, 1.5, -2.2], 36),
    },
  }
}

/**
 * Places: `orateur` (standing by the screen), `investisseur1` to `investisseur3` (behind the
 * table), `public1` to `public6` (the Demo Day audience, seated in front).
 */
export function incubateur(scene) {
  fond(scene, '#1d2b45', '#0b1220')
  const L = 10
  const P = 8
  scene.add(piece({ l: L, p: P, h: 3.8, mur: '#d97a5e', soubassement: 0, sol: new THREE.MeshStandardMaterial({ color: '#c9ced8', roughness: 0.7 }) }))
  // Brick lines on the back wall.
  for (let j = 0; j < 12; j++) scene.add(a(boite(L, 0.02, 0.02, 0.005, '#c46a50'), 0, 0.3 + j * 0.3, -P / 2 + 0.01))
  // The slides on the left wall, the sign on the back wall above the investors.
  const ecran = ecranMural(2.6, 1.45, { barres: ['#22b066', '#22b066', '#FFBD59', '#FF5E01', '#114DA8'] })
  ecran.rotation.y = Math.PI / 2
  a(ecran, -L / 2 + 0.06, 2.0, -0.6)
  scene.add(ecran)
  const enseigne = panneau('DEMO DAY', 2.4, 0.4, { fond: '#001636', encre: '#FFBD59', taille: 150 })
  a(enseigne, 0.4, 3.1, -P / 2 + 0.06)
  scene.add(enseigne)
  // The investors' table at the back, facing the speaker and the camera.
  const t = table(3.4, 0.9, '#2b2f3a', PLATEAU, '#2b2f3a')
  a(t, 0.4, 0, -1.6)
  scene.add(t)
  for (let i = 0; i < 3; i++) {
    const x = -0.6 + i * 1.0
    const f = fauteuilBureau('#FF5E01')
    a(f, x, 0, -2.35)
    scene.add(f)
    place(scene, `investisseur${i + 1}`, x, surSiege(), -2.35, 0, { assis: true })
    scene.add(a(verre(), x + 0.25, PLATEAU + 0.03, -1.4))
  }
  place(scene, 'orateur', 0.2, 0, 0.9, Math.PI - 0.2)
  scene.add(a(cylindre(0.35, 0.35, 0.02, '#FFBD59', 24), 0.2, 0.011, 0.9))
  // Two short rows of chairs on the right for the Demo Day audience, turned to the speaker.
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < 3; i++) {
      const x = 2.6 + r * 0.95
      const z = -0.6 + i * 0.85
      const f = fauteuilBureau('#33415c')
      f.rotation.y = -Math.PI / 2 - 0.3
      a(f, x, 0, z)
      scene.add(f)
      place(scene, `public${r * 3 + i + 1}`, x, surSiege(), z, -Math.PI / 2 - 0.3, { assis: true })
    }
  }
  scene.add(plante(4.3, -3.4, 1.5))
  lumiereInterieure(scene, { cle: [-7, 11, 8], etendue: 9, ciel: '#fff1e6', sol: '#3a2a22' })
  return {
    vue: 'large',
    vues: {
      large: vue([3.0, 5.0, 8.6], [0.0, 1.0, -1.0], 34),
      pitch: vue([1.4, 2.0, 3.2], [0.0, 1.4, -1.6], 36),
      investisseurs: vue([0.6, 1.8, 1.6], [0.4, 1.3, -2.3], 38),
    },
  }
}
