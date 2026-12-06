// The city on the map: built once, its shadows drawn only when the view moves to a part they do
// not cover, people walking the sidewalks, the hosts outside their places, the other players at
// the doors of their houses on the outer ring (« Le quartier », redrawn alone when the host sends
// them again), and the person's own character walking the streets to the place or the house they
// tap. One finger moves the map, two zoom between the neighbourhood and the whole city, a tap on a
// building or its marker tells the host which place or house it is.
import * as THREE from 'three'

import {
  ANNEAUX,
  BORD_VILLE,
  DEPART,
  ECHELLE_PERSO,
  HOTES,
  SORTIES_PLACE,
  cameraCarte,
  construireVille,
  lotsDuQuartier,
  orienterCamera,
} from '../monde/carte.js'
import { CASTING, PASSANTS } from '../monde/casting.js'
import { fusionner } from '../monde/fusion.js'
import { lumieres } from '../monde/kit.js'
import { personnage } from '../monde/perso.js'
import type { Apparence, LieuAjoute, Moment, Repere, Voisin } from '../protocole'
import { Acteur } from './acteurs'
import { longueur, Rues, surLeChemin, type Point } from './chemins'
import { alleger, COUCHE_DETAILS, ombreRonde } from './figures'
import { estVoisin, lireVoisins, Quartier, type Lot } from './quartier'
import { Reperes } from './reperes'
import { appliquerMoment } from './rendu'

interface Lieu {
  x: number
  z: number
  y: number
  porte: Point
  rue: Point
  boite: THREE.Box3
  /** A house's garden path, from the street to the door. */
  allee?: Point[]
  /** The way the person faces on arriving, when it is not towards the viewer. */
  cap?: number
}

interface Marcheur {
  figure: THREE.Object3D
  boucle: [number, number, number, number, number]
}

const VITESSE_JOUEUR = 3.2 // m/s at the map's scale
/** A walk across the whole town takes no longer than this: the character hurries on long ones. */
const DUREE_MAX_MARCHE = 12
const VITESSE_PASSANTS = 0.9
const FOULEE = 0.95
const LARGEUR_QUARTIER = 18.5
/**
 * « Toute la ville »: the town from its north edge to the stadium, every place's marker apart
 * from the others. The phone is narrow, so the town's east and west run off the sides.
 */
const LARGEUR_VILLE = 48
const LARGEUR_MIN = 12
/**
 * How far the middle of the band the host leaves free goes: the outer boulevard and a strip of
 * fields come into view, and a player's house on the outer ring can sit in that middle.
 */
const LIMITE = BORD_VILLE + 1.5
const ELEVATION = 48
/** Wider than this, a face is a few pixels: its small parts (eyes, mouth, hands) are not drawn. */
const LARGEUR_DETAILS = 26
/** The sun, from the target: the same light as the decors, the shadows falling to the east. */
const SOLEIL: [number, number, number] = [-14, 22, 9]
/** The tallest thing in town (the office tower's roof), for what the shadows must cover. */
const HAUTEUR_MAX = 9.5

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
  // The outer district: around blocks of ordinary streets and houses.
  [16.8, 25, 2.85, 0.15, 1],
  [8.6, 25, 2.85, 0.45, -1],
  [-8.6, -25, 2.85, 0.6, -1],
  [-25, -25, 2.85, 0.3, 1],
  [-33.2, -25, 2.85, 0.7, -1],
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

export interface OptionsCarte {
  reperes: Repere[]
  joueur: Apparence
  position: string | null
  moment: Moment
  ajoutes: LieuAjoute[]
  /** The other players' houses (« Le quartier »); none, the outer ring keeps its calm houses. */
  voisins?: Voisin[]
  hotes?: Record<string, Apparence>
  surLieu: (cle: string) => void
  surArrivee: (cle: string) => void
}

