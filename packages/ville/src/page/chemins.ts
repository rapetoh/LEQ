// The streets as a graph: the character walks along them from where it stands to a place's door,
// never through a building. The grid is the city's (monde/carte.js): roads run along x = ±R and
// z = ±R for each ring R, and every place's door opens onto one of them.

export interface Point {
  x: number
  z: number
}

interface Noeud extends Point {
  voisins: Map<number, number>
}

const EPS = 1e-6

export class Rues {
  private readonly noeuds: Noeud[] = []

  /**
   * `anneaux` are the road lines' distances from the centre (both axes, both signs); `limite`
   * is how far the roads run. `points` are the extra stops on the roads (the doors' road points,
   * the square's exits): each splits the road it lies on.
   */
  constructor(anneaux: readonly number[], points: readonly Point[] = []) {
    const lignes = [...anneaux.map((r) => -r), ...anneaux].sort((a, b) => a - b)
    // Every road point: the crossings, then the extra stops placed on their road.
    const surX = new Map<number, number[]>() // road x = k: the z of its stops
    const surZ = new Map<number, number[]>() // road z = k: the x of its stops
    for (const k of lignes) {
      surX.set(k, [...lignes])
      surZ.set(k, [...lignes])
    }
    for (const p of points) {
      const lx = lignes.find((k) => Math.abs(k - p.x) < 1e-3)
      const lz = lignes.find((k) => Math.abs(k - p.z) < 1e-3)
      if (lx !== undefined) surX.get(lx)!.push(p.z)
      else if (lz !== undefined) surZ.get(lz)!.push(p.x)
    }
    const index = new Map<string, number>()
    const noeud = (x: number, z: number): number => {
      const cle = `${x.toFixed(3)}:${z.toFixed(3)}`
      const deja = index.get(cle)
      if (deja !== undefined) return deja
      this.noeuds.push({ x, z, voisins: new Map() })
      index.set(cle, this.noeuds.length - 1)
      return this.noeuds.length - 1
    }
    const relier = (a: number, b: number) => {
      const na = this.noeuds[a]!
      const nb = this.noeuds[b]!
      const d = Math.hypot(na.x - nb.x, na.z - nb.z)
      if (d < EPS) return
      na.voisins.set(b, d)
      nb.voisins.set(a, d)
    }
    for (const [x, zs] of surX) {
      const tries = [...new Set(zs.map((z) => Number(z.toFixed(3))))].sort((a, b) => a - b)
      for (let i = 1; i < tries.length; i += 1) relier(noeud(x, tries[i - 1]!), noeud(x, tries[i]!))
    }
    for (const [z, xs] of surZ) {
      const tries = [...new Set(xs.map((x) => Number(x.toFixed(3))))].sort((a, b) => a - b)
      for (let i = 1; i < tries.length; i += 1) relier(noeud(tries[i - 1]!, z), noeud(tries[i]!, z))
    }
  }

  get taille(): number {
    return this.noeuds.length
  }

  /** The road stop nearest to a point. */
  plusProche(p: Point): number {
    let meilleur = 0
    let dMin = Infinity
    this.noeuds.forEach((n, i) => {
      const d = Math.hypot(n.x - p.x, n.z - p.z)
      if (d < dMin) {
        dMin = d
        meilleur = i
      }
    })
    return meilleur
  }

  /** The shortest walk between two road stops, as the points to pass through (Dijkstra). */
  chemin(de: number, vers: number): Point[] {
    const dist = new Array<number>(this.noeuds.length).fill(Infinity)
    const avant = new Array<number>(this.noeuds.length).fill(-1)
    const fait = new Array<boolean>(this.noeuds.length).fill(false)
    dist[de] = 0
    for (;;) {
      let u = -1
      for (let i = 0; i < dist.length; i += 1) {
        if (!fait[i] && dist[i]! < Infinity && (u === -1 || dist[i]! < dist[u]!)) u = i
      }
      if (u === -1 || u === vers) break
      fait[u] = true
      for (const [v, d] of this.noeuds[u]!.voisins) {
        if (dist[u]! + d < dist[v]!) {
          dist[v] = dist[u]! + d
          avant[v] = u
        }
      }
    }
    if (dist[vers] === Infinity) return []
    const suite: Point[] = []
    for (let n = vers; n !== -1; n = avant[n]!) {
      const { x, z } = this.noeuds[n]!
      suite.unshift({ x, z })
    }
    return suite
  }
}

/** Length of a polyline. */
export function longueur(points: readonly Point[]): number {
  let l = 0
  for (let i = 1; i < points.length; i += 1) {
    l += Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.z - points[i - 1]!.z)
  }
  return l
}

/** The point at distance `d` along a polyline, and the direction it faces there (radians, y). */
export function surLeChemin(points: readonly Point[], d: number): { p: Point; cap: number } {
  let reste = Math.max(0, d)
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]!
    const b = points[i]!
    const l = Math.hypot(b.x - a.x, b.z - a.z)
    const cap = Math.atan2(b.x - a.x, b.z - a.z)
    if (reste <= l || i === points.length - 1) {
      const t = l < EPS ? 1 : Math.min(1, reste / l)
      return { p: { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, cap }
    }
    reste -= l
  }
  const dernier = points[points.length - 1] ?? { x: 0, z: 0 }
  return { p: dernier, cap: 0 }
}
