import { describe, expect, it } from 'vitest'

import {
  acces,
  ANNEAUX,
  anneauExterieur,
  BORD_VILLE,
  centre,
  LIEUX,
  lotsDuQuartier,
  MAX_VOISINS,
  SORTIES_PLACE,
} from '../monde/carte.js'
import { couleursDeVoisin, PALETTE_VOISINS } from '../monde/voisins.js'
import { lireEvenement, scriptCommande, type Apparence, type Voisin } from '../protocole'
import { Rues, type Point } from './chemins'
import { estVoisin, lireVoisins, placerVoisins, type Lot } from './quartier'

const APPARENCE: Apparence = {
  peau: '#c98b62',
  cheveux: { style: 'court', couleur: '#231c1a' },
  tenue: 'pull',
}

function voisin(i: number, rang = i): Voisin {
  return { cle: `voisin:${i}`, libelle: `Joueur ${i}`, apparence: APPARENCE, rang }
}

const chezToi = acces(LIEUX.chez_toi.bloc, LIEUX.chez_toi.face).porte as Point
const loin = (p: Point) => Math.hypot(p.x - chezToi.x, p.z - chezToi.z)
const lots = lotsDuQuartier() as Lot[]
/** The 32 blocks of the outer ring. */
const anneau: [number, number][] = []
for (let bx = -4; bx <= 4; bx++)
  for (let bz = -4; bz <= 4; bz++) if (anneauExterieur([bx, bz])) anneau.push([bx, bz])

