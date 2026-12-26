// A decor on stage: the room built by the world's decor, the characters the host sent seated in
// their places, the camera moving between the decor's named views, and, where the decor has one,
// a crowd that gathers or walks away as the host says.
import * as THREE from 'three'

import { CASTING, PASSANTS } from '../monde/casting.js'
import { DECORS } from '../monde/decors/index.js'
import { personnage } from '../monde/perso.js'
import type { Acteur as ActeurHote, Apparence, GestePublic, Signe } from '../protocole'
import { Acteur } from './acteurs'
import { creerSigne, TAILLE_SIGNE } from './signes'

const HAUT = new THREE.Vector3(0, 1, 0)
/** The face a listener of « Lis la salle » is drawn with: every feeling 1.5 times wider. */
const ACCENT_AUDITEUR = 1.5
/**
 * How high the camera looks at a room from, tried in this order: low enough to see faces rather
 * than the tops of heads, raised only as far as it takes for no face to hide behind another.
 */
const HAUTEURS_SALLE = [20, 24, 28, 32, 36, 40, 44, 48]
/**
 * The headings tried around the line from the person to the room: a room in two groups (the
 * investors at their table, the public on the side) is seen whole from further round.
 */
const CAPS_SALLE = [0, -20, 20, -40, 40, -60, 60, -80, 80]
/** A view's subjects are the people inside the band it was framed for (header 0.12, panel 0.42). */
const BANDE_DE_REFERENCE = { haut: 0.12, bas: 0.42 }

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
  /**
   * Seats the decor fills when nobody is cast there, when the scene opens on a view that shows the
   * room in use: a person who speaks to a class faces pupils, never empty desks.
   */
  figurants?: { places: string[]; vues: string[] }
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
  private readonly figurants = new Set<string>()
  private presents = 0
  readonly tailleFoule: number
  /** The listeners of « Lis la salle », by key. */
  private readonly auditeurs = new Set<string>()
  /** The people the camera frames on purpose; null: the ones the current view frames. */
  private sujets: string[] | null = null
  /** A room being read: framed again when the panel under it changes height. */
  private salle: string[] | null = null
  /** The room framed again keeps the way it was asked for. */
  private salleYeux = false
  /** The pieces of decor hidden because they stood between the camera and a face. */
  private caches: THREE.Object3D[] = []
  private readonly signesAffiches = new Map<string, THREE.Sprite>()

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
      if (a.auditeur) this.auditeurs.add(a.cle)
      this.placer(a.cle, marque, a.apparence)
      const acteur = this.acteurs.get(a.cle)
      if (acteur && a.expression) acteur.membres.expression(a.expression)
      if (acteur && a.geste && a.geste !== 'aucun') acteur.poser(a.geste as GestePublic)
    }

    // The extras, in the seats nobody plays, for a view that shows the room in use. Not the host's
    // to address: a tap on one is not told.
    const figurants = resultat.figurants
    const nomVue = vueDepart && this.vues[vueDepart] ? vueDepart : resultat.vue
    if (figurants?.vues.includes(nomVue)) {
      const prises = new Set(this.placeDe.values())
      figurants.places.forEach((nom, k) => {
        const marque = marques.get(nom)
        if (!marque || prises.has(nom)) return
        // A child's seat (smaller than 1) never gets a beard or a suit; a step of 7 walks the
        // whole list before a look comes back.
        const enfant = (marque.userData.place as MarquePlace).echelle < 1
        const looks = (PASSANTS as Apparence[]).filter(
          (l) => !enfant || (!l.barbe && l.tenue !== 'tailleur'),
        )
        const cle = `figurant:${nom}`
        this.figurants.add(cle)
        this.marques.set(cle, marque)
        this.placer(cle, marque, looks[(k * 7 + 3) % looks.length]!)
      })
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
      if (this.figurants.has(cle)) continue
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
   * Frames the people at these places together. A room to read (« Lis la salle ») and anyone
   * framed `yeux` (the one who speaks in « Le ton juste ») are seen through the person's eyes, low
   * enough to see their faces; any other cast keeps the direction the current view looks from and
   * is seen from above.
   */
  cadrerSur(places: string[], yeux = false): void {
    this.montrerCaches()
    const cles = [...this.placeDe].filter(([, p]) => places.includes(p)).map(([c]) => c)
    const acteurs = cles.flatMap((c) => {
      const a = this.acteurs.get(c)
      return a ? [{ cle: c, acteur: a }] : []
    })
    if (acteurs.length === 0) return
    this.sujets = acteurs.map((a) => a.cle)
    // House lights up: a room is read in the light, even a theatre.
    if (!this.lumiereSalle) {
      this.lumiereSalle = new THREE.HemisphereLight('#fff4e6', '#5a463a', 1.6)
      this.scene.add(this.lumiereSalle)
    }
    if (yeux || acteurs.some((a) => this.auditeurs.has(a.cle))) {
      this.salle = places
      this.salleYeux = yeux
      this.cadrerSalle(acteurs, yeux)
      return
    }
    this.salle = null
    const points = acteurs.map((a) => a.acteur.membres.tete.getWorldPosition(new THREE.Vector3()))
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
    this.allerA(position, sphere.center)
  }

  /**
   * A room to read, seen through the person's eyes: the camera looks from the person's own
   * character towards the room, or from where the listeners look when the person is not on stage,
   * or from the current view when they sit facing every way. It starts 20° above them and rises
   * only until no face hides behind someone else's head; a piece of decor still in front of a face
   * (a railing, the front of a box) is hidden while the room is read. Everyone listening turns to
   * the camera, their posture (looking away, head down) on top, and fits the band above the panel
   * from the top of the head to the chest, where crossed arms and a phone are.
   */
  private cadrerSalle(acteurs: { cle: string; acteur: Acteur }[], yeux = false): void {
    const q = new THREE.Quaternion()
    const centreSalle = new THREE.Vector3()
    const regard = new THREE.Vector3()
    for (const { acteur } of acteurs) {
      centreSalle.add(acteur.figure.getWorldPosition(new THREE.Vector3()))
      const avant = new THREE.Vector3(0, 0, 1).applyQuaternion(
        (acteur.figure.parent ?? acteur.figure).getWorldQuaternion(q),
      )
      avant.y = 0
      if (avant.lengthSq() > 1e-6) regard.add(avant.normalize())
    }
    centreSalle.divideScalar(acteurs.length)
    regard.divideScalar(acteurs.length)
    const horizontal = new THREE.Vector3()
    const toi = acteurs.some((a) => a.cle === 'toi') ? null : this.acteurs.get('toi')
    const depuisToi = toi
      ? centreSalle.clone().sub(toi.figure.getWorldPosition(new THREE.Vector3())).setY(0)
      : null
    // Someone speaking to the person is seen from the front, where they face: from the person's
    // own place, a speaker at a desk or a microphone facing the room came out in profile.
    if (yeux && regard.length() >= 0.45) horizontal.copy(regard).negate().normalize()
    else if (depuisToi && depuisToi.length() >= 1.5) horizontal.copy(depuisToi).normalize()
    else if (regard.length() >= 0.45) horizontal.copy(regard).negate().normalize()
    else {
      this.camera.getWorldDirection(horizontal)
      horizontal.y = 0
      if (horizontal.lengthSq() < 1e-6) horizontal.set(0, 0, -1)
      horizontal.normalize()
    }
    const tourner = (vers: THREE.Vector3) => {
      for (const { cle, acteur } of acteurs) {
        if (!this.auditeurs.has(cle)) continue
        const ici = acteur.figure.getWorldPosition(new THREE.Vector3())
        const cap = Math.atan2(vers.x - ici.x, vers.z - ici.z)
        const parent = acteur.figure.parent
        const capParent = parent
          ? new THREE.Euler().setFromQuaternion(parent.getWorldQuaternion(q), 'YXZ').y
          : 0
        acteur.figure.rotation.y = angle(cap - capParent)
      }
      this.scene.updateMatrixWorld(true)
    }
    // Facing the way the camera looks from, before the heads are measured.
    tourner(centreSalle.clone().addScaledVector(horizontal, -50))
    // The camera is the person's eyes: their own character leaves the picture while they read.
    if (toi) {
      toi.figure.visible = false
      this.caches.push(toi.figure)
    }

    const points: THREE.Vector3[] = []
    for (const { acteur } of acteurs) {
      const tete = acteur.membres.tete
      const centre = tete.getWorldPosition(new THREE.Vector3())
      const e = tete.getWorldScale(new THREE.Vector3()).y
      // The head whole from any heading tried, and the chest under it.
      points.push(
        centre.clone().addScaledVector(HAUT, 0.42 * e),
        centre.clone().addScaledVector(HAUT, -0.62 * e),
        centre.clone().add(new THREE.Vector3(0.36 * e, 0, 0)),
        centre.clone().add(new THREE.Vector3(-0.36 * e, 0, 0)),
        centre.clone().add(new THREE.Vector3(0, 0, 0.36 * e)),
        centre.clone().add(new THREE.Vector3(0, 0, -0.36 * e)),
      )
      // A raised hand belongs in the picture.
      for (const bras of acteur.membres.bras) {
        const main = bras.children[1]?.getWorldPosition(new THREE.Vector3())
        if (main && main.y > centre.y - 0.1 * e) points.push(main)
      }
    }

    // For each heading around that one, the lowest height at which no face hides behind another;
    // then the heading that frames the room closest, a little against height (faces seen from
    // above read less well).
    let choix: { position: THREE.Vector3; cible: THREE.Vector3; note: number } | null = null
    for (const ecart of CAPS_SALLE) {
      const cap = horizontal.clone().applyAxisAngle(HAUT, THREE.MathUtils.degToRad(ecart))
      for (const degres of HAUTEURS_SALLE) {
        const hauteur = THREE.MathUtils.degToRad(degres)
        const d = cap.clone().multiplyScalar(Math.cos(hauteur))
        d.y = -Math.sin(hauteur)
        const cadre = this.ajuster(points, d.normalize())
        const caches = this.visagesCaches(cadre.position, acteurs)
        const note =
          cadre.distance * (1 + 0.015 * (degres - 20) + 0.003 * Math.abs(ecart)) + 1000 * caches
        if (!choix || note < choix.note) choix = { ...cadre, note }
        if (caches === 0) break
      }
    }
    if (!choix) return
    tourner(choix.position)
    // And they say it to the person: to the camera.
    if (yeux)
      for (const { acteur } of acteurs)
        acteur.agir({ nom: 'regarder', cible: 'camera' }, () => this.camera)
    for (const o of this.decorDevant(choix.position, acteurs)) {
      o.visible = false
      this.caches.push(o)
    }
    this.allerA(choix.position, choix.cible)
  }

  /**
   * Where the camera stands, looking along `d`, for these points to fill the band above the panel
   * (with a margin), whatever the depth of each: the tightest distance, the picture centred.
   */
  private ajuster(
    points: THREE.Vector3[],
    d: THREE.Vector3,
  ): { position: THREE.Vector3; cible: THREE.Vector3; distance: number } {
    const bande = Math.max(0.12, 1 - this.marges.haut - this.marges.bas)
    const zoom = THREE.MathUtils.clamp(bande / 0.46, 0.4, 1)
    const tv = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) / zoom
    const th = tv * this.camera.aspect
    const mx = 0.94
    const my = bande * 0.88
    const droite = new THREE.Vector3().crossVectors(d, HAUT).normalize()
    const haut = new THREE.Vector3().crossVectors(droite, d).normalize()
    const centre = new THREE.Vector3()
    for (const p of points) centre.add(p)
    centre.divideScalar(points.length)
    const rel = points.map((p) => {
      const v = p.clone().sub(centre)
      return { x: v.dot(droite), y: v.dot(haut), z: v.dot(d) }
    })
    let ex = 0
    let ey = 0
    let distance = 1.2
    for (let k = 0; k < 4; k += 1) {
      distance = 1.2
      for (const r of rel)
        distance = Math.max(
          distance,
          Math.abs(r.x - ex) / (mx * th) - r.z,
          Math.abs(r.y - ey) / (my * tv) - r.z,
        )
      let minX = Infinity
      let maxX = -Infinity
      let minY = Infinity
      let maxY = -Infinity
      for (const r of rel) {
        const px = (r.x - ex) / (distance + r.z)
        const py = (r.y - ey) / (distance + r.z)
        minX = Math.min(minX, px)
        maxX = Math.max(maxX, px)
        minY = Math.min(minY, py)
        maxY = Math.max(maxY, py)
      }
      ex += ((minX + maxX) / 2) * distance
      ey += ((minY + maxY) / 2) * distance
    }
    const cible = centre.clone().addScaledVector(droite, ex).addScaledVector(haut, ey)
    return { position: cible.clone().addScaledVector(d, -distance), cible, distance }
  }

  /**
   * From this point, how many of these faces someone else's head hides: a face whose eyes are
   * hidden counts whole, one with only the mouth hidden counts less. Heads are spheres here: the
   * test runs for every height and heading tried, so it stays cheap.
   */
  private visagesCaches(
    position: THREE.Vector3,
    acteurs: { cle: string; acteur: Acteur }[],
  ): number {
    const tetes: THREE.Sphere[] = []
    const tetesDe = new Map<Acteur, THREE.Sphere>()
    const e = new THREE.Vector3()
    for (const a of this.acteurs.values()) {
      if (!a.figure.visible) continue
      const tete = a.membres.tete
      const sphere = new THREE.Sphere(
        tete.getWorldPosition(new THREE.Vector3()),
        0.3 * tete.getWorldScale(e).y,
      )
      tetes.push(sphere)
      tetesDe.set(a, sphere)
    }
    const rayon = new THREE.Ray()
    const touche = new THREE.Vector3()
    let caches = 0
    for (const { acteur } of acteurs) {
      const sienne = tetesDe.get(acteur)
      if (!sienne) continue
      const [yeux, bouche] = pointsDuVisage(acteur, position).map((point) => {
        const loin = point.distanceTo(position)
        rayon.set(position, point.clone().sub(position).normalize())
        return tetes.some(
          (t) =>
            t !== sienne &&
            rayon.intersectSphere(t, touche) !== null &&
            touche.distanceTo(position) < loin - 0.02,
        )
      })
      caches += yeux ? 1 : bouche ? 0.4 : 0
    }
    return caches
  }

  /** The pieces of decor between this point and the faces (a railing, the front of a box). */
  private decorDevant(
    position: THREE.Vector3,
    acteurs: { cle: string; acteur: Acteur }[],
  ): THREE.Object3D[] {
    const figures = new Set<THREE.Object3D>()
    for (const a of this.acteurs.values()) figures.add(a.figure)
    for (const p of this.passants) figures.add(p.figure)
    const rayon = new THREE.Raycaster()
    rayon.camera = this.camera
    const decor = new Set<THREE.Object3D>()
    for (const { acteur } of acteurs) {
      for (const point of pointsDuVisage(acteur, position)) {
        const vers = point.clone().sub(position)
        rayon.far = vers.length() - 0.04
        rayon.set(position, vers.normalize())
        for (const t of rayon.intersectObject(this.scene, true)) {
          const qui = proprietaire(t.object, figures)
          if (qui === null && t.object instanceof THREE.Mesh) decor.add(t.object)
        }
      }
    }
    return [...decor]
  }

  private montrerCaches(): void {
    for (const o of this.caches) o.visible = true
    this.caches = []
  }

  /** A glide of the camera from where it is to this point, looking at that one. */
  private allerA(position: THREE.Vector3, cible: THREE.Vector3): void {
    this.depart = {
      position: this.camera.position.toArray() as [number, number, number],
      cible: this.cibleActuelle(),
      fov: this.camera.fov,
    }
    this.arrivee = {
      position: position.toArray() as [number, number, number],
      cible: cible.toArray() as [number, number, number],
      fov: this.camera.fov,
    }
    this.transition = 0
  }

  /** The signs above these listeners, in place of the ones shown before. */
  signes(liste: { place: string; signe: Signe }[]): void {
    for (const s of this.signesAffiches.values()) {
      this.scene.remove(s)
      s.material.dispose()
    }
    this.signesAffiches.clear()
    for (const { place, signe } of liste) {
      const cle = [...this.placeDe].find(([, p]) => p === place)?.[0]
      if (!cle || !this.acteurs.has(cle)) continue
      const s = creerSigne(signe)
      // Anchored by its bottom edge, a little above the top of the head.
      s.center.set(0.5, -0.12)
      this.scene.add(s)
      this.signesAffiches.set(cle, s)
    }
    this.placerSignes()
  }

  private placerSignes(): void {
    if (this.signesAffiches.size === 0) return
    const taille =
      (TAILLE_SIGNE * 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2)) /
      this.camera.zoom
    const echelle = new THREE.Vector3()
    for (const [cle, s] of this.signesAffiches) {
      const tete = this.acteurs.get(cle)?.membres.tete
      if (!tete) continue
      tete.getWorldPosition(s.position)
      s.position.y += 0.4 * tete.getWorldScale(echelle).y
      s.scale.set(taille, taille, 1)
    }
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
    const figure = personnage(apparence, {
      accent: this.auditeurs.has(cle) ? ACCENT_AUDITEUR : 1,
    })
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
    this.sujets = null
    this.salle = null
    this.montrerCaches()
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
    // A room being read is framed again for the band it now has.
    if (this.salle) this.cadrerSur(this.salle, this.salleYeux)
  }

  /**
   * The projection, with the vertical shift of the free band. The view's axis goes to the band's
   * middle; then the faces of the people the camera frames are kept inside the band with a margin,
   * moved up or down and, if the band is too thin for them, seen from wider. Without that, a panel
   * that took 55 to 70 % of the screen cut a face at the eyes (« Refuser sans mentir », 2026-11-24).
   */
  private projeter(): void {
    const { haut, bas } = this.marges
    const milieu = (haut + (1 - bas)) / 2
    const bande = 1 - haut - bas
    // A point on the view's axis lands at NDC y = -elements[9]: put it at the band's middle.
    let zoom = THREE.MathUtils.clamp(bande / 0.46, 0.4, 1)
    let centre = 1 - 2 * milieu
    const visages = this.pentesVisages()
    if (visages) {
      const f = 1 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2)
      const marge = 0.05
      const bas0 = -1 + 2 * bas + marge
      const haut0 = 1 - 2 * haut - marge
      if (haut0 > bas0) {
        let a = f * zoom
        const etendue = visages.max - visages.min
        if (etendue > 0 && a * etendue > haut0 - bas0)
          a = Math.max(f * 0.25, (haut0 - bas0) / etendue)
        if (a * visages.max + centre > haut0) centre = haut0 - a * visages.max
        if (a * visages.min + centre < bas0) centre = bas0 - a * visages.min
        zoom = a / f
      }
    }
    this.decalageVise = -centre
    this.zoomVise = zoom
    if (this.decalage === null) this.decalage = this.decalageVise
    if (this.zoom === null) this.zoom = this.zoomVise
    this.appliquerDecalage()
  }

  /**
   * The faces the camera frames, as slopes on the camera's vertical axis (height over depth), from
   * the top of the head to the chin: the people framed on purpose, or else the ones inside the
   * band the view was drawn for. The person's own character is left out when someone else is
   * there: a view over their shoulder shows the back of their head at the bottom on purpose.
   */
  private pentesVisages(): { min: number; max: number } | null {
    this.camera.updateMatrixWorld()
    const inverse = this.camera.matrixWorldInverse
    const f = 1 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2)
    const centreReference = 1 - (BANDE_DE_REFERENCE.haut + 1 - BANDE_DE_REFERENCE.bas)
    const candidats = this.sujets
      ? this.sujets.flatMap((c) => {
          const a = this.acteurs.get(c)
          return a ? [[c, a] as const] : []
        })
      : [...this.acteurs]
    const retenus: { cle: string; tete: THREE.Object3D }[] = []
    const p = new THREE.Vector3()
    for (const [cle, acteur] of candidats) {
      const tete = acteur.membres.tete
      tete.getWorldPosition(p).applyMatrix4(inverse)
      if (p.z > -0.3) continue
      if (!this.sujets) {
        const x = (f * p.x) / -p.z / this.camera.aspect
        const y = (f * p.y) / -p.z + centreReference
        if (Math.abs(x) > 1 || y < -1 + 2 * BANDE_DE_REFERENCE.bas - 0.1 || y > 1) continue
      }
      retenus.push({ cle, tete })
    }
    const sujets = retenus.length > 1 ? retenus.filter((r) => r.cle !== 'toi') : retenus
    if (sujets.length === 0) return null
    let min = Infinity
    let max = -Infinity
    const e = new THREE.Vector3()
    for (const { tete } of sujets) {
      const centre = tete.getWorldPosition(new THREE.Vector3())
      const echelle = tete.getWorldScale(e).y
      for (const dy of [0.42, -0.36]) {
        p.copy(centre)
          .addScaledVector(HAUT, dy * echelle)
          .applyMatrix4(inverse)
        if (p.z > -0.05) continue
        const pente = p.y / -p.z
        min = Math.min(min, pente)
        max = Math.max(max, pente)
      }
    }
    return min <= max ? { min, max } : null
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
    this.placerSignes()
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

