// A decor on stage: the room built by the world's decor, the characters the host sent seated in
// their places, the camera moving between the decor's named views, and, where the decor has one,
// a crowd that gathers or walks away as the host says.
import * as THREE from 'three'

import { CASTING, PASSANTS } from '../monde/casting.js'
import { DECORS } from '../monde/decors/index.js'
import { personnage } from '../monde/perso.js'
import type { Acteur as ActeurHote, Apparence, GestePublic } from '../protocole'
import { Acteur } from './acteurs'

interface Vue {
  position: [number, number, number]
  cible: [number, number, number]
  fov: number
}

interface Spot {
  x: number
  z: number
  cap: number
}

interface ResultatDecor {
  vue: string
  vues: Record<string, Vue>
  foule?: { spots: Spot[]; entrees: { x: number; z: number }[]; echelle: number }
}

interface MarquePlace {
  nom: string
  assis: boolean
  echelle: number
}

type Constructeur = (scene: THREE.Scene, options: Record<string, unknown>) => ResultatDecor

interface Passant {
  figure: THREE.Object3D
  acteur: Acteur
  spot: Spot
  entree: { x: number; z: number }
  /** 0: away at its entry point, 1: standing at its spot. */
  avance: number
  vise: 0 | 1
}

const VITESSE_FOULE = 0.55 // fraction of the way per second

export class DecorVivant {
  readonly scene = new THREE.Scene()
  readonly camera: THREE.PerspectiveCamera
  readonly places: string[] = []
  private readonly acteurs = new Map<string, Acteur>()
  private readonly marques = new Map<string, THREE.Object3D>()
  /** Each actor's place, and the rings drawn under some of them. */
  private readonly placeDe = new Map<string, string>()
  private readonly anneaux = new Map<string, THREE.Mesh>()
  private lumiereSalle: THREE.HemisphereLight | null = null
  private readonly vues: Record<string, Vue>
  private depart: Vue | null = null
  private arrivee: Vue
  private transition = 1
  private readonly passants: Passant[] = []
  private presents = 0
  readonly tailleFoule: number

  constructor(
    cle: string,
    acteurs: ActeurHote[],
    options: Record<string, string | number | boolean>,
    aspect: number,
    vueDepart?: string,
  ) {
    const construire = (DECORS as Record<string, Constructeur>)[cle]
    if (!construire) throw new Error(`decor inconnu: ${cle}`)
    const resultat = construire(this.scene, options)
    this.vues = resultat.vues
    const premiere = this.vues[vueDepart ?? resultat.vue] ?? this.vues[resultat.vue]!
    this.arrivee = premiere
    this.camera = new THREE.PerspectiveCamera(premiere.fov, aspect, 0.1, 200)
    this.placerCamera(premiere)

    // The places the decor marked, by name.
    const marques = new Map<string, THREE.Object3D>()
    this.scene.traverse((o) => {
      const p = o.userData.place as MarquePlace | undefined
      if (p) {
        marques.set(p.nom, o)
        this.places.push(p.nom)
      }
    })
    for (const a of acteurs) {
      const marque = marques.get(a.place)
      if (!marque) continue
      this.marques.set(a.cle, marque)
      this.placeDe.set(a.cle, a.place)
      this.placer(a.cle, marque, a.apparence)
      const acteur = this.acteurs.get(a.cle)
      if (acteur && a.expression) acteur.membres.expression(a.expression)
      if (acteur && a.geste && a.geste !== 'aucun') acteur.poser(a.geste as GestePublic)
    }

    // The crowd: everyone starts away; the host brings them in.
    const foule = resultat.foule
    this.tailleFoule = foule ? foule.spots.length : 0
    if (foule) {
      foule.spots.forEach((spot, i) => {
        const apparence = PASSANTS[(i * 7) % PASSANTS.length] as Apparence
        const figure = personnage(apparence)
        figure.scale.setScalar(foule.echelle * (0.95 + ((i * 13) % 7) * 0.012))
        const entree = foule.entrees[i % foule.entrees.length]!
        figure.position.set(entree.x, 0.17, entree.z)
        figure.visible = false
        this.scene.add(figure)
        this.passants.push({ figure, acteur: new Acteur(figure), spot, entree, avance: 0, vise: 0 })
      })
    }
  }

  /** Who is under a point of the screen (pixels): the actor's key and place, or null. */
  toucher(
    x: number,
    y: number,
    largeur: number,
    hauteur: number,
  ): { cle: string; place: string } | null {
    const ndc = new THREE.Vector2((x / largeur) * 2 - 1, -(y / hauteur) * 2 + 1)
    const rayon = new THREE.Raycaster()
    rayon.setFromCamera(ndc, this.camera)
    let meilleur: { cle: string; d: number } | null = null
    for (const [cle, acteur] of this.acteurs) {
      const boite = new THREE.Box3().setFromObject(acteur.figure)
      // A little wider than the body, so a quick tap on a small figure still lands.
      boite.expandByScalar(0.08)
      const point = new THREE.Vector3()
      if (rayon.ray.intersectBox(boite, point)) {
        const d = point.distanceTo(rayon.ray.origin)
        if (!meilleur || d < meilleur.d) meilleur = { cle, d }
      }
    }
    if (!meilleur) return null
    return { cle: meilleur.cle, place: this.placeDe.get(meilleur.cle) ?? '' }
  }

