import { describe, expect, it } from 'vitest'

import { longueur, Rues, surLeChemin } from './chemins'

describe('Rues', () => {
  const anneaux = [4.5, 12.7]

  it('relie chaque croisement à ses voisins le long des rues', () => {
    const rues = new Rues(anneaux)
    // 4 lines per axis: 16 crossings.
    expect(rues.taille).toBe(16)
  })

  it('passe par les rues, jamais à travers un bloc', () => {
    const rues = new Rues(anneaux)
    const de = rues.plusProche({ x: -4.5, z: -4.5 })
    const vers = rues.plusProche({ x: 4.5, z: 4.5 })
    const chemin = rues.chemin(de, vers)
    expect(chemin[0]).toEqual({ x: -4.5, z: -4.5 })
    expect(chemin.at(-1)).toEqual({ x: 4.5, z: 4.5 })
    // Along the roads: 9 + 9, never the diagonal.
    expect(longueur(chemin)).toBeCloseTo(18, 5)
    for (let i = 1; i < chemin.length; i += 1) {
      const a = chemin[i - 1]!
      const b = chemin[i]!
      expect(a.x === b.x || a.z === b.z).toBe(true)
    }
  })

  it('ajoute un arrêt au milieu d’une rue, devant une porte', () => {
    const rues = new Rues(anneaux, [{ x: 0, z: -4.5 }])
    expect(rues.taille).toBe(17)
    const porte = rues.plusProche({ x: 0, z: -4.4 })
    const chemin = rues.chemin(rues.plusProche({ x: 4.5, z: -4.5 }), porte)
    expect(chemin.at(-1)).toEqual({ x: 0, z: -4.5 })
    expect(longueur(chemin)).toBeCloseTo(4.5, 5)
  })
})

describe('surLeChemin', () => {
  it('avance le long des segments et donne le cap', () => {
    const points = [
      { x: 0, z: 0 },
      { x: 0, z: 2 },
      { x: 3, z: 2 },
    ]
    expect(surLeChemin(points, 1).p).toEqual({ x: 0, z: 1 })
    expect(surLeChemin(points, 1).cap).toBeCloseTo(0, 5)
    expect(surLeChemin(points, 3).p).toEqual({ x: 1, z: 2 })
    expect(surLeChemin(points, 3).cap).toBeCloseTo(Math.PI / 2, 5)
    expect(surLeChemin(points, 99).p).toEqual({ x: 3, z: 2 })
  })
})