/** An angle brought back between -π and π. */
function angle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a))
}

/**
 * Whose body an object is part of: one of these figures, null for the decor, or « invisible »
 * for something not drawn (a passer-by away, a hidden piece, a sign).
 */
function proprietaire(
  objet: THREE.Object3D,
  figures: ReadonlySet<THREE.Object3D>,
): THREE.Object3D | null | 'invisible' {
  if (objet instanceof THREE.Sprite) return 'invisible'
  let qui: THREE.Object3D | null = null
  for (let o: THREE.Object3D | null = objet; o; o = o.parent) {
    if (!o.visible) return 'invisible'
    if (!qui && figures.has(o)) qui = o
  }
  return qui
}

/** The eyes and the mouth of someone turned to this point. */
function pointsDuVisage(acteur: Acteur, depuis: THREE.Vector3): THREE.Vector3[] {
  const tete = acteur.membres.tete
  const e = tete.getWorldScale(new THREE.Vector3()).y
  const centre = tete.getWorldPosition(new THREE.Vector3())
  const vers = depuis.clone().sub(centre).setY(0).normalize()
  const yeux = centre
    .clone()
    .addScaledVector(vers, 0.26 * e)
    .addScaledVector(HAUT, -0.03 * e)
  return [yeux, yeux.clone().addScaledVector(HAUT, -0.11 * e)]
}