describe('les lots du quartier', () => {
  it('donne 24 lots, deux par bloc, sur l’anneau extérieur', () => {
    expect(anneau).toHaveLength(32)
    expect(lots).toHaveLength(MAX_VOISINS)
    for (let i = 0; i < lots.length; i += 2) {
      expect(lots[i]!.bloc).toEqual(lots[i + 1]!.bloc)
      expect(new Set([lots[i]!.cote, lots[i + 1]!.cote])).toEqual(new Set([-1, 1]))
      expect(anneauExterieur(lots[i]!.bloc)).toBe(true)
    }
    expect(new Set(lots.map((l) => l.bloc.join(','))).size).toBe(12)
  })

  it('commence par ce que « Toute la ville » montre, le plus près de chez toi d’abord', () => {
    // A block's middle on the screen: across (left to right) and along (top to bottom).
    const ecran = ([bx, bz]: [number, number]) => {
      const x = centre(bx)
      const z = centre(bz)
      return { travers: Math.abs(x - z) * Math.SQRT1_2, long: Math.abs(x + z) * Math.SQRT1_2 }
    }
    const dehors = (b: [number, number]) => {
      const { travers, long } = ecran(b)
      return Math.round((10 * Math.max(0, travers - 18) + Math.max(0, long - 36)) * 10) / 10
    }
    const blocsPris = lots.filter((_, i) => i % 2 === 0).map((l) => l.bloc as [number, number])
    expect(blocsPris[0]).toEqual([4, 1])
    // The first eight blocks show on every phone; none of the 24 lots runs off a side.
    for (const b of blocsPris.slice(0, 8)) expect(dehors(b)).toBe(0)
    for (const b of blocsPris) expect(ecran(b).travers).toBeLessThanOrEqual(18)
    // Out of view only as far as needed, and at the same distance from it, nearest home first.
    for (let i = 1; i < blocsPris.length; i++) {
      const avant = blocsPris[i - 1]!
      const ici = blocsPris[i]!
      expect(dehors(ici)).toBeGreaterThanOrEqual(dehors(avant))
      if (dehors(ici) === dehors(avant))
        expect(loin({ x: centre(ici[0]), z: centre(ici[1]) })).toBeGreaterThanOrEqual(
          loin({ x: centre(avant[0]), z: centre(avant[1]) }),
        )
    }
    // Every block left out stands at least as far outside the view as the last one taken.
    const pris = new Set(blocsPris.map((b) => b.join(',')))
    for (const b of anneau.filter((b) => !pris.has(b.join(','))))
      expect(dehors(b)).toBeGreaterThanOrEqual(dehors(blocsPris.at(-1)!))
  })

  it('dans un bloc, le lot le plus proche de chez toi passe en premier', () => {
    for (let i = 0; i < lots.length; i += 2)
      expect(loin(lots[i]!.seuil)).toBeLessThanOrEqual(loin(lots[i + 1]!.seuil))
  })

  it('saute les blocs pris par un lieu ajouté', () => {
    const ajoutes = [{ bloc: [4, 1] }, { bloc: [4, 2] }]
    const restants = lotsDuQuartier(ajoutes as never) as Lot[]
    expect(restants).toHaveLength(MAX_VOISINS)
    expect(restants.some((l) => ['4,1', '4,2'].includes(l.bloc.join(',')))).toBe(false)
    // The order of the others is unchanged: the first is the third block of the full list.
    expect(restants[0]!.bloc).toEqual(lots[4]!.bloc)
  })

  it('n’offre que les lots qui restent quand les lieux prennent l’anneau', () => {
    const ajoutes = anneau.slice(2).map((bloc) => ({ bloc }))
    const restants = lotsDuQuartier(ajoutes as never) as Lot[]
    expect(restants).toHaveLength(4)
    expect(new Set(restants.map((l) => l.bloc.join(',')))).toEqual(
      new Set([anneau[0]!.join(','), anneau[1]!.join(',')]),
    )
    expect(lotsDuQuartier(anneau.map((bloc) => ({ bloc })) as never)).toEqual([])
  })

  it('ouvre chaque maison sur une rue de la ville, sa porte dans son lot', () => {
    const rues = [...ANNEAUX, ...ANNEAUX.map((k) => -k)]
    for (const l of lots) {
      expect(rues.some((k) => Math.abs(k - l.rue.z) < 1e-9)).toBe(true)
      expect(Math.abs(l.rue.x)).toBeLessThan(BORD_VILLE)
      expect(Math.abs(l.seuil.x - l.x)).toBeLessThan(l.l / 2)
      expect(Math.abs(l.porte.x - l.x)).toBeLessThan(l.l / 2)
      expect(Math.abs(l.seuil.z - l.centre.z)).toBeLessThan(l.p / 2)
      expect(Math.abs(l.porte.z - l.centre.z)).toBeLessThan(l.p / 2)
    }
  })

  it('mène à chaque maison par les rues, jamais à travers un bloc', () => {
    const lieux = Object.values(LIEUX).map((l) => acces(l.bloc, l.face).rue as Point)
    const rues = new Rues(ANNEAUX, [
      ...lieux,
      ...(SORTIES_PLACE as Point[]),
      ...lots.map((l) => l.rue),
    ])
    const depart = acces(LIEUX.chez_toi.bloc, LIEUX.chez_toi.face).rue as Point
    for (const lot of lots) {
      const chemin = rues.chemin(rues.plusProche(depart), rues.plusProche(lot.rue))
      expect(chemin[0]).toEqual(depart)
      const fin = chemin.at(-1)!
      expect(fin.x).toBeCloseTo(lot.rue.x, 3)
      expect(fin.z).toBeCloseTo(lot.rue.z, 3)
      for (let i = 1; i < chemin.length; i++) {
        const a = chemin[i - 1]!
        const b = chemin[i]!
        expect(Math.abs(a.x - b.x) < 1e-6 || Math.abs(a.z - b.z) < 1e-6).toBe(true)
      }
    }
  })
})

describe('placer les voisins', () => {
  it('donne le lot le plus proche au rang 0, puis dans l’ordre des rangs', () => {
    const places = placerVoisins([voisin(1, 2), voisin(2, 0), voisin(3, 1)], lots)
    expect(places.map((p) => p.voisin.rang)).toEqual([0, 1, 2])
    expect(places.map((p) => p.lot)).toEqual(lots.slice(0, 3))
  })

  it('garde l’ordre de l’hôte à rang égal', () => {
    const places = placerVoisins([voisin(1, 0), voisin(2, 0), voisin(3, 0)], lots)
    expect(places.map((p) => p.voisin.cle)).toEqual(['voisin:1', 'voisin:2', 'voisin:3'])
  })

  it('ne dessine jamais plus de 24 maisons, les premiers rangs d’abord', () => {
    const trente = Array.from({ length: 30 }, (_, i) => voisin(i, 29 - i))
    const places = placerVoisins(trente, lots)
    expect(places).toHaveLength(MAX_VOISINS)
    expect(places.map((p) => p.voisin.rang)).toEqual(Array.from({ length: 24 }, (_, i) => i))
  })

  it('s’arrête au dernier lot libre', () => {
    expect(
      placerVoisins(
        Array.from({ length: 10 }, (_, i) => voisin(i)),
        lots.slice(0, 4),
      ),
    ).toHaveLength(4)
    expect(placerVoisins([], lots)).toEqual([])
  })
})

