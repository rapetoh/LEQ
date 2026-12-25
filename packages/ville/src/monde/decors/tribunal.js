// The courtroom: the judge at the back under the RF medallion, the clerk at her desk, the bar
// where the person pleads, the other side's table, the public benches. A civil hearing has a
// single judge; the jury box is there only at the cour d'assises (`options.jury`).
import * as THREE from 'three'
import { a, boite, cylindre, groupe, mat, maille } from '../kit.js'
import { cage, fenetreMurGauche, fond, piece, plante, texture } from '../interieur.js'
import { ASSISE, surSiege } from './amenagement.js'
import { lumiereInterieure, place, vue } from './commun.js'

const BOIS = '#8a5a3c'
const BOIS_SOMBRE = '#5e3a26'
const VELOURS = '#a8323a'
const L = 11
const P = 9.5

function siege(couleur = VELOURS) {
  const g = new THREE.Group()
  g.add(a(boite(0.62, 0.12, 0.6, 0.05, couleur), 0, 0.5, 0))
  g.add(a(boite(0.62, 0.9, 0.12, 0.05, couleur), 0, 0.95, -0.28))
  for (const x of [-0.26, 0.26]) for (const z of [-0.24, 0.24]) g.add(a(cylindre(0.03, 0.03, 0.5, BOIS_SOMBRE, 8), x, 0.25, z))
  return g
}

function table(largeur = 2.2) {
  const t = new THREE.Group()
  t.add(a(boite(largeur, 0.08, 0.9, 0.03, BOIS), 0, 0.92, 0))
  t.add(a(boite(largeur - 0.1, 0.8, 0.06, 0.02, BOIS_SOMBRE), 0, 0.5, 0.4))
  for (const x of [-largeur / 2 + 0.1, largeur / 2 - 0.1]) t.add(a(boite(0.08, 0.9, 0.8, 0.02, BOIS_SOMBRE), x, 0.45, 0))
  t.add(a(boite(0.5, 0.05, 0.36, 0.01, '#f4efe6'), -0.4, 0.98, 0))
  return t
}

/**
 * Places: `president`, `greffiere`, `adverse` (Rétor), `partie_adverse`, `barre` (the person
 * pleading, back to the camera), `barre_face` (the same person turned to the room, for the
 * verdict), `client` (seated), `client_debout`, `public`, and `jure1` to `jure6` with the jury.
 */