/** The point of the ground the map's camera sees at (sx, sy) metres from the middle of the screen, at height h. */
function pointVu(centre: THREE.Vector3, sx: number, sy: number, h: number): THREE.Vector3 {
  const el = THREE.MathUtils.degToRad(ELEVATION)
  const az = THREE.MathUtils.degToRad(45)
  const q = new THREE.Vector3(
    centre.x + sx * Math.cos(az) - sy * Math.sin(el) * Math.sin(az),
    sy * Math.cos(el),
    centre.z - sx * Math.sin(az) - sy * Math.sin(el) * Math.cos(az),
  )
  const t = (q.y - h) / Math.sin(el)
  return q.add(
    new THREE.Vector3(
      -Math.cos(el) * Math.sin(az),
      -Math.sin(el),
      -Math.cos(el) * Math.cos(az),
    ).multiplyScalar(t),
  )
}

export class CarteVivante {
  readonly scene = new THREE.Scene()
  readonly camera: THREE.OrthographicCamera
  private readonly lieux: Record<string, Lieu>
  private readonly rues: Rues
  /** The same streets with a stop in front of each player's house, for the walks to and from one. */
  private ruesQuartier: Rues
  private readonly quartier: Quartier
  private readonly reperes: Reperes
  private joueur: THREE.Object3D
  private acteurJoueur: Acteur
  /** The look the person's character wears now, to redress it only when it changed. */
  private apparenceJoueur: string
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
  private readonly soleil: THREE.DirectionalLight
  /** The sun's frame: x and y across its rays, z towards it. */
  private readonly axes: { x: THREE.Vector3; y: THREE.Vector3; z: THREE.Vector3 }
  /** The part of the town the shadow map covers, in the sun's frame: centre and half-sizes. */
  private ombre = { x: 0, y: 0, dx: 0, dy: 0 }
  /** Something that casts a shadow changed (the neighbourhood): the shadows are drawn again. */
  private ombresAFaire = false