describe('les clés des maisons', () => {
  it('reconnaît une clé de voisin', () => {
    expect(estVoisin('voisin:3f1c')).toBe(true)
    expect(estVoisin('voisin:')).toBe(false)
    expect(estVoisin('cafe')).toBe(false)
    expect(estVoisin(null)).toBe(false)
  })

  it('donne à une maison les mêmes couleurs partout, prises dans celles de la ville', () => {
    const cle = 'voisin:6b0e2d9a-31f4-4c1a-9a57-0d2f3b8c4e11'
    const a = couleursDeVoisin(cle)
    expect(couleursDeVoisin(cle)).toEqual(a)
    expect(PALETTE_VOISINS.MURS).toContain(a.mur)
    expect(PALETTE_VOISINS.TOITS).toContain(a.toit)
    expect(PALETTE_VOISINS.PORTES).toContain(a.porte)
    expect(PALETTE_VOISINS.VOLETS).toContain(a.volets)
    expect(PALETTE_VOISINS.FLEURS).toContain(a.fleurs)
    expect(PALETTE_VOISINS.JARDINS).toContain(a.jardin)
  })

  it('varie d’une maison à l’autre', () => {
    const murs = new Set(Array.from({ length: 24 }, (_, i) => couleursDeVoisin(`voisin:${i}`).mur))
    expect(murs.size).toBeGreaterThanOrEqual(5)
  })
})

describe('lire la liste de l’hôte', () => {
  it('garde ce qui se dessine, laisse le reste', () => {
    const lus = lireVoisins([
      voisin(1),
      { ...voisin(2), cle: 'cafe' },
      { ...voisin(3), cle: 'voisin:' },
      { ...voisin(4), libelle: '   ' },
      { ...voisin(5), libelle: 12 },
      { ...voisin(6), apparence: null },
      { ...voisin(1), libelle: 'Deux fois' },
      null,
      'voisin:7',
      { ...voisin(8), libelle: '  Awa  ', rang: undefined },
    ])
    expect(lus.map((v) => v.cle)).toEqual(['voisin:1', 'voisin:8'])
    expect(lus[0]!.libelle).toBe('Joueur 1')
    expect(lus[1]!.libelle).toBe('Awa')
    expect(lus[1]!.rang).toBe(Number.MAX_SAFE_INTEGER)
  })

  it('lit une liste absente comme un quartier vide', () => {
    expect(lireVoisins(undefined)).toEqual([])
    expect(lireVoisins({ voisins: [] })).toEqual([])
  })
})

describe('le protocole des maisons', () => {
  it('lit le toucher et l’arrivée d’une maison comme ceux d’un lieu', () => {
    expect(lireEvenement('{"type":"lieu","cle":"voisin:abc"}')).toEqual({
      type: 'lieu',
      cle: 'voisin:abc',
    })
    expect(lireEvenement({ type: 'arrive', cle: 'voisin:abc' })).toEqual({
      type: 'arrive',
      cle: 'voisin:abc',
    })
    expect(lireEvenement({ type: 'voisins', voisins: [] })).toBeNull()
    expect(lireEvenement('voisin:abc')).toBeNull()
  })

  it('envoie la liste des voisins dans un script de web view', () => {
    const script = scriptCommande({ type: 'voisins', voisins: [voisin(1)] })
    expect(script.startsWith('window.__ville && window.__ville(')).toBe(true)
    const json = script.slice('window.__ville && window.__ville('.length, -'); true;'.length)
    expect(JSON.parse(json)).toEqual({ type: 'voisins', voisins: [voisin(1)] })
  })
})
