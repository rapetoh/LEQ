// The city on the map: built once, drawn with shadows computed once, people walking the
// sidewalks, the hosts outside their places, and the person's own character walking the streets
// to the place they tap. One finger moves the map, two zoom between the neighbourhood and the
// whole city, a tap on a building or its marker tells the host which place it is.
import * as THREE from 'three'

import {
  ANNEAUX,
  DEPART,
  ECHELLE_PERSO,
  HOTES,
  SORTIES_PLACE,
  cameraCarte,
  construireVille,
  orienterCamera,
} from '../monde/carte.js'
import { CASTING, PASSANTS } from '../monde/casting.js'
import { fusionner } from '../monde/fusion.js'
import { lumieres } from '../monde/kit.js'
import { personnage } from '../monde/perso.js'
import type { Apparence, LieuAjoute, Moment, Repere } from '../protocole'
import { Acteur } from './acteurs'
import { longueur, Rues, surLeChemin, type Point } from './chemins'
import { Reperes } from './reperes'
import { appliquerMoment } from './rendu'

interface Lieu {
  x: number
  z: number
  y: number
  porte: Point
  rue: Point
  boite: THREE.Box3
}

interface Marcheur {
  figure: THREE.Object3D
  boucle: [number, number, number, number, number]
}

const VITESSE_JOUEUR = 3.2 // m/s at the map's scale
const VITESSE_PASSANTS = 0.9
const FOULEE = 0.95
const LARGEUR_QUARTIER = 18.5
const LARGEUR_VILLE = 42
const LARGEUR_MIN = 12
const LIMITE = 24
const ELEVATION = 48

// Square loops on the sidewalks: centre x, centre z, half side, start (fraction), direction.
const BOUCLES: [number, number, number, number, number][] = [
  [0, 0, 2.95, 0.0, 1],
  [0, 0, 2.95, 0.4, -1],
  [0, 0, 5.95, 0.05, 1],
  [0, 0, 5.95, 0.3, -1],
  [0, 0, 5.95, 0.55, 1],
  [0, 0, 5.95, 0.8, -1],
  [8.6, 8.6, 2.4, 0.1, 1],
  [-8.6, 8.6, 3.2, 0.6, -1],
  [0, -16.8, 3.9, 0.2, 1],
  [16.8, 0, 3.9, 0.7, -1],
]

function surLaBoucle([cx, cz, s, depart, sens]: Marcheur['boucle'], distance: number) {
  const tour = 8 * s
  let d = (((depart * tour + distance) % tour) + tour) % tour
  if (sens < 0) d = tour - d
  const cote = Math.floor(d / (2 * s))
  const u = d - cote * 2 * s - s
  let x: number, z: number, dx: number, dz: number
  if (cote === 0) [x, z, dx, dz] = [u, -s, 1, 0]
  else if (cote === 1) [x, z, dx, dz] = [s, u, 0, 1]
  else if (cote === 2) [x, z, dx, dz] = [-u, s, -1, 0]
  else [x, z, dx, dz] = [-s, -u, 0, -1]
  if (sens < 0) [dx, dz] = [-dx, -dz]
  return { x: cx + x, z: cz + z, cap: Math.atan2(dx, dz) }
}