  /**
   * Frames the people at these places together: the camera keeps the direction it looks from and
   * moves so they all fit in the band above the panels, heads included.
   */
  cadrerSur(places: string[]): void {
    const points: THREE.Vector3[] = []
    for (const [cle, p] of this.placeDe) {
      if (!places.includes(p)) continue
      const tete = this.acteurs.get(cle)?.membres.tete
      if (tete) points.push(tete.getWorldPosition(new THREE.Vector3()))
    }
    if (points.length === 0) return
    // House lights up: a room is read in the light, even a theatre.
    if (!this.lumiereSalle) {
      this.lumiereSalle = new THREE.HemisphereLight('#fff4e6', '#5a463a', 1.6)
      this.scene.add(this.lumiereSalle)
    }
    const sphere = new THREE.Sphere().setFromPoints(points)
    const rayon = Math.max(0.8, sphere.radius + 0.3)
    // From the side the current view looks from, but from above (about 40°): rows behind are not
    // hidden by rows in front, and a stage or a wall between the camera and the room is cleared.
    const direction = new THREE.Vector3()
    this.camera.getWorldDirection(direction)
    direction.y = 0
    if (direction.lengthSq() < 1e-6) direction.set(0, 0, -1)
    direction.normalize().multiplyScalar(Math.cos(0.7))
    direction.y = -Math.sin(0.7)
    const vertical = THREE.MathUtils.degToRad(this.camera.fov)
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * this.camera.aspect)
    // The band left free above the panels is about half the screen's height.
    const champ = Math.min(horizontal * 0.94, vertical * 0.5)
    const distance = rayon / Math.sin(champ / 2)
    const position = sphere.center.clone().addScaledVector(direction, -distance)
    this.depart = {
      position: this.camera.position.toArray() as [number, number, number],
      cible: this.cibleActuelle(),
      fov: this.camera.fov,
    }
    this.arrivee = {
      position: position.toArray() as [number, number, number],
      cible: sphere.center.toArray() as [number, number, number],
      fov: this.camera.fov,
    }
    this.transition = 0
  }

  /** A ring on the floor under the person at a place: picked (gold), right (green), wrong (red). */
  marquer(place: string, etat: 'choisi' | 'juste' | 'faux' | null): void {
    const ancien = this.anneaux.get(place)
    if (ancien) {
      ancien.parent?.remove(ancien)
      ancien.geometry.dispose()
      this.anneaux.delete(place)
    }
    if (!etat) return
    const cle = [...this.placeDe].find(([, p]) => p === place)?.[0]
    const marque = cle ? this.marques.get(cle) : undefined
    if (!marque) return
    const couleur = etat === 'juste' ? '#22b066' : etat === 'faux' ? '#ff2d55' : '#ffbd59'
    const anneau = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.42, 32),
      new THREE.MeshBasicMaterial({
        color: couleur,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
      }),
    )
    anneau.rotation.x = -Math.PI / 2
    anneau.position.y = 0.03
    marque.add(anneau)
    this.anneaux.set(place, anneau)
  }

  /** The decor's named viewpoints. */
  get nomsVues(): string[] {
    return Object.keys(this.vues)
  }

  acteur(cle: string): Acteur | undefined {
    return this.acteurs.get(cle)
  }

  private placer(cle: string, marque: THREE.Object3D, apparence: Apparence): void {
    const p = marque.userData.place as MarquePlace
    const figure = personnage(apparence)
    figure.scale.setScalar(p.echelle)
    marque.add(figure)
    this.acteurs.set(cle, new Acteur(figure, { assis: p.assis }))
  }

  /** Builds the character again with a new look, in the same place. */
  rhabiller(cle: string, apparence: Apparence): void {
    const marque = this.marques.get(cle)
    const ancien = this.acteurs.get(cle)
    if (!marque || !ancien) return
    marque.remove(ancien.figure)
    ancien.figure.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.geometry) m.geometry.dispose()
    })
    this.placer(cle, marque, apparence)
  }

  /** The object a character looks at when asked to look at `cle` (another actor, the camera). */
  regardable = (cle: string): THREE.Object3D | null => {
    if (cle === 'camera') return this.camera
    return this.acteurs.get(cle)?.membres.tete ?? null
  }

  allerVers(nom: string): void {
    const v = this.vues[nom]
    if (!v) return
    this.depart = {
      position: this.camera.position.toArray() as [number, number, number],
      cible: this.cibleActuelle(),
      fov: this.camera.fov,
    }
    this.arrivee = v
    this.transition = 0
  }

  /** How many passers-by stand listening; the first ones in the list come first. */
  foule(presents: number): void {
    this.presents = Math.max(0, Math.min(this.passants.length, Math.round(presents)))
    this.passants.forEach((p, i) => {
      p.vise = i < this.presents ? 1 : 0
    })
  }

  redimensionner(aspect: number): void {
    this.camera.aspect = aspect
    this.projeter()
  }

  /**
   * The parts of the screen the host covers (fractions of its height). A view aims at its
   * subject; the image is shifted so that subject sits in the middle of the band left free, above
   * a panel and below a header, whatever the view.
   */
  private marges = { haut: 0.12, bas: 0.42 }
  /**
   * The vertical shift and the zoom drawn now, and the ones they glide to when a panel grows or
   * shrinks. The views are framed for the default band (0.46 of the screen); a thinner band
   * widens the view, so the subject still fits above a tall panel instead of being cropped.
   */
  private decalage: number | null = null
  private decalageVise = 0
  private zoom: number | null = null
  private zoomVise = 1

  /** `immediat` for a decor that just appeared: no glide from the default band. */
  definirMarges(haut: number, bas: number, immediat = false): void {
    this.marges = {
      haut: THREE.MathUtils.clamp(haut, 0, 0.5),
      bas: THREE.MathUtils.clamp(bas, 0, 0.8),
    }
    if (immediat) {
      this.decalage = null
      this.zoom = null
    }
    this.projeter()
  }

  /** The projection, with the vertical shift of the free band. */
  private projeter(): void {
    const milieu = (this.marges.haut + (1 - this.marges.bas)) / 2
    const bande = 1 - this.marges.haut - this.marges.bas
    // A point on the view's axis lands at NDC y = -elements[9]: put it at the band's middle.
    this.decalageVise = -(1 - 2 * milieu)
    this.zoomVise = THREE.MathUtils.clamp(bande / 0.46, 0.4, 1)
    if (this.decalage === null) this.decalage = this.decalageVise
    if (this.zoom === null) this.zoom = this.zoomVise
    this.appliquerDecalage()
  }

  private appliquerDecalage(): void {
    this.camera.zoom = this.zoom ?? this.zoomVise
    this.camera.updateProjectionMatrix()
    this.camera.projectionMatrix.elements[9] = this.decalage ?? this.decalageVise
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert()
  }

  avancer(t: number, dt: number): void {
    for (const a of this.acteurs.values()) a.avancer(t, dt)
    const glisse = 1 - Math.exp(-dt * 7)
    const ecartDecalage =
      this.decalage !== null && Math.abs(this.decalage - this.decalageVise) > 1e-4
    const ecartZoom = this.zoom !== null && Math.abs(this.zoom - this.zoomVise) > 1e-4
    if (ecartDecalage || ecartZoom) {
      if (this.decalage !== null) this.decalage += (this.decalageVise - this.decalage) * glisse
      if (this.zoom !== null) this.zoom += (this.zoomVise - this.zoom) * glisse
      this.appliquerDecalage()
    }
    if (this.transition < 1 && this.depart) {
      this.transition = Math.min(1, this.transition + dt / 0.9)
      const k = 1 - Math.pow(1 - this.transition, 3)
      const lerp = (a: number[], b: number[]) =>
        a.map((x, i) => x + (b[i]! - x) * k) as [number, number, number]
      this.placerCamera({
        position: lerp(this.depart.position, this.arrivee.position),
        cible: lerp(this.depart.cible, this.arrivee.cible),
        fov: this.depart.fov + (this.arrivee.fov - this.depart.fov) * k,
      })
    }
    for (const p of this.passants) this.avancerPassant(p, t, dt)
  }

  private avancerPassant(p: Passant, t: number, dt: number): void {
    if (p.avance === p.vise) {
      if (p.vise === 1) p.acteur.avancer(t, dt)
      return
    }
    const sens = p.vise > p.avance ? 1 : -1
    p.avance = Math.max(0, Math.min(1, p.avance + sens * VITESSE_FOULE * dt))
    p.figure.visible = p.avance > 0.02
    const x = p.entree.x + (p.spot.x - p.entree.x) * p.avance
    const z = p.entree.z + (p.spot.z - p.entree.z) * p.avance
    p.figure.position.set(x, 0.17, z)
    const membres = p.acteur.membres
    if (p.avance === 1) {
      membres.repos()
      p.figure.rotation.y = p.spot.cap
      return
    }
    // Walking in faces the spot; walking away faces the way out.
    p.figure.rotation.y =
      sens > 0
        ? Math.atan2(p.spot.x - p.entree.x, p.spot.z - p.entree.z)
        : Math.atan2(p.entree.x - p.spot.x, p.entree.z - p.spot.z)
    membres.marcher(t * 1.6)
  }

  private cibleActuelle(): [number, number, number] {
    const direction = new THREE.Vector3()
    this.camera.getWorldDirection(direction)
    const cible = this.camera.position.clone().add(direction.multiplyScalar(6))
    return cible.toArray() as [number, number, number]
  }

  private placerCamera(v: Vue): void {
    this.camera.position.set(...v.position)
    this.camera.fov = v.fov
    this.camera.lookAt(...v.cible)
    this.projeter()
  }
}

/** The look of a built-in character, for a host that sends only its key. */
export function apparenceConnue(cle: string): Apparence | null {
  return ((CASTING as Record<string, Apparence>)[cle] ?? null) as Apparence | null
}
