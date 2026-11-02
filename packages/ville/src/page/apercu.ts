// The preview of a place Rebecca is creating: the building from its settings on a free lot, its
// host at the door, turning slowly so she sees it from every side.
import * as THREE from 'three'

import { lieuKit } from '../monde/batiments2.js'
import { arbre, lampadaire, trottoir } from '../monde/batiments.js'
import { lumieres } from '../monde/kit.js'
import { personnage } from '../monde/perso.js'
import type { Apparence, ReglagesLieu } from '../protocole'
import { Acteur } from './acteurs'

export class Apercu {
  readonly scene = new THREE.Scene()
  readonly camera: THREE.OrthographicCamera
  private readonly plateau = new THREE.Group()
  private readonly acteur: Acteur | null = null

  constructor(reglages: ReglagesLieu, hote: Apparence | null) {
    this.scene.background = new THREE.Color('#eef2f7')
    this.plateau.add(trottoir(0, 0, 7.2, 6.4))
    const ligne = new THREE.MeshBasicMaterial({ color: '#FF5E01' })
    for (const [x, z, lx, lz] of [
      [0, -3.2, 7.2, 0.05],
      [0, 3.2, 7.2, 0.05],
      [-3.6, 0, 0.05, 6.4],
      [3.6, 0, 0.05, 6.4],
    ] as const) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(lx, 0.02, lz), ligne)
      m.position.set(x, 0.18, z)
      this.plateau.add(m)
    }
    const b = lieuKit(reglages as never) as THREE.Object3D
    b.position.set(0, 0.17, -0.7)
    this.plateau.add(b)
    const t = arbre(0, 0, 0.9, 1) as THREE.Object3D
    t.position.set(-2.9, 0.17, 2.3)
    this.plateau.add(t)
    const l = lampadaire(0, 0) as THREE.Object3D
    l.position.set(3.0, 0.17, 2.4)
    this.plateau.add(l)
    if (hote) {
      const figure = personnage(hote)
      figure.scale.setScalar(1.25)
      figure.position.set(0.9, 0.17, 1.9)
      figure.rotation.y = 0.55
      this.plateau.add(figure)
      this.acteur = new Acteur(figure)
    }
    this.scene.add(this.plateau)
    lumieres(this.scene, {
      cible: new THREE.Vector3(0, 0, 0),
      etendue: 8,
      soleil: [-8, 14, 6],
      intensite: 2.7,
    })
    const largeur = 13.5
    const hauteur = (largeur * window.innerHeight) / window.innerWidth
    this.camera = new THREE.OrthographicCamera(
      -largeur / 2,
      largeur / 2,
      hauteur / 2,
      -hauteur / 2,
      0.1,
      200,
    )
    this.camera.position.set(30, 28, 30)
    this.camera.lookAt(0, 2.0, -0.2)
  }

  redimensionner(): void {
    const largeur = 13.5
    const hauteur = (largeur * window.innerHeight) / window.innerWidth
    this.camera.top = hauteur / 2
    this.camera.bottom = -hauteur / 2
    this.camera.updateProjectionMatrix()
  }

  avancer(t: number, dt: number): void {
    this.plateau.rotation.y = Math.sin(t * 0.25) * 0.45
    this.acteur?.avancer(t, dt)
  }
}
