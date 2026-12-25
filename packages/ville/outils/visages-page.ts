// The page `outils/visages.mjs` drives: each scene's decor with its cast, from the view it opens
// on, and the faces a piece of decor stands in front of. Not part of the city page.
import * as THREE from 'three'

import { DecorVivant } from '../src/page/decor'
import type { Apparence } from '../src/protocole'

export interface SceneAuditee {
  titre: string
  decor: string
  options: Record<string, string | number | boolean>
  vue: string | null
  acteurs: { cle: string; place: string; apparence: Apparence }[]
}

export interface VisageCache {
  titre: string
  decor: string
  vue: string | null
  cle: string
  place: string
  points: string[]
}

declare global {
  interface Window {
    __visages: (scenes: SceneAuditee[], aspect: number) => VisageCache[]
  }
}

const HAUT = new THREE.Vector3(0, 1, 0)

/** Drawn and not see-through: glass and a beam of light let the face through. */
function opaque(o: THREE.Object3D): boolean {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false
  const m = (o as THREE.Mesh).material
  const materiaux = Array.isArray(m) ? m : [m]
  return materiaux.every((x) => x && !(x.transparent && x.opacity < 0.9))
}

window.__visages = (scenes, aspect) => {
  const caches: VisageCache[] = []
  for (const s of scenes) {
    // The intro's margins: the header above, the sheet over the bottom half.
    const d = new DecorVivant(s.decor, s.acteurs, s.options, aspect, s.vue ?? undefined)
    d.definirMarges(0.12, 0.56, true)
    for (let t = 0; t < 2; t += 1 / 30) d.avancer(t, 1 / 30)
    d.scene.updateMatrixWorld(true)
    d.camera.updateMatrixWorld()
    const interne = d as unknown as {
      acteurs: Map<string, { figure: THREE.Object3D; membres: { tete: THREE.Object3D } }>
      placeDe: Map<string, string>
    }
    const figures = new Set<THREE.Object3D>()
    for (const a of interne.acteurs.values()) figures.add(a.figure)
    // The person's own character is left out when someone else is there, as the framing does:
    // a view over their shoulder shows the back of their head on purpose.
    const cles = [...interne.acteurs.keys()]
    const autres = cles.filter((c) => c !== 'toi')
    for (const cle of autres.length > 0 ? autres : cles) {
      const tete = interne.acteurs.get(cle)!.membres.tete
      const centre = tete.getWorldPosition(new THREE.Vector3())
      const ecran = centre.clone().project(d.camera)
      // Only the faces in the band the intro leaves free.
      if (ecran.z > 1 || Math.abs(ecran.x) > 1 || ecran.y > 0.76 || ecran.y < -0.12) continue
      const e = tete.getWorldScale(new THREE.Vector3()).y
      const vers = d.camera.position.clone().sub(centre).setY(0).normalize()
      const yeux = centre
        .clone()
        .addScaledVector(vers, 0.26 * e)
        .addScaledVector(HAUT, -0.03 * e)
      const bouche = yeux.clone().addScaledVector(HAUT, -0.11 * e)
      const points: string[] = []
      for (const [nom, point] of [
        ['yeux', yeux],
        ['bouche', bouche],
      ] as const) {
        const v = point.clone().sub(d.camera.position)
        const rayon = new THREE.Raycaster(
          d.camera.position,
          v.clone().normalize(),
          0,
          v.length() - 0.04,
        )
        const touche = rayon.intersectObject(d.scene, true).find((t) => {
          let p: THREE.Object3D | null = t.object
          while (p && !figures.has(p)) p = p.parent
          return p === null && t.object instanceof THREE.Mesh && opaque(t.object)
        })
        if (touche) {
          const w = touche.object.getWorldPosition(new THREE.Vector3())
          points.push(`${nom} (objet en ${w.x.toFixed(2)}, ${w.y.toFixed(2)}, ${w.z.toFixed(2)})`)
        }
      }
      if (points.length > 0)
        caches.push({
          titre: s.titre,
          decor: s.decor,
          vue: s.vue,
          cle,
          place: interne.placeDe.get(cle) ?? '',
          points,
        })
    }
  }
  return caches
}
