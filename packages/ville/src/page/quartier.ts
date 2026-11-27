// « Le quartier » on the map (docs/VILLE.md): the other players' houses on the outer ring. The host
// says who lives there; the page puts each one on a lot, nearest home first, builds the house in
// their colours with their character at the door, and makes it a place like the others under its
// key: a box to tap, a marker, a door to walk to. When the list changes, only the blocks whose
// people changed are built again, one block per image, so the map never stops to do it.
import * as THREE from 'three'

import { ECHELLE_PERSO, MAX_VOISINS } from '../monde/carte.js'
import { fusionner } from '../monde/fusion.js'
import { personnage } from '../monde/perso.js'
import {
  couleursDeVoisin,
  jardinSansMaison,
  maisonDeVoisin,
  pelouseDeBloc,
  plaques,
} from '../monde/voisins.js'
import type { Apparence, Voisin } from '../protocole'
import type { Point } from './chemins'
import { alleger, COUCHE_DETAILS, figer, ombreRonde } from './figures'

/** What every neighbour's key starts with, followed by the player's id. */
export const PREFIXE_VOISIN = 'voisin:'

/** A lot of the outer ring (`lotsDuQuartier` in the world). */
export interface Lot {
  bloc: [number, number]
  cote: -1 | 1
  centre: Point
  /** The lot's width and depth. */
  l: number
  p: number
  /** The house's middle, and its front's z. */
  x: number
  z: number
  facade: number
  /** Where the player stands, at the door. */
  seuil: Point
  /** The path from the street to the door, the gate first. */
  allee: Point[]
  /** Where a visitor stops, and the way they face there. */
  porte: Point
  cap: number
  rue: Point
}

/** A neighbour's house as the map uses it: a place with a path through its garden. */
export interface Maison {
  cle: string
  libelle: string
  x: number
  z: number
  y: number
  porte: Point
  rue: Point
  allee: Point[]
  cap: number
  boite: THREE.Box3
  /** Where its marker floats: over the head of the player at the door. */
  ancre: THREE.Vector3
  /** Its side in the block. */
  cote: -1 | 1
}

export function estVoisin(cle: string | null | undefined): boolean {
  return (
    typeof cle === 'string' && cle.startsWith(PREFIXE_VOISIN) && cle.length > PREFIXE_VOISIN.length
  )
}

/**
 * The host's list as the page can draw it: an entry with a neighbour's key, a name to write and
 * a look; a key seen twice is drawn once. A host newer or older than the page never breaks the
 * map: what cannot be read is left out.
 */
export function lireVoisins(brut: unknown): Voisin[] {
  if (!Array.isArray(brut)) return []
  const vus = new Set<string>()
  const voisins: Voisin[] = []
  for (const v of brut as unknown[]) {
    if (typeof v !== 'object' || v === null) continue
    const { cle, libelle, apparence, rang } = v as Record<string, unknown>
    if (!estVoisin(cle as string) || vus.has(cle as string)) continue
    if (typeof libelle !== 'string' || libelle.trim() === '') continue
    if (typeof apparence !== 'object' || apparence === null) continue
    vus.add(cle as string)
    voisins.push({
      cle: cle as string,
      libelle: libelle.trim(),
      apparence: apparence as Apparence,
      rang: typeof rang === 'number' && Number.isFinite(rang) ? rang : Number.MAX_SAFE_INTEGER,
    })
  }
  return voisins
}

/**
 * Each neighbour on a lot: in the order of their `rang` (the host's order for equal ranks), the
 * first on the nearest lot. Past the last lot, or past `MAX_VOISINS`, nobody is drawn.
 */
export function placerVoisins<L>(voisins: Voisin[], lots: L[]): { voisin: Voisin; lot: L }[] {
  const tries = voisins.map((voisin, i) => ({ voisin, i }))
  tries.sort((p, q) => p.voisin.rang - q.voisin.rang || p.i - q.i)
  const n = Math.min(tries.length, lots.length, MAX_VOISINS)
  return tries.slice(0, n).map(({ voisin }, i) => ({ voisin, lot: lots[i]! }))
}

/** How high a house's tap box reaches, and where a name floats: just over the player's head. */
const HAUTEUR_MAISON = 3.6
const HAUTEUR_TETE = 2.45

type Occupant = { voisin: Voisin; lot: Lot }

/** A block of players' houses: who lives there, and its meshes once built. */
interface Bloc {
  occupants: Occupant[]
  signature: string
  groupe: THREE.Group | null
  /** What the block showed before its people changed, kept until the new one is built. */
  ancien: THREE.Group | null
}

export class Quartier {
  private signature = '[]'
  private readonly maisons = new Map<string, Maison>()
  private readonly blocs = new Map<string, Bloc>()
  /** The blocks still to build, by `"bx,bz"`, nearest home first. */
  private file: string[] = []

  constructor(
    private readonly scene: THREE.Scene,
    /** The calm blocks the lots stand on, by `"bx,bz"`: hidden under a block of players. */
    private readonly calmes: Map<string, THREE.Object3D>,
    private readonly lots: Lot[],
  ) {}

  maison(cle: string | null | undefined): Maison | undefined {
    return cle ? this.maisons.get(cle) : undefined
  }

  get toutes(): Maison[] {
    return [...this.maisons.values()]
  }