/** A soft round shadow under someone who walks: the city's shadows are drawn only once. */
function ombreRonde(figure: THREE.Object3D): void {
  figure.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = false
  })
  const tache = new THREE.Mesh(
    new THREE.CircleGeometry(0.3, 16),
    new THREE.MeshBasicMaterial({
      color: '#001636',
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  )
  tache.rotation.x = -Math.PI / 2
  tache.position.y = 0.012
  figure.add(tache)
}

export interface OptionsCarte {
  reperes: Repere[]
  joueur: Apparence
  position: string | null
  moment: Moment
  ajoutes: LieuAjoute[]
  hotes?: Record<string, Apparence>
  surLieu: (cle: string) => void
  surArrivee: (cle: string) => void
}

export class CarteVivante {
  readonly scene = new THREE.Scene()
  readonly camera: THREE.OrthographicCamera
  private readonly lieux: Record<string, Lieu>
  private readonly rues: Rues
  private readonly reperes: Reperes
  private readonly joueur: THREE.Object3D
  private readonly acteurJoueur: Acteur
  private readonly hotes = new Map<string, Acteur>()
  private readonly marcheurs: Marcheur[] = []
  private position: string | null
  private chemin: Point[] | null = null
  private parcouru = 0
  private destination: string | null = null
  private centre = new THREE.Vector3(-0.9, 0, -0.9)
  private largeur = LARGEUR_QUARTIER
  private largeurVisee = LARGEUR_QUARTIER
  private derniereMain = -10
  private suivre = true
  private readonly doigts = new Map<
    number,
    { x: number; y: number; x0: number; y0: number; t0: number }
  >()
  private ecartPince = 0
  private horloge = 0
  /** Off while a decor plays over the kept city: no gesture, no marker. */
  private active = true

  constructor(
    private readonly toile: HTMLCanvasElement,
    private readonly options: OptionsCarte,
  ) {
    const { lieux } = construireVille(this.scene, { ajoutes: options.ajoutes as never }) as {
      lieux: Record<string, Lieu>
    }
    this.lieux = lieux
    lumieres(this.scene, {
      cible: new THREE.Vector3(0, 0, 0),
      etendue: 32,
      soleil: [-14, 22, 9],
      intensite: 2.7,
    })
    this.scene.background = new THREE.Color('#cfe0f5')
    fusionner(this.scene, [])
    appliquerMoment(this.scene, options.moment, true)

    this.rues = new Rues(ANNEAUX, [
      ...Object.values(lieux).map((l) => l.rue),
      ...(SORTIES_PLACE as Point[]),
    ])

    // The hosts outside their places.
    const apparences: Record<string, Apparence> = {
      ...(CASTING as Record<string, Apparence>),
      ...(options.hotes ?? {}),
    }
    for (const [lieu, hote] of Object.entries(HOTES) as [
      string,
      { cle: string; decalage: [number, number]; cap: number },
    ][]) {
      const l = lieux[lieu]
      const apparence = apparences[hote.cle]
      if (!l || !apparence) continue
      const figure = personnage(apparence)
      figure.scale.setScalar(ECHELLE_PERSO)
      figure.position.set(l.porte.x + hote.decalage[0], 0.17, l.porte.z + hote.decalage[1])
      figure.rotation.y = hote.cap
      ombreRonde(figure)
      this.scene.add(figure)
      this.hotes.set(lieu, new Acteur(figure))
    }
    // People walking the sidewalks.
    BOUCLES.forEach((boucle, i) => {
      const figure = personnage(PASSANTS[i % PASSANTS.length] as Apparence)
      figure.scale.setScalar(ECHELLE_PERSO)
      ombreRonde(figure)
      this.scene.add(figure)
      this.marcheurs.push({ figure, boucle })
    })
    // The person's own character.
    this.joueur = personnage(options.joueur)
    this.joueur.scale.setScalar(ECHELLE_PERSO)
    ombreRonde(this.joueur)
    this.scene.add(this.joueur)
    this.acteurJoueur = new Acteur(this.joueur)
    this.position = options.position && lieux[options.position] ? options.position : null
    const ici = this.position ? lieux[this.position]!.porte : DEPART
    this.joueur.position.set(ici.x, 0.17, ici.z)
    this.joueur.rotation.y = 0.75
    this.centrerSur(ici, true)

    this.camera = cameraCarte(window.innerWidth, window.innerHeight, {
      cx: this.centre.x,
      cz: this.centre.z,
      largeur: this.largeur,
    })
    this.reperes = new Reperes((cle) => options.surLieu(cle))
    for (const [cle, l] of Object.entries(lieux))
      this.reperes.ancrer(cle, new THREE.Vector3(l.x, l.y, l.z))
    this.reperes.mettreAJour(options.reperes)
    this.ecouterGestes()
  }

  activer(active: boolean): void {
    this.active = active
    this.reperes.afficher(active)
    this.doigts.clear()
  }

  mettreAJourReperes(reperes: Repere[]): void {
    this.reperes.mettreAJour(reperes)
  }

  /** Walks the character to a place, along the streets; the host hears `arrive` at the door. */
  aller(cle: string): void {
    const cible = this.lieux[cle]
    if (!cible) return
    if (this.position === cle && !this.chemin) {
      this.options.surArrivee(cle)
      return
    }
    const ici = { x: this.joueur.position.x, z: this.joueur.position.z }
    const points: Point[] = [ici]
    let depuis: number
    if (this.position && this.lieux[this.position] && !this.chemin) {
      const l = this.lieux[this.position]!
      points.push(l.rue)
      depuis = this.rues.plusProche(l.rue)
    } else {
      // From the square or mid-walk: to the nearest road stop first.
      depuis = this.rues.plusProche(ici)
    }
    const route = this.rues.chemin(depuis, this.rues.plusProche(cible.rue))
    points.push(...route, cible.rue, cible.porte)
    this.chemin = points.filter(
      (p, i) => i === 0 || Math.hypot(p.x - points[i - 1]!.x, p.z - points[i - 1]!.z) > 1e-3,
    )
    this.parcouru = 0
    this.destination = cle
    this.position = null
    this.suivre = true
  }

  vue(vue: 'quartier' | 'ville', lieu?: string): void {
    this.largeurVisee = vue === 'ville' ? LARGEUR_VILLE : LARGEUR_QUARTIER
    if (vue === 'ville') {
      this.centre.set(-0.5, 0, -0.5)
      this.suivre = false
    } else if (lieu && this.lieux[lieu]) {
      this.centrerSur(this.lieux[lieu]!, false)
      this.suivre = false
    } else {
      this.suivre = true
    }
  }

  redimensionner(): void {
    this.appliquerCamera()
  }

  avancer(t: number, dt: number): void {
    this.horloge = t
    // The person's character, on its way.
    if (this.chemin) {
      const total = longueur(this.chemin)
      this.parcouru = Math.min(total, this.parcouru + VITESSE_JOUEUR * dt)
      const { p, cap } = surLeChemin(this.chemin, this.parcouru)
      this.joueur.position.set(p.x, 0.17, p.z)
      this.joueur.rotation.y = cap
      this.acteurJoueur.membres.marcher(this.parcouru / FOULEE)
      if (this.parcouru >= total) {
        this.chemin = null
        this.acteurJoueur.membres.repos()
        this.joueur.rotation.y = Math.PI * 0.25
        this.position = this.destination
        const arrive = this.destination
        this.destination = null
        if (arrive) {
          this.hotes.get(arrive)?.agir({ nom: 'geste', cote: 'droit' }, () => null)
          setTimeout(() => this.hotes.get(arrive)?.agir({ nom: 'repos' }, () => null), 1400)
          this.options.surArrivee(arrive)
        }
      }
    } else {
      this.acteurJoueur.avancer(t, dt)
    }
    for (const h of this.hotes.values()) h.avancer(t, dt)
    for (const m of this.marcheurs) {
      const distance = VITESSE_PASSANTS * t
      const { x, z, cap } = surLaBoucle(m.boucle, distance)
      m.figure.position.set(x, 0.17, z)
      m.figure.rotation.y = cap
      ;(m.figure.userData as { marcher(p: number): void }).marcher(distance / FOULEE)
    }
    // The camera follows the walk unless a finger moved the map in the last two seconds.
    // While walking to a place, the camera goes to the place: its sheet is what the person reads,
    // and the character walks into view.
    if (this.suivre && t - this.derniereMain > 2) {
      const but = this.chemin && this.destination ? this.lieux[this.destination]?.porte : null
      const vise = this.viseeSur(but ?? { x: this.joueur.position.x, z: this.joueur.position.z })
      this.centre.lerp(vise, Math.min(1, dt * 2.2))
    }
    this.largeur += (this.largeurVisee - this.largeur) * Math.min(1, dt * 5)
    this.appliquerCamera()
  }

  dessinerReperes(): void {
    const echelle = THREE.MathUtils.clamp(LARGEUR_QUARTIER / this.largeur, 0.72, 1.1)
    this.reperes.placer(this.camera, window.innerWidth, window.innerHeight, echelle)
  }

  detruire(): void {
    this.reperes.vider()
    this.toile.onpointerdown = null
    this.toile.onpointermove = null
    this.toile.onpointerup = null
    this.toile.onpointercancel = null
  }

  /** The parts of the screen the host covers, top and bottom (fractions of its height). */
  private marges = { haut: 0.12, bas: 0.3 }

  definirMarges(haut: number, bas: number): void {
    this.marges = {
      haut: THREE.MathUtils.clamp(haut, 0, 0.5),
      bas: THREE.MathUtils.clamp(bas, 0, 0.85),
    }
  }

  /** The point the camera aims at so `p` sits in the middle of the band the host leaves free. */
  private viseeSur(p: Point): THREE.Vector3 {
    const hauteurVue = (this.largeur * window.innerHeight) / window.innerWidth
    const milieuLibre = (this.marges.haut + (1 - this.marges.bas)) / 2
    const k = (hauteurVue * (0.5 - milieuLibre)) / Math.sin(THREE.MathUtils.degToRad(ELEVATION))
    return new THREE.Vector3(p.x + k * Math.SQRT1_2, 0, p.z + k * Math.SQRT1_2)
  }

  private centrerSur(p: Point, immediat: boolean): void {
    const v = this.viseeSur(p)
    if (immediat) this.centre.copy(v)
    else this.centre.copy(v)
  }

  private appliquerCamera(): void {
    if (!this.camera) return
    this.centre.x = THREE.MathUtils.clamp(this.centre.x, -LIMITE, LIMITE)
    this.centre.z = THREE.MathUtils.clamp(this.centre.z, -LIMITE, LIMITE)
    const l = window.innerWidth
    const h = window.innerHeight
    const hauteur = (this.largeur * h) / l
    this.camera.left = -this.largeur / 2
    this.camera.right = this.largeur / 2
    this.camera.top = hauteur / 2
    this.camera.bottom = -hauteur / 2
    this.camera.updateProjectionMatrix()
    orienterCamera(this.camera, this.centre.x, this.centre.z, ELEVATION)
  }

  private ecouterGestes(): void {
    const toile = this.toile
    toile.style.touchAction = 'none'
    toile.onpointerdown = (e) => {
      if (!this.active) return
      toile.setPointerCapture(e.pointerId)
      this.doigts.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        x0: e.clientX,
        y0: e.clientY,
        t0: performance.now(),
      })
      if (this.doigts.size === 2) this.ecartPince = this.ecartDoigts()
      this.derniereMain = this.horloge
    }
    toile.onpointermove = (e) => {
      const d = this.doigts.get(e.pointerId)
      if (!d) return
      const dx = e.clientX - d.x
      const dy = e.clientY - d.y
      d.x = e.clientX
      d.y = e.clientY
      this.derniereMain = this.horloge
      if (this.doigts.size === 2) {
        const ecart = this.ecartDoigts()
        if (this.ecartPince > 0) {
          this.largeurVisee = THREE.MathUtils.clamp(
            this.largeurVisee * (this.ecartPince / ecart),
            LARGEUR_MIN,
            LARGEUR_VILLE + 4,
          )
          this.largeur = this.largeurVisee
        }
        this.ecartPince = ecart
        this.suivre = false
        return
      }
      this.deplacer(dx, dy)
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 8) this.suivre = false
    }
    const fin = (e: PointerEvent) => {
      const d = this.doigts.get(e.pointerId)
      this.doigts.delete(e.pointerId)
      if (this.doigts.size < 2) this.ecartPince = 0
      if (!d || e.type === 'pointercancel') return
      const bouge = Math.hypot(e.clientX - d.x0, e.clientY - d.y0)
      if (bouge < 12 && performance.now() - d.t0 < 900) this.toucher(e.clientX, e.clientY)
    }
    toile.onpointerup = fin
    toile.onpointercancel = fin
  }

  private ecartDoigts(): number {
    const [a, b] = [...this.doigts.values()]
    return a && b ? Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) : 1
  }

  /** Moves the map under the finger: screen pixels to metres on the ground. */
  private deplacer(dx: number, dy: number): void {
    const parPixel = this.largeur / window.innerWidth
    const droite = new THREE.Vector3()
      .setFromMatrixColumn(this.camera.matrixWorld, 0)
      .setY(0)
      .normalize()
    const haut = new THREE.Vector3()
      .setFromMatrixColumn(this.camera.matrixWorld, 1)
      .setY(0)
      .normalize()
    const sinus = Math.sin(THREE.MathUtils.degToRad(ELEVATION))
    this.centre.addScaledVector(droite, -dx * parPixel)
    this.centre.addScaledVector(haut, (dy * parPixel) / sinus)
  }

  /** A tap: which place's building is under the finger. */
  private toucher(x: number, y: number): void {
    const ndc = new THREE.Vector2(
      (x / window.innerWidth) * 2 - 1,
      -(y / window.innerHeight) * 2 + 1,
    )
    const rayon = new THREE.Raycaster()
    rayon.setFromCamera(ndc, this.camera)
    let meilleur: { cle: string; d: number } | null = null
    const point = new THREE.Vector3()
    for (const [cle, l] of Object.entries(this.lieux)) {
      if (rayon.ray.intersectBox(l.boite, point)) {
        const d = point.distanceTo(rayon.ray.origin)
        if (!meilleur || d < meilleur.d) meilleur = { cle, d }
      }
    }
    if (meilleur) this.options.surLieu(meilleur.cle)
  }
}
