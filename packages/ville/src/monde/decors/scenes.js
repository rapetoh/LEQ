// Where a voice goes out to an audience: the radio studio, on air, and the theatre's stage.
import * as THREE from 'three'
import { a, boite, cylindre, mat } from '../kit.js'
import { fond, parquet, piece } from '../interieur.js'
import { faisceau, fauteuilBureau, gradins, micro, panneau, panneauxAcoustiques, rideaux, table } from '../mobilier.js'
import { ASSISE, PLATEAU, surSiege } from './amenagement.js'
import { lumiereInterieure, place, vue } from './commun.js'

/**
 * Places: `animateur` (at the main microphone), `invite` (across the desk), `realisateur` (behind
 * the glass of the control room).
 */
export function radio(scene) {
  fond(scene, '#1d2b45', '#0b1220')
  const L = 8.5
  const P = 7
  scene.add(piece({ l: L, p: P, h: 3.3, mur: '#5b6b8a', soubassement: 0, sol: new THREE.MeshStandardMaterial({ color: '#6b7488', roughness: 0.8 }) }))
  const panneaux = panneauxAcoustiques(6, 3, '#3f4d6b')
  a(panneaux, 0.6, 0.9, -P / 2 + 0.1)
  scene.add(panneaux)
  // The control room behind glass, on the left, its producer at the desk.
  scene.add(a(boite(0.1, 1.5, 3.2, 0.02, mat('#9fc4ea', { transparent: true, opacity: 0.3, roughness: 0.1 })), -L / 2 + 0.6, 1.75, -1.2))
  scene.add(a(boite(0.12, 0.08, 3.3, 0.02, '#1b1c22'), -L / 2 + 0.6, 2.5, -1.2))
  scene.add(a(boite(0.12, 0.08, 3.3, 0.02, '#1b1c22'), -L / 2 + 0.6, 1.0, -1.2))
  scene.add(a(boite(0.9, 0.08, 2.6, 0.02, '#1b1c22'), -L / 2 + 0.2, PLATEAU + 0.1, -1.2))
  const siegeRegie = fauteuilBureau('#33415c', { h: ASSISE + 0.1 })
  siegeRegie.rotation.y = Math.PI / 2
  scene.add(a(siegeRegie, -L / 2 + 0.25, 0, -1.2))
  place(scene, 'realisateur', -L / 2 + 0.25, surSiege(ASSISE + 0.1), -1.2, Math.PI / 2, { assis: true })
  // The on-air light above the door.
  const allume = boite(1.3, 0.34, 0.1, 0.06, mat('#e8463a', { emissive: '#ff3b2e', emissiveIntensity: 0.9 }))
  a(allume, 2.4, 2.8, -P / 2 + 0.08)
  scene.add(allume)
  const sur = panneau('SUR ANTENNE', 1.15, 0.24, { fond: '#e8463a', encre: '#ffffff', taille: 160 })
  a(sur, 2.4, 2.8, -P / 2 + 0.14)
  scene.add(sur)
  // The round desk with two microphones on arms.
  const bureau = new THREE.Group()
  bureau.add(a(cylindre(1.25, 1.25, 0.08, '#e9dcc6', 40), 0, PLATEAU - 0.04, 0))
  bureau.add(a(cylindre(0.9, 1.0, PLATEAU - 0.08, '#2b2f3a', 32), 0, (PLATEAU - 0.08) / 2, 0))
  const m1 = micro({ bureau: true })
  a(m1, -0.2, PLATEAU, 0.6)
  m1.rotation.y = Math.PI + 0.4
  const m2 = micro({ bureau: true })
  a(m2, 0.25, PLATEAU, -0.6)
  m2.rotation.y = 0.5
  bureau.add(m1, m2)
  for (const [x, z] of [[-0.55, 0.15], [0.6, -0.1]]) bureau.add(a(boite(0.3, 0.22, 0.02, 0.01, '#1b1c22'), x, PLATEAU + 0.1, z))
  a(bureau, 0.8, 0, -0.4)
  scene.add(bureau)
  for (const [x, z, r] of [[0.4, 0.95, Math.PI + 0.35], [1.2, -1.75, 0.15]]) {
    const f = fauteuilBureau('#FF5E01')
    f.rotation.y = r
    a(f, x, 0, z)
    scene.add(f)
  }
  place(scene, 'animateur', 0.4, surSiege(), 0.95, Math.PI + 0.35, { assis: true })
  place(scene, 'invite', 1.2, surSiege(), -1.75, 0.15, { assis: true })
  lumiereInterieure(scene, { cle: [-6, 10, 8], etendue: 8, intensite: 2.8, ciel: '#f2f5ff', sol: '#3a3f4a' })
  return {
    vue: 'large',
    vues: {
      large: vue([2.8, 4.2, 6.4], [0.6, 1.0, -0.8], 36),
      micro: vue([2.0, 1.9, 2.6], [0.6, 1.3, -0.6], 38),
      invite: vue([-0.4, 1.9, 1.9], [1.4, 1.3, -1.5], 38),
    },
  }
}

