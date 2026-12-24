// The town hall's council room (a project to defend, a press conference) and the university's
// lecture hall (a talk, a thesis defence before a panel).
import * as THREE from 'three'
import { a, boite, cylindre, mat } from '../kit.js'
import { fenetreMurGauche, fond, parquet, piece, plante } from '../interieur.js'
import { BOIS, BOIS_SOMBRE, chaise, ecranMural, gradins, micro, panneau, pupitre, table, tableNappee } from '../mobilier.js'
import { PLATEAU, surSiege } from './amenagement.js'
import { lumiereInterieure, place, vue } from './commun.js'

/**
 * Places: `orateur` (at the lectern), `maire` (centre of the bench), `elu1`, `elu2`, `opposante`
 * (the bench), `habitant1` to `habitant8` (the public, seated). With `options.presse`, the public
 * are `journaliste1` to `journaliste6` with their notebooks.
 */
export function mairie(scene, options = {}) {
  fond(scene, '#16335e', '#001636')
  const L = 11
  const P = 9
  scene.add(piece({ l: L, p: P, h: 4.0, mur: '#f3e6cc', soubassement: 1.3 }))
  for (const z of [-2.0, 1.4]) scene.add(fenetreMurGauche(z, 2.4, 1.3, 2.0, -L / 2))
  // The Marianne bust's place: a blue panel with the motto, the flag.
  scene.add(a(boite(2.4, 1.6, 0.06, 0.02, '#1f3f7a'), 0, 2.7, -P / 2 + 0.05))
  const devise = panneau('LIBERTÉ  ÉGALITÉ  FRATERNITÉ', 2.2, 0.26, { fond: '#1f3f7a', encre: '#e9bf62', taille: 70 })
  a(devise, 0, 2.7, -P / 2 + 0.1)
  scene.add(devise)
  scene.add(a(cylindre(0.03, 0.03, 2.8, '#c9a14a', 8), 2.0, 1.4, -P / 2 + 0.4))
  ;['#1f4ea8', '#fbfbf8', '#e33b3b'].forEach((c, i) => scene.add(a(boite(0.26, 0.9, 0.04, 0.01, c), 2.13 + i * 0.26, 2.3, -P / 2 + 0.4)))
  // The councillors' bench in a gentle curve, facing the room.
  const elus = [
    ['elu1', -2.2, -2.6, 0.3],
    ['maire', 0, -2.9, 0],
    ['elu2', 2.2, -2.6, -0.3],
  ]
  for (const [nom, x, z, r] of elus) {
    const t = tableNappee(1.9, 0.8, '#2f6b55')
    t.rotation.y = r
    a(t, x, 0, z + 0.55)
    scene.add(t)
    const c = chaise('#5e3a26')
    c.rotation.y = r
    a(c, x, 0, z)
    scene.add(c)
    place(scene, nom, x, surSiege(), z, r, { assis: true })
  }
  place(scene, 'opposante', 3.9, surSiege(), -1.9, -0.7, { assis: true })
  const co = chaise('#5e3a26')
  co.rotation.y = -0.7
  a(co, 3.9, 0, -1.9)
  scene.add(co)
  // The lectern where the person speaks: facing the bench at a council, facing the room at a
  // press conference, where the journalists are the ones listening.
  const presse = Boolean(options.presse)
  const sens = presse ? 1 : -1
  const p = pupitre()
  p.rotation.y = presse ? 0 : Math.PI
  a(p, 0.3, 0, 0.25 + sens * 0.55)
  scene.add(p)
  const m = micro()
  m.scale.setScalar(0.85)
  a(m, 0.15, 0, 0.25 + sens * 0.8)
  scene.add(m)
  place(scene, 'orateur', 0.3, 0, 0.25, presse ? 0 : Math.PI)
  // The public: rows of chairs at the front.
  const nom = options.presse ? 'journaliste' : 'habitant'
  const n = options.presse ? 6 : 8
  for (let i = 0; i < n; i++) {
    const rang = Math.floor(i / 4)
    const x = -2.3 + (i % 4) * 1.15 + (rang ? 0.5 : 0)
    const z = 1.8 + rang * 1.1
    const c = chaise('#114DA8')
    c.rotation.y = Math.PI
    a(c, x, 0, z)
    scene.add(c)
    place(scene, `${nom}${i + 1}`, x, surSiege(), z, Math.PI, { assis: true })
  }
  scene.add(plante(-4.6, -3.6, 1.4))
  lumiereInterieure(scene)
  return {
    vue: 'large',
    vues: presse
      ? {
          large: vue([3.0, 8.6, 11.6], [0, 1.0, -0.8], 34),
          // The speaker's face, seen from the back of the room over the journalists.
          orateur: vue([1.2, 2.3, 5.6], [0.3, 1.5, 0.2], 34),
          salle: vue([-0.4, 2.0, -1.4], [0.2, 1.0, 2.4], 44),
        }
      : {
          large: vue([3.0, 8.6, 11.6], [0, 1.0, -0.8], 34),
          orateur: vue([1.6, 2.2, 2.4], [0, 1.6, -2.6], 38),
          salle: vue([-0.6, 2.2, -1.9], [0.2, 1.1, 2.4], 42),
        },
  }
}

