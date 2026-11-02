// The café terrace: the person at a table, Inès coming to it, a regular at the next table.
import * as THREE from 'three'
import { a, lumieres } from '../kit.js'
import { C, arbre, cafe, jardiniere, lampadaire, plan, terrasse, trottoir, velo } from '../batiments.js'
import { place, vue } from './commun.js'

const ECHELLE = 1.4 * 0.82

/** Places: `table` (seated), `serveuse` (standing by the table), `voisine` (next table), `trottoir`. */
export function cafeTerrasse(scene) {
  scene.background = new THREE.Color('#cfe0f5')
  scene.add(plan(80, 80, C.route, 0))
  scene.add(trottoir(0, 1.0, 16, 6.2))
  const c = cafe()
  a(c, 0, 0.17, -2.0)
  scene.add(c)
  // Neighbours on both sides so the street continues.
  for (const x of [-5.4, 5.4]) {
    const v = cafe()
    v.scale.set(1, 1.05, 1)
    a(v, x, 0.17, -2.0)
    v.traverse((o) => {
      if (o.material && o.material.color && o.material.color.getHexString() === 'f6d6bd') {
        o.material = o.material.clone()
        o.material.color.set(x < 0 ? '#dbe7f7' : '#f4e1a8')
      }
    })
    scene.add(v)
  }
  const t = terrasse()
  a(t, 0, 0.17, 1.15)
  scene.add(t)
  scene.add(jardiniere(-3.4, 0.6, 1.2))
  scene.add(jardiniere(3.4, 0.6, 1.2))
  scene.add(a(lampadaire(0, 0), 4.3, 0.17, 3.4))
  scene.add(a(arbre(0, 0, 1.1, 1), -5.0, 0.17, 3.3))
  scene.add(velo(-3.6, 3.4, 0.1, C.orange))

  place(scene, 'table', 0.7, 0.47, 1.3, -Math.PI / 2 + 0.5, { assis: true, echelle: ECHELLE })
  place(scene, 'serveuse', -0.75, 0.17, 1.75, 0.75, { echelle: ECHELLE })
  place(scene, 'voisine', -1.95, 0.47, 1.15, Math.PI / 2 - 0.3, { assis: true, echelle: ECHELLE })
  place(scene, 'trottoir', 2.6, 0.17, 2.8, -0.6, { echelle: ECHELLE })

  lumieres(scene, { cible: new THREE.Vector3(0, 0, 0.5), etendue: 9, soleil: [-7, 11, 9], intensite: 2.6 })
  return {
    vue: 'large',
    vues: {
      large: vue([2.0, 5.0, 13.5], [-0.2, 1.75, 0.4], 30),
      face: vue([1.6, 2.4, 5.2], [-0.5, 1.6, 1.4], 34),
    },
  }
}