/**
 * Places: `scene` (centre stage), `metteuse` (front row, the director), `spectateur1` to
 * `spectateur14` (the audience, backs to the camera in the wide view).
 */
export function theatre(scene) {
  fond(scene, '#14102a', '#05030f')
  const L = 11
  // The stage: a raised wooden floor, curtains, footlights, a spotlight on the speaker.
  scene.add(a(boite(L, 0.9, 5, 0.05, '#2a1f1a'), 0, 0.45, -2.5))
  const plancher = new THREE.Mesh(new THREE.BoxGeometry(L - 0.2, 0.06, 4.8), new THREE.MeshStandardMaterial({ map: parquet('#a8774f', [4, 2]), roughness: 0.55 }))
  a(plancher, 0, 0.93, -2.5)
  plancher.receiveShadow = true
  scene.add(plancher)
  scene.add(a(boite(L, 4.6, 0.3, 0.05, '#1a1220'), 0, 2.3 + 0.9, -5.1))
  const r = rideaux(L - 1, 4.2, '#a8323a')
  a(r, 0, 0.96, -4.6)
  scene.add(r)
  for (let i = 0; i < 9; i++) scene.add(a(boite(0.18, 0.08, 0.1, 0.02, mat('#fff2c4', { emissive: '#ffd66b', emissiveIntensity: 1 })), -4 + i, 0.98, -0.2))
  const f = faisceau(5.4, 0.95)
  a(f, 0, 0.96, -2.4)
  scene.add(f)
  place(scene, 'scene', 0, 0.96, -2.4, 0, { echelle: 1.15 })
  // The audience on tiered seats in front of the stage.
  const { groupe, places } = gradins({ rangs: 2, n: 7, ecart: 0.8, profondeur: 1.0, pas: 0.3, couleur: '#7a1f2a', sol: '#2a1f1a' })
  groupe.rotation.y = Math.PI
  a(groupe, 0, 0, 1.6)
  scene.add(groupe)
  places.forEach((p, i) => place(scene, `spectateur${i + 1}`, -p.x, p.y, 1.6 - p.z, Math.PI, { assis: true }))
  place(scene, 'metteuse', -3.6, 0, 0.6, Math.PI - 0.6)
  scene.add(a(table(0.9, 0.6, '#2b2f3a'), -3.9, 0, 1.2))
  lumiereInterieure(scene, { cle: [0, 12, 4], etendue: 8, intensite: 2.4, ciel: '#3a3050', sol: '#0b0812' })
  return {
    vue: 'large',
    vues: {
      large: vue([0.5, 4.6, 9.2], [0, 1.8, -2.4], 34),
      scene: vue([0.4, 2.4, 2.4], [0, 2.0, -2.4], 34),
      public: vue([0.3, 2.5, -1.4], [0, 0.8, 2.4], 40),
    },
  }
}