export function tribunal(scene, options = {}) {
  fond(scene)
  scene.add(piece({ l: L, p: P, h: 4.2, mur: '#efe0c4', soubassement: 1.5 }))
  for (const z of [-2.2, 1.0]) scene.add(fenetreMurGauche(z, 2.6, 1.3, 2.0, -L / 2))

  // The emblem behind the judge: RF in gold on a blue medallion, the flag beside it.
  const medaillon = cylindre(0.75, 0.75, 0.08, mat('#1f3f7a', { roughness: 0.5 }), 48)
  medaillon.rotation.x = Math.PI / 2
  a(medaillon, 0, 3.05, -P / 2 + 0.1)
  scene.add(medaillon)
  scene.add(a(maille(new THREE.TorusGeometry(0.76, 0.05, 8, 32), mat('#d9a441', { roughness: 0.3, metalness: 0.5 })), 0, 3.05, -P / 2 + 0.15))
  const rf = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshStandardMaterial({ map: texture('RF', { l: 256, h: 128, encre: '#e9bf62', taille: 104 }), transparent: true, roughness: 0.4 }))
  a(rf, 0, 3.05, -P / 2 + 0.16)
  scene.add(rf)
  scene.add(a(cylindre(0.03, 0.03, 2.8, '#c9a14a', 8), 2.4, 1.4, -P / 2 + 0.4))
  ;['#1f4ea8', '#fbfbf8', '#e33b3b'].forEach((c, i) => scene.add(a(boite(0.26, 0.9, 0.04, 0.01, c), 2.53 + i * 0.26, 2.3, -P / 2 + 0.4)))

  // The judge's bench, raised, with the gavel and the files.
  scene.add(a(boite(6.4, 0.45, 2.4, 0.05, BOIS_SOMBRE), 0, 0.225, -P / 2 + 1.25))
  scene.add(a(boite(5.6, 1.05, 0.5, 0.06, BOIS), 0, 0.45 + 0.52, -P / 2 + 2.2))
  scene.add(a(boite(5.8, 0.1, 0.8, 0.04, BOIS_SOMBRE), 0, 1.55, -P / 2 + 2.15))
  for (let i = 0; i < 4; i++) scene.add(a(boite(1.1, 0.66, 0.04, 0.02, BOIS_SOMBRE), -2.1 + i * 1.4, 0.98, -P / 2 + 2.47))
  const fauteuil = siege()
  fauteuil.scale.setScalar(1.25)
  a(fauteuil, 0, 0.82, -P / 2 + 1.0)
  scene.add(fauteuil)
  place(scene, 'president', 0, 1.02, -P / 2 + 1.3, 0, { assis: true, echelle: 1.25 })
  scene.add(a(boite(0.5, 0.06, 0.36, 0.01, '#f4efe6'), -1.4, 1.63, -P / 2 + 2.1))
  scene.add(a(boite(0.46, 0.05, 0.32, 0.01, '#e8e0cf'), -1.38, 1.68, -P / 2 + 2.08))
  const maillet = groupe(a(cylindre(0.07, 0.07, 0.26, BOIS_SOMBRE, 16), 0, 0, 0), a(cylindre(0.02, 0.02, 0.32, BOIS_SOMBRE, 8), 0, 0, 0.16))
  maillet.children[0].rotation.z = Math.PI / 2
  maillet.children[1].rotation.x = Math.PI / 2
  a(maillet, 1.2, 1.68, -P / 2 + 2.05)
  scene.add(maillet)

  if (options.jury) {
    // The cour d'assises: six jurors in their box on the left, angled towards the room.
    const box = new THREE.Group()
    box.add(a(boite(2.6, 0.3, 4.2, 0.05, BOIS_SOMBRE), 0, 0.15, 0))
    box.add(a(boite(0.12, 0.62, 4.2, 0.03, BOIS), 1.3, 0.61, 0))
    box.add(a(boite(2.6, 0.62, 0.12, 0.03, BOIS), 0, 0.61, 2.1))
    box.add(a(boite(0.2, 0.08, 4.3, 0.02, BOIS_SOMBRE), 1.3, 0.94, 0))
    box.add(a(boite(1.2, 0.3, 4.2, 0.05, BOIS_SOMBRE), -0.6, 0.45, 0))
    for (let i = 0; i < 6; i++) {
      const rang = i < 3 ? 0 : 1
      const x = rang ? -0.5 : 0.55
      const y = rang ? 0.6 : 0.3
      const z = -1.3 + (i % 3) * 1.25 + (rang ? 0.35 : 0)
      box.add(a(boite(0.5, 0.1, 0.5, 0.04, '#2f5d8a'), x - 0.05, y + 0.18, z))
      place(box, `jure${i + 1}`, x, y, z, Math.PI / 2, { assis: true })
    }
    box.rotation.y = -0.72
    a(box, -L / 2 + 2.35, 0, -0.9)
    scene.add(box)
  } else {
    // A civil hearing: the clerk at her desk on the left.
    const greffe = new THREE.Group()
    greffe.add(a(boite(1.8, 0.08, 0.8, 0.03, BOIS), 0, 0.92, 0))
    greffe.add(a(boite(1.7, 0.8, 0.06, 0.02, BOIS_SOMBRE), 0, 0.5, 0.36))
    for (const x of [-0.82, 0.82]) greffe.add(a(boite(0.08, 0.9, 0.7, 0.02, BOIS_SOMBRE), x, 0.45, 0))
    greffe.add(a(boite(0.4, 0.04, 0.3, 0.01, '#2b3550'), 0.35, 0.98, 0.05))
    greffe.add(a(boite(0.5, 0.05, 0.34, 0.01, '#f4efe6'), -0.45, 0.98, 0.05))
    greffe.rotation.y = 0.7
    a(greffe, -3.4, 0, -1.2)
    scene.add(greffe)
    scene.add(a(boite(0.5, 0.5, 0.5, 0.05, '#2f5d8a'), -3.9, 0.25, -1.68))
    place(scene, 'greffiere', -3.85, 0.42, -1.6, 0.7, { assis: true })
  }

  // The other side's table on the right, the person they defend beside them.
  const tableAdverse = table()
  tableAdverse.rotation.y = -0.55
  a(tableAdverse, 3.4, 0, -0.6)
  scene.add(tableAdverse)
  place(scene, 'adverse', 2.55, 0, 0.15, -0.75)
  place(scene, 'partie_adverse', 4.15, 0, 0.6, -0.75)

  // The bar, where the person pleads. Its rail is just under the chin of someone standing (eyes
  // at 0.87, chin at 0.6): at 1.05 it crossed the pleader's face seen from the bench.
  const H_BARRE = 0.55
  const barre = new THREE.Group()
  barre.add(a(boite(1.6, 0.07, 0.14, 0.03, BOIS), 0, H_BARRE, 0))
  for (const x of [-0.7, 0.7]) barre.add(a(boite(0.1, H_BARRE, 0.1, 0.02, BOIS_SOMBRE), x, H_BARRE / 2, 0))
  barre.add(a(boite(1.6, 0.05, 0.14, 0.02, BOIS_SOMBRE), 0, 0.18, 0))
  barre.rotation.y = 0.15
  a(barre, 0.4, 0, -0.4)
  scene.add(barre)
  place(scene, 'barre', 0.55, 0, 0.35, Math.PI + 0.45)
  place(scene, 'barre_face', 0.55, 0, 0.7, 0.15)

  // The evidence on a small table: the rooster in its cage, when the case has one.
  if (options.cage !== false) {
    scene.add(a(boite(0.9, 0.8, 0.9, 0.04, BOIS), 2.2, 0.4, -2.6))
    const c = cage()
    a(c, 2.2, 0.8, -2.6)
    c.rotation.y = -0.4
    scene.add(c)
  }

  // Public benches at the front.
  for (let r = 0; r < 2; r++) {
    const banc = new THREE.Group()
    banc.add(a(boite(3.4, 0.1, 0.55, 0.03, BOIS), 0, ASSISE - 0.05, 0))
    banc.add(a(boite(3.4, 0.5, 0.08, 0.03, BOIS), 0, ASSISE + 0.25, -0.26))
    for (const x of [-1.55, 1.55]) banc.add(a(boite(0.08, ASSISE - 0.1, 0.5, 0.02, BOIS_SOMBRE), x, (ASSISE - 0.1) / 2, 0))
    banc.rotation.y = Math.PI
    a(banc, -1.1, 0, 2.3 + r * 1.2)
    scene.add(banc)
  }
  place(scene, 'client', -0.4, surSiege(), 2.35, Math.PI, { assis: true })
  place(scene, 'client_debout', 1.55, 0, 1.0, -0.35)
  place(scene, 'public', -2.1, surSiege(), 3.55, Math.PI, { assis: true })
  scene.add(plante(4.6, -4.0, 1.4))
  scene.add(plante(-4.7, 3.9, 1.2))

  lumiereInterieure(scene)
  return {
    vue: 'large',
    vues: {
      large: vue([2.6, 11.2, 14.2], [-0.3, 0.9, -0.5]),
      barre: vue([1.5, 2.3, 3.1], [0, 1.7, -3.2], 40),
      // From above the bench: Rétor at his table, the bar, the bench of the parties, the gavel in
      // front. Lower, the room's open front showed as sky and the president's head filled half
      // a tall phone.
      juge: vue([0.8, 4.6, -4.4], [1.5, 0.5, 0.5], 50),
      // Rétor seen from the front, aimed at his face.
      adverse: vue([0.3, 1.6, 2.7], [2.45, 0.95, 0.15], 34),
      // From behind the bar, aimed at the judge's face, the person's head below.
      verdict: vue([0.9, 2.1, 2.2], [0.05, 2.1, -3.6], 34),
      jury: vue([1.6, 3.0, 2.8], [-3.0, 1.1, -0.9], 40),
    },
  }
}