/**
 * Places: `orateur` (at the lectern before the board), `jury1` to `jury3` (the panel's table),
 * `etudiant1` to `etudiant12` (the tiered benches).
 */
export function fac(scene) {
  fond(scene, '#16335e', '#001636')
  const L = 12
  const P = 10
  scene.add(piece({ l: L, p: P, h: 4.4, mur: '#e8dcc4', soubassement: 1.0, sol: new THREE.MeshStandardMaterial({ map: parquet('#b98d62', [3, 3]), roughness: 0.6 }) }))
  // The board and the screen above the platform.
  scene.add(a(boite(4.2, 1.6, 0.06, 0.02, '#2f4a3a'), -1.6, 2.2, -P / 2 + 0.05))
  const e = ecranMural(2.4, 1.35, { barres: ['#114DA8', '#86c3ec', '#FFBD59'] })
  a(e, 2.6, 2.4, -P / 2 + 0.06)
  scene.add(e)
  scene.add(a(boite(L - 1, 0.3, 2.4, 0.04, BOIS_SOMBRE), 0, 0.15, -P / 2 + 1.2))
  const p = pupitre()
  p.rotation.y = -0.5
  a(p, -1.5, 0.3, -P / 2 + 1.5)
  scene.add(p)
  place(scene, 'orateur', -0.4, 0.3, -P / 2 + 1.25, 0.15)
  // The panel's table on the right, facing the platform.
  const tj = table(2.6, 0.8, BOIS, PLATEAU)
  tj.rotation.y = 0.5
  a(tj, 3.4, 0, -0.6)
  scene.add(tj)
  for (let i = 0; i < 3; i++) {
    const x = 3.0 + i * 0.75
    const z = 0.0 + i * 0.4
    const c = chaise('#5e3a26')
    c.rotation.y = Math.PI + 0.5
    a(c, x, 0, z)
    scene.add(c)
    place(scene, `jury${i + 1}`, x, surSiege(), z, Math.PI + 0.5, { assis: true })
  }
  // The tiered benches, backs to the wide view.
  const { groupe, places } = gradins({ rangs: 3, n: 4, ecart: 0.85, profondeur: 1.0, pas: 0.35, couleur: '#7a4e8c', sol: BOIS })
  groupe.rotation.y = Math.PI
  a(groupe, -1.4, 0, 1.6)
  scene.add(groupe)
  places.forEach((pl, i) => place(scene, `etudiant${i + 1}`, -1.4 - pl.x, pl.y, 1.6 - pl.z, Math.PI, { assis: true }))
  scene.add(plante(5.0, -4.0, 1.3))
  lumiereInterieure(scene, { cle: [-8, 12, 7], etendue: 10 })
  return {
    vue: 'large',
    vues: {
      large: vue([3.8, 8.0, 12.4], [-0.6, 1.2, -1.4], 34),
      orateur: vue([0.6, 2.4, 0.6], [-0.4, 1.9, -3.9], 40),
      jury: vue([-1.0, 2.4, -2.6], [3.4, 1.2, 0.2], 40),
    },
  }
}