  constructor(
    private readonly toile: HTMLCanvasElement,
    private readonly options: OptionsCarte,
  ) {
    const { lieux, calmes } = construireVille(this.scene, {
      ajoutes: options.ajoutes as never,
    }) as { lieux: Record<string, Lieu>; calmes: Map<string, THREE.Object3D> }
    this.lieux = lieux
    this.soleil = lumieres(this.scene, {
      cible: new THREE.Vector3(0, 0, 0),
      etendue: 32,
      soleil: SOLEIL,
      intensite: 2.7,
    }) as THREE.DirectionalLight
    const z = new THREE.Vector3(...SOLEIL).normalize()
    const x = new THREE.Vector3(0, 1, 0).cross(z).normalize()
    this.axes = { x, y: new THREE.Vector3().crossVectors(z, x), z }
    this.scene.background = new THREE.Color('#cfe0f5')
    // The calm blocks a player's house may take are merged each on its own, so they can be hidden.
    const lots = lotsDuQuartier(options.ajoutes as never) as Lot[]
    const reserves = new Map<string, THREE.Object3D>()
    for (const lot of lots) {
      const k = lot.bloc.join(',')
      const calme = calmes.get(k)
      if (!calme || reserves.has(k)) continue
      fusionner(calme, [], { couleurs: true, zones: false })
      reserves.set(k, calme)
    }
    fusionner(this.scene, [...reserves.values()], { couleurs: true })
    this.scene.onBeforeRender = (rendu) => this.cadrerOmbres(rendu)

    this.rues = new Rues(ANNEAUX, [
      ...Object.values(lieux).map((l) => l.rue),
      ...(SORTIES_PLACE as Point[]),
    ])
    this.quartier = new Quartier(this.scene, reserves, lots)
    this.quartier.poser(lireVoisins(options.voisins ?? []), { toutDeSuite: true })
    this.ruesQuartier = this.ruesAvecMaisons()
    appliquerMoment(this.scene, options.moment, true)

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
      alleger(figure)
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
      alleger(figure)
      figure.scale.setScalar(ECHELLE_PERSO)
      ombreRonde(figure)
      this.scene.add(figure)
      this.marcheurs.push({ figure, boucle })
    })
    // The person's own character.
    this.apparenceJoueur = JSON.stringify(options.joueur)
    this.joueur = personnage(options.joueur)
    alleger(this.joueur)
    this.joueur.scale.setScalar(ECHELLE_PERSO)
    ombreRonde(this.joueur)
    this.scene.add(this.joueur)
    this.acteurJoueur = new Acteur(this.joueur)
    this.position = this.lieu(options.position) ? options.position : null
    const ici = this.lieu(this.position)?.porte ?? DEPART
    this.joueur.position.set(ici.x, 0.17, ici.z)
    this.joueur.rotation.y = 0.75
    this.centrerSur(ici, true)

    this.camera = cameraCarte(window.innerWidth, window.innerHeight, {
      cx: this.centre.x,
      cz: this.centre.z,
      largeur: this.largeur,
    })
    this.camera.layers.enable(COUCHE_DETAILS)
    this.reperes = new Reperes((cle) => options.surLieu(cle))
    for (const [cle, l] of Object.entries(lieux))
      this.reperes.ancrer(cle, new THREE.Vector3(l.x, l.y, l.z))
    this.reperes.mettreAJour(options.reperes)
    this.reperes.poserVoisins(this.quartier.toutes)
    this.ecouterGestes()
  }

  /** A place or a player's house, by its key. */
  private lieu(cle: string | null | undefined): Lieu | undefined {
    if (!cle) return undefined
    return this.lieux[cle] ?? this.quartier.maison(cle)
  }

  private ruesAvecMaisons(): Rues {
    const maisons = this.quartier.toutes
    if (maisons.length === 0) return this.rues
    return new Rues(ANNEAUX, [
      ...Object.values(this.lieux).map((l) => l.rue),
      ...(SORTIES_PLACE as Point[]),
      ...maisons.map((m) => m.rue),
    ])
  }

  /**
   * The neighbourhood again, in place of the one shown: only its blocks are rebuilt. Someone
   * standing at a house that left or moved steps back out to the street; a walk to a house that
   * moved follows it, a walk to one that left ends in the street.
   */
  poserVoisins(brut: unknown): void {
    const avant = new Map(this.quartier.toutes.map((m) => [m.cle, m]))
    if (!this.quartier.poser(lireVoisins(brut))) return
    this.reperes.poserVoisins(this.quartier.toutes)
    this.ruesQuartier = this.ruesAvecMaisons()
    this.ombresAFaire = true
    /** The house at `cle` as it was, when it left or moved; null when it stayed or was none. */
    const partie = (cle: string | null) => {
      const ancienne = cle ? avant.get(cle) : undefined
      if (!ancienne) return null
      const nouvelle = this.quartier.maison(cle)
      const restee =
        nouvelle && nouvelle.porte.x === ancienne.porte.x && nouvelle.porte.z === ancienne.porte.z
      return restee ? null : { ancienne, encore: Boolean(nouvelle) }
    }
    const ici = { x: this.joueur.position.x, z: this.joueur.position.z }
    const vers = this.chemin ? partie(this.destination) : partie(this.position)
    if (!vers) return
    if (this.chemin && vers.encore) {
      this.aller(this.destination!)
      return
    }
    this.chemin = [ici, ...[...vers.ancienne.allee].reverse(), vers.ancienne.rue]
    this.parcouru = 0
    this.destination = null
    this.position = null
  }

  activer(active: boolean): void {
    this.active = active
    this.reperes.afficher(active)
    this.doigts.clear()
  }

  mettreAJourReperes(reperes: Repere[]): void {
    this.reperes.mettreAJour(reperes)
  }

  /** The person's character in a new look (made or changed in the editor), where it stands. */
  habillerJoueur(apparence: Apparence): void {
    const cle = JSON.stringify(apparence)
    if (cle === this.apparenceJoueur) return
    this.apparenceJoueur = cle
    const ancien = this.joueur
    const figure = personnage(apparence)
    alleger(figure)
    figure.scale.setScalar(ECHELLE_PERSO)
    ombreRonde(figure)
    figure.position.copy(ancien.position)
    figure.rotation.copy(ancien.rotation)
    this.scene.remove(ancien)
    ancien.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.geometry) m.geometry.dispose()
    })
    this.scene.add(figure)
    this.joueur = figure
    this.acteurJoueur = new Acteur(figure)
  }

  /** Walks the character to a place, along the streets; the host hears `arrive` at the door. */
  aller(cle: string): void {
    const cible = this.lieu(cle)
    if (!cible) return
    if (this.position === cle && !this.chemin) {
      this.options.surArrivee(cle)
      return
    }
    // The walks between places keep their streets; the stops in front of the houses are only for
    // the walks that start or end at one.
    const rues = estVoisin(cle) || estVoisin(this.position) ? this.ruesQuartier : this.rues
    const ici = { x: this.joueur.position.x, z: this.joueur.position.z }
    const points: Point[] = [ici]
    let depuis: number
    const depart = this.chemin ? undefined : this.lieu(this.position)
    if (depart) {
      points.push(...[...(depart.allee ?? [])].reverse(), depart.rue)
      depuis = rues.plusProche(depart.rue)
    } else {
      // From the square or mid-walk: to the nearest road stop first.
      depuis = rues.plusProche(ici)
    }
    const route = rues.chemin(depuis, rues.plusProche(cible.rue))
    points.push(...route, cible.rue, ...(cible.allee ?? []), cible.porte)
    this.chemin = points.filter(
      (p, i) => i === 0 || Math.hypot(p.x - points[i - 1]!.x, p.z - points[i - 1]!.z) > 1e-3,
    )
    this.parcouru = 0
    this.destination = cle
    this.position = null
    this.suivre = true
  }

  vue(vue: 'quartier' | 'ville', lieu?: string, largeur?: number): void {
    this.largeurVisee = vue === 'ville' ? LARGEUR_VILLE : LARGEUR_QUARTIER
    if (largeur !== undefined) {
      this.largeurVisee = THREE.MathUtils.clamp(largeur, 6, LARGEUR_VILLE)
      this.largeur = this.largeurVisee
    }
    if (vue === 'ville') {
      this.centre.copy(this.viseeSur(this.milieuDesLieux(LARGEUR_VILLE), LARGEUR_VILLE))
      this.suivre = false
    } else if (this.lieu(lieu)) {
      this.centrerSur(this.lieu(lieu)!, false)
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
    // The neighbourhood sent again lands one block per image; the shadows follow the last one.
    if (this.quartier.avancer()) this.ombresAFaire = true
    // The person's character, on its way.
    if (this.chemin) {
      const total = longueur(this.chemin)
      const vitesse = Math.max(VITESSE_JOUEUR, total / DUREE_MAX_MARCHE)
      this.parcouru = Math.min(total, this.parcouru + vitesse * dt)
      const { p, cap } = surLeChemin(this.chemin, this.parcouru)
      this.joueur.position.set(p.x, 0.17, p.z)
      this.joueur.rotation.y = cap
      this.acteurJoueur.membres.marcher(
        this.parcouru / (FOULEE * Math.sqrt(vitesse / VITESSE_JOUEUR)),
      )
      if (this.parcouru >= total) {
        this.chemin = null
        this.acteurJoueur.membres.repos()
        this.joueur.rotation.y = this.lieu(this.destination)?.cap ?? Math.PI * 0.25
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
      const but = this.chemin && this.destination ? this.lieu(this.destination)?.porte : null
      const vise = this.viseeSur(but ?? { x: this.joueur.position.x, z: this.joueur.position.z })
      this.centre.lerp(vise, Math.min(1, dt * 2.2))
    }
    this.largeur += (this.largeurVisee - this.largeur) * Math.min(1, dt * 5)
    this.appliquerCamera()
  }

  dessinerReperes(): void {
    const echelle = THREE.MathUtils.clamp(LARGEUR_QUARTIER / this.largeur, 0.72, 1.1)
    this.reperes.placer(
      this.camera,
      window.innerWidth,
      window.innerHeight,
      echelle,
      this.largeur > LARGEUR_DETAILS,
      this.destination ?? this.position,
    )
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

  /**
   * The ground point to put in the middle of the free band so every place and its marker shows:
   * the middle of their spread on the screen, from the highest label to the lowest doorstep.
   */
  private milieuDesLieux(largeur: number): Point {
    const el = THREE.MathUtils.degToRad(ELEVATION)
    /** A marker's label above its anchor, 30 pixels at the city view's scale, in metres of screen. */
    const etiquette = (30 * largeur) / window.innerWidth
    let uMin = Infinity
    let uMax = -Infinity
    let sMin = Infinity
    let sMax = -Infinity
    for (const l of Object.values(this.lieux)) {
      const u = (l.x - l.z) * Math.SQRT1_2
      const sol = (l.x + l.z) * Math.SQRT1_2 * Math.sin(el)
      uMin = Math.min(uMin, u)
      uMax = Math.max(uMax, u)
      sMin = Math.min(sMin, sol - l.y * Math.cos(el) - etiquette)
      sMax = Math.max(sMax, sol)
    }
    const u = (uMin + uMax) / 2
    const w = (sMin + sMax) / 2 / Math.sin(el)
    return { x: (u + w) * Math.SQRT1_2, z: (w - u) * Math.SQRT1_2 }
  }

  /**
   * The shadows are drawn once for a part of the town around the view, sharp enough for the
   * neighbourhood and wide enough for the whole town, and drawn again only when the view leaves
   * that part or zooms far into it. Runs before each image, before the renderer's shadow pass.
   */
  private cadrerOmbres(rendu: THREE.WebGLRenderer): void {
    if (!this.camera) return
    if (this.ombresAFaire) {
      this.ombresAFaire = false
      rendu.shadowMap.needsUpdate = true
    }
    const { x: ax, y: ay, z: az } = this.axes
    const largeur = Math.max(this.largeur, this.largeurVisee)
    const hauteur = (largeur * window.innerHeight) / window.innerWidth
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    for (const sx of [-0.5, 0.5])
      for (const sy of [-0.5, 0.5])
        for (const h of [0, HAUTEUR_MAX]) {
          const p = pointVu(this.centre, sx * largeur, sy * hauteur, h)
          minX = Math.min(minX, p.dot(ax))
          maxX = Math.max(maxX, p.dot(ax))
          minY = Math.min(minY, p.dot(ay))
          maxY = Math.max(maxY, p.dot(ay))
        }
    const o = this.ombre
    const couvert =
      minX >= o.x - o.dx && maxX <= o.x + o.dx && minY >= o.y - o.dy && maxY <= o.y + o.dy
    const trop =
      (maxX - minX) * (maxY - minY) < 0.3 * 4 * o.dx * o.dy &&
      Math.abs(this.largeur - this.largeurVisee) < 0.3
    if (couvert && !trop) return
    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    const dx = ((maxX - minX) / 2) * 1.25 + 1.5
    const dy = ((maxY - minY) / 2) * 1.25 + 1.5
    this.ombre = { x: cx, y: cy, dx, dy }
    // The ground point at the middle of that part, in the sun's frame (cx, cy).
    const det = ax.x * ay.z - ax.z * ay.x
    const cible = new THREE.Vector3((cx * ay.z - ax.z * cy) / det, 0, (ax.x * cy - cx * ay.x) / det)
    // From the sun, the part's nearest and farthest points: its corners on the ground and up high.
    const loin = (HAUTEUR_MAX + dy * ay.y) / az.y
    const pres = (-dy * ay.y) / az.y
    const distance = loin + 2
    this.soleil.position.copy(cible).addScaledVector(az, distance)
    this.soleil.target.position.copy(cible)
    this.soleil.updateMatrix()
    this.soleil.updateMatrixWorld(true)
    this.soleil.target.updateMatrix()
    this.soleil.target.updateMatrixWorld(true)
    const cam = this.soleil.shadow.camera
    cam.left = -dx
    cam.right = dx
    cam.top = dy
    cam.bottom = -dy
    cam.near = 0.5
    cam.far = distance - pres + 2
    cam.updateProjectionMatrix()
    rendu.shadowMap.needsUpdate = true
  }

  /**
   * How far, on the ground and along each axis, the point the camera aims at stands from the
   * point in the middle of the band the host leaves free (the sheet covers the bottom).
   */
  private decalageBande(largeur = this.largeur): number {
    const hauteurVue = (largeur * window.innerHeight) / window.innerWidth
    const milieuLibre = (this.marges.haut + (1 - this.marges.bas)) / 2
    const k = (hauteurVue * (0.5 - milieuLibre)) / Math.sin(THREE.MathUtils.degToRad(ELEVATION))
    return k * Math.SQRT1_2
  }

  /** The point the camera aims at so `p` sits in the middle of the band the host leaves free. */
  private viseeSur(p: Point, largeur = this.largeur): THREE.Vector3 {
    const d = this.decalageBande(largeur)
    return new THREE.Vector3(p.x + d, 0, p.z + d)
  }

  private centrerSur(p: Point, immediat: boolean): void {
    const v = this.viseeSur(p)
    if (immediat) this.centre.copy(v)
    else this.centre.copy(v)
  }

  private appliquerCamera(): void {
    if (!this.camera) return
    // The limit holds what the person sees, the middle of the free band, not the point the camera
    // aims at: with a tall sheet open the two stand far apart, and a limit on the aim kept a house
    // of the outer ring under the sheet that was talking about it (2026-11-27).
    const d = this.decalageBande()
    this.centre.x = THREE.MathUtils.clamp(this.centre.x, -LIMITE + d, LIMITE + d)
    this.centre.z = THREE.MathUtils.clamp(this.centre.z, -LIMITE + d, LIMITE + d)
    const l = window.innerWidth
    const h = window.innerHeight
    const hauteur = (this.largeur * h) / l
    this.camera.left = -this.largeur / 2
    this.camera.right = this.largeur / 2
    this.camera.top = hauteur / 2
    this.camera.bottom = -hauteur / 2
    this.camera.updateProjectionMatrix()
    orienterCamera(this.camera, this.centre.x, this.centre.z, ELEVATION)
    if (this.largeur > LARGEUR_DETAILS) this.camera.layers.disable(COUCHE_DETAILS)
    else this.camera.layers.enable(COUCHE_DETAILS)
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

  /** A tap: which place's building, or which player's house, is under the finger. */
  private toucher(x: number, y: number): void {
    const ndc = new THREE.Vector2(
      (x / window.innerWidth) * 2 - 1,
      -(y / window.innerHeight) * 2 + 1,
    )
    const rayon = new THREE.Raycaster()
    rayon.setFromCamera(ndc, this.camera)
    let meilleur: { cle: string; d: number } | null = null
    const point = new THREE.Vector3()
    const cibles: [string, Lieu][] = [
      ...Object.entries(this.lieux),
      ...this.quartier.toutes.map((m): [string, Lieu] => [m.cle, m]),
    ]
    for (const [cle, l] of cibles) {
      if (rayon.ray.intersectBox(l.boite, point)) {
        const d = point.distanceTo(rayon.ray.origin)
        if (!meilleur || d < meilleur.d) meilleur = { cle, d }
      }
    }
    if (meilleur) this.options.surLieu(meilleur.cle)
  }
}
