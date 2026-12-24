// The party hall, inside: long tables under string lights, the guests, the person standing with a
// glass to give the toast; and a call's other end, the person who is on the line.
import * as THREE from 'three'
import { a, boite, cylindre, mat, sphere } from '../kit.js'
import { carrelage, fenetreMurGauche, fond, piece, plante } from '../interieur.js'
import { chaise, fauteuilBureau, guirlande, ordinateur, tableNappee, telephoneFixe, verre } from '../mobilier.js'
import { PLATEAU, surSiege } from './amenagement.js'
import { lumiereInterieure, place, vue } from './commun.js'

/**
 * Places: `orateur` (standing at the head table, a glass in hand), `honneur1`, `honneur2` (seated
 * beside: the couple, the one turning thirty), `invite1` to `invite10` (the two long tables).
 */
export function salleDesFetes(scene) {
  fond(scene, '#2a1f3a', '#0b0812')
  const L = 12
  const P = 9.5
  scene.add(piece({ l: L, p: P, h: 3.8, mur: '#f7e7c4', soubassement: 1.0, boiserie: '#c7714d', sol: new THREE.MeshStandardMaterial({ map: carrelage('#efe4d2', '#e2d3bb', [6, 5]), roughness: 0.6 }) }))
  for (const z of [-2.4, 1.2]) scene.add(fenetreMurGauche(z, 2.1, 1.2, 1.8, -L / 2))
  for (let i = 0; i < 4; i++) scene.add(guirlande([-L / 2 + 0.3, 3.5, -P / 2 + 1 + i * 2.2], [L / 2 - 0.3, 3.5, -P / 2 + 1.6 + i * 2.2], { ampoules: 18, creux: 0.45 }))
  // The head table across the back, the two long tables down the room.
  const tete = tableNappee(4.2, 0.9, '#fbf8f2')
  a(tete, 0, 0, -P / 2 + 1.6)
  scene.add(tete)
  for (const x of [-1.2, 0.4, 1.2]) scene.add(a(verre('#e7f0f7', '#f4d35e'), x, PLATEAU + 0.03, -P / 2 + 1.5))
  const gateau = new THREE.Group()
  gateau.add(a(cylindre(0.28, 0.3, 0.2, '#fbf6ec', 24), 0, 0.1, 0), a(cylindre(0.2, 0.22, 0.16, '#f2c9b8', 24), 0, 0.28, 0))
  gateau.add(a(sphere(0.04, mat('#e8463a'), 10), 0, 0.4, 0))
  a(gateau, -0.4, PLATEAU + 0.02, -P / 2 + 1.55)
  scene.add(gateau)
  for (const [nom, x] of [['honneur1', -1.0], ['honneur2', 1.0]]) {
    const c = chaise('#c7714d')
    a(c, x, 0, -P / 2 + 1.0)
    scene.add(c)
    place(scene, nom, x, surSiege(), -P / 2 + 1.0, 0, { assis: true })
  }
  place(scene, 'orateur', 2.6, 0, -P / 2 + 1.5, -0.5)
  let k = 0
  for (const x of [-2.6, 2.6]) {
    const t = tableNappee(1.1, 4.2, '#fbf8f2')
    a(t, x, 0, 0.6)
    scene.add(t)
    for (let i = 0; i < 5; i++) {
      const z = -1.0 + i * 0.85
      for (const cote of [-1, 1]) {
        if (k >= 10) break
        const cx = x + cote * 0.85
        const c = chaise(cote < 0 ? '#114DA8' : '#FF5E01')
        c.rotation.y = cote * -Math.PI / 2
        a(c, cx, 0, z)
        scene.add(c)
        place(scene, `invite${k + 1}`, cx, surSiege(), z, cote * -Math.PI / 2, { assis: true })
        scene.add(a(verre('#e7f0f7', '#a8323a'), x + cote * 0.3, PLATEAU + 0.03, z))
        k++
      }
    }
  }
  scene.add(plante(-5.3, -4.0, 1.4))
  scene.add(plante(5.2, -4.0, 1.4))
  lumiereInterieure(scene, { cle: [-7, 11, 7], etendue: 9, intensite: 2.3, ciel: '#ffe9cf', sol: '#3a2a22' })
  return {
    vue: 'large',
    vues: {
      large: vue([3.6, 5.4, 9.0], [0.2, 1.0, -1.4], 36),
      orateur: vue([0.6, 2.0, -0.6], [2.6, 1.6, -3.3], 40),
      salle: vue([2.4, 2.4, -3.0], [-0.6, 0.9, 1.6], 44),
    },
  }
}

/** Places: `appelant` (at a desk, the phone or a headset), seen up close. */
export function telephone(scene, options = {}) {
  fond(scene, options.fond ?? '#e8eef9', options.fondBas ?? '#c7d3e8')
  const L = 5
  const P = 4
  scene.add(piece({ l: L, p: P, h: 3.0, mur: options.mur ?? '#eef1f6', soubassement: 0, sol: new THREE.MeshStandardMaterial({ color: '#c9ced8', roughness: 0.7 }) }))
  scene.add(fenetreMurGauche(-0.4, 1.7, 1.2, 1.4, -L / 2))
  // The desk between the caller and the camera: we see them across it.
  scene.add(a(boite(1.6, 0.06, 0.8, 0.02, '#e9dcc6'), 0.2, PLATEAU, -0.2))
  scene.add(a(boite(0.08, PLATEAU, 0.7, 0.02, '#2b2f3a'), -0.5, PLATEAU / 2, -0.2))
  scene.add(a(boite(0.08, PLATEAU, 0.7, 0.02, '#2b2f3a'), 0.9, PLATEAU / 2, -0.2))
  const o = ordinateur()
  o.rotation.y = Math.PI
  scene.add(a(o, 0.55, PLATEAU + 0.03, -0.05))
  scene.add(a(telephoneFixe(), -0.2, PLATEAU + 0.03, -0.25))
  const f = fauteuilBureau()
  a(f, 0.2, 0, -0.95)
  scene.add(f)
  place(scene, 'appelant', 0.2, surSiege(), -0.95, 0, { assis: true, echelle: 1.1 })
  scene.add(plante(1.8, -1.5, 1.2))
  lumiereInterieure(scene, { cle: [-6, 9, 7], etendue: 6, ciel: '#f4f7ff', sol: '#3a3f4a' })
  return {
    vue: 'appel',
    vues: {
      appel: vue([0.6, 2.0, 3.2], [0.2, 1.15, -0.9], 34),
      large: vue([2.6, 3.4, 4.6], [0.1, 1.0, -0.4], 34),
    },
  }
}

/** Places: `modele`, facing the camera on a round stand: the character being made. */
export function portrait(scene) {
  fond(scene, '#e8eef9', '#c7d3e8')
  const socle = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.18, 40), new THREE.MeshStandardMaterial({ color: '#f6f3ef', roughness: 0.7 }))
  socle.position.y = 0.09
  socle.receiveShadow = true
  scene.add(socle)
  place(scene, 'modele', 0, 0.18, 0, 0, { echelle: 1.3 })
  lumiereInterieure(scene, { cle: [-4, 9, 7], etendue: 4, intensite: 2.4, ciel: '#f4f7ff', sol: '#c7d3e8' })
  return {
    vue: 'face',
    vues: {
      face: vue([0, 1.75, 5.2], [0, 1.15, 0], 30),
      tete: vue([0, 1.85, 2.4], [0, 1.45, 0], 28),
    },
  }
}