  /**
   * These neighbours in place of the ones shown. Their houses are places at once (taps, markers,
   * walks); their blocks are built by `avancer`, or here and now with `toutDeSuite` (the city's
   * first build, behind the host's veil). False when nothing changed.
   */
  poser(voisins: Voisin[], { toutDeSuite = false } = {}): boolean {
    const places = placerVoisins(voisins, this.lots)
    const signature = JSON.stringify(
      places.map(({ voisin, lot }) => [
        voisin.cle,
        voisin.libelle,
        voisin.apparence,
        lot.bloc,
        lot.cote,
      ]),
    )
    if (signature === this.signature) return false
    this.signature = signature

    this.maisons.clear()
    const parBloc = new Map<string, Occupant[]>()
    for (const o of places) {
      const k = o.lot.bloc.join(',')
      parBloc.set(k, [...(parBloc.get(k) ?? []), o])
      this.maisons.set(o.voisin.cle, maisonDe(o))
    }
    // A block nobody lives in any more is calm again at once; a block whose people changed keeps
    // its houses until the new ones are built.
    for (const [k, bloc] of this.blocs) {
      const occupants = parBloc.get(k)
      if (!occupants) {
        this.jeter(bloc.groupe)
        this.jeter(bloc.ancien)
        this.blocs.delete(k)
        const calme = this.calmes.get(k)
        if (calme) calme.visible = true
      } else if (signatureDe(occupants) !== bloc.signature) {
        if (bloc.groupe) {
          this.jeter(bloc.ancien)
          bloc.ancien = bloc.groupe
        }
        Object.assign(bloc, { occupants, signature: signatureDe(occupants), groupe: null })
      }
    }
    for (const [k, occupants] of parBloc) {
      if (!this.blocs.has(k))
        this.blocs.set(k, {
          occupants,
          signature: signatureDe(occupants),
          groupe: null,
          ancien: null,
        })
    }
    this.file = [...parBloc.keys()].filter((k) => !this.blocs.get(k)!.groupe)
    if (toutDeSuite) while (this.file.length) this.construire(this.file.shift()!)
    return true
  }

  /** Builds the next waiting block, one per image. True when the last one just landed. */
  avancer(): boolean {
    const k = this.file.shift()
    if (!k) return false
    this.construire(k)
    return this.file.length === 0
  }

  private construire(k: string): void {
    const bloc = this.blocs.get(k)
    if (!bloc) return
    const { occupants } = bloc
    const { centre, l, p } = occupants[0]!.lot
    const groupe = new THREE.Group()
    const pelouse = pelouseDeBloc(2 * l, p)
    pelouse.position.set(centre.x, 0.2, centre.z)
    groupe.add(pelouse)
    // The block's two name plates share one small texture, freed with the block.
    const noms = plaques(occupants.map((o) => o.voisin.libelle))
    groupe.userData.noms = noms
    for (const cote of [-1, 1] as const) {
      const i = occupants.findIndex((o) => o.lot.cote === cote)
      const x = centre.x + (cote * l) / 2
      if (i < 0) {
        const jardin = jardinSansMaison({ l, p })
        jardin.position.set(x, 0, centre.z)
        groupe.add(jardin)
        continue
      }
      const { voisin, lot } = occupants[i]!
      // The plate is read close up only: off with the faces when the whole town shows.
      const plaque = noms.plaque(i, 1.3, 0.26) as THREE.Mesh
      plaque.layers.set(COUCHE_DETAILS)
      const maison = maisonDeVoisin({
        couleurs: couleursDeVoisin(voisin.cle),
        cote,
        l,
        p,
        facade: lot.facade - centre.z,
        plaque,
      }) as THREE.Group
      maison.position.set(lot.x, 0, centre.z)
      groupe.add(maison)
      groupe.add(habitant(voisin.apparence, lot))
    }
    // Nobody here moves: the houses, the gardens and the people at their doors draw together.
    fusionner(groupe, [], { couleurs: true, zones: false })
    this.scene.add(groupe)
    this.jeter(bloc.ancien)
    bloc.ancien = null
    bloc.groupe = groupe
    const calme = this.calmes.get(k)
    if (calme) calme.visible = false
  }

  private jeter(groupe: THREE.Group | null): void {
    if (!groupe) return
    this.scene.remove(groupe)
    groupe.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.geometry) m.geometry.dispose()
    })
    const noms = groupe.userData.noms as { texture: THREE.Texture; materiau: THREE.Material }
    noms?.texture.dispose()
    noms?.materiau.dispose()
  }
}

function signatureDe(occupants: Occupant[]): string {
  return JSON.stringify(
    occupants.map(({ voisin, lot }) => [voisin.cle, voisin.libelle, voisin.apparence, lot.cote]),
  )
}

function maisonDe({ voisin, lot }: Occupant): Maison {
  return {
    cle: voisin.cle,
    libelle: voisin.libelle,
    x: lot.x,
    z: lot.z,
    y: HAUTEUR_MAISON,
    porte: lot.porte,
    rue: lot.rue,
    allee: lot.allee,
    cap: lot.cap,
    boite: new THREE.Box3(
      new THREE.Vector3(lot.x - lot.l / 2, 0, lot.centre.z - lot.p / 2),
      new THREE.Vector3(lot.x + lot.l / 2, HAUTEUR_MAISON, lot.centre.z + lot.p / 2),
    ),
    ancre: new THREE.Vector3(lot.seuil.x, HAUTEUR_TETE, lot.seuil.z),
    cote: lot.cote,
  }
}

/** The player at their door, facing the street, turned a little towards whoever comes. */
function habitant(apparence: Apparence, lot: Lot): THREE.Object3D {
  const figure = personnage(apparence)
  figer(figure)
  alleger(figure)
  figure.scale.setScalar(ECHELLE_PERSO)
  ombreRonde(figure)
  figure.position.set(lot.seuil.x, 0.25, lot.seuil.z)
  figure.rotation.y = -0.3
  return figure
}
