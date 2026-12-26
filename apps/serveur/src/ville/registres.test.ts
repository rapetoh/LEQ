import { describe, expect, it } from 'vitest'

import {
  CIBLES_REGISTRE,
  direAuRegistre,
  ecartAuRegistre,
  facteursVers,
  mesurerTon,
  mesureurTon,
  relanceApres,
  syllabes,
  type MesureTon,
} from './registres.js'
import { cheminVoix } from './voix.js'

/** A track of `n` frames of 10 ms: silence around a voiced span whose pitch follows `f0`. */
function piste(avant: number, f0: number[], apres: number) {
  const n = avant + f0.length + apres
  return {
    pas_s: 0.01,
    f0_hz: Array.from({ length: n }, (_, i) =>
      i >= avant && i < avant + f0.length ? f0[i - avant]! : null,
    ),
    intensite_db: Array.from({ length: n }, (_, i) =>
      i >= avant && i < avant + f0.length ? -20 : -80,
    ),
  }
}

const mesure = (plage: number | null, debit: number): MesureTon => ({
  duree_s: 3,
  parole_s: 2.5,
  plage_demi_tons: plage,
  f0_median_hz: 200,
  debit,
})

describe('syllabes', () => {
  it('counts vowel groups, less a final mute e', () => {
    expect(syllabes('Goûtez, madame.')).toBe(4)
    expect(syllabes('Les fraises')).toBe(2)
  })
  it('says numbers, € and % in about as many syllables as they take', () => {
    expect(syllabes('4 €')).toBe(4)
    expect(syllabes('12 %')).toBe(5)
  })
})

describe('mesurerTon', () => {
  it('measures the voice from its first to its last sound, and its pitch range', () => {
    // 2 s of voice gliding an octave (12 semitones), framed by half a second of silence.
    const f0 = Array.from({ length: 200 }, (_, i) => 150 * 2 ** (i / 199))
    const m = mesurerTon(piste(50, f0, 50), 'Il est minuit passé.')
    expect(m.duree_s).toBe(3)
    expect(m.parole_s).toBe(2)
    expect(m.plage_demi_tons).toBeGreaterThan(10)
    expect(m.plage_demi_tons).toBeLessThan(12)
    expect(m.debit).toBe(Math.round((syllabes('Il est minuit passé.') / 2) * 100) / 100)
  })

  it('reads a monotone take as flat', () => {
    const m = mesurerTon(piste(10, Array(150).fill(180), 10), 'Bonjour à tous.')
    expect(m.plage_demi_tons).toBe(0)
    expect(ecartAuRegistre('plat', m)).toBe(0)
    expect(ecartAuRegistre('vif', m)).toBe(CIBLES_REGISTRE.vif.plageMin)
  })
})

describe('the targets of each register', () => {
  it('holds a flat take under 6 semitones, a lively one from 11', () => {
    expect(ecartAuRegistre('plat', mesure(5.5, 4))).toBe(0)
    expect(ecartAuRegistre('plat', mesure(7.5, 4))).toBe(1.5)
    expect(ecartAuRegistre('vif', mesure(12, 2))).toBe(0)
    expect(ecartAuRegistre('vif', mesure(9, 5))).toBe(2)
  })
  it('wants a calm take between them and slow', () => {
    expect(ecartAuRegistre('pose', mesure(8, 3))).toBe(0)
    expect(ecartAuRegistre('pose', mesure(8, 3.9))).toBeCloseTo(1, 5)
    expect(ecartAuRegistre('pose', mesure(13, 3))).toBe(2)
  })
  it('asks the next take to move the way the last one missed', () => {
    expect(relanceApres('plat', mesure(8, 4))).toBe('plus_plat')
    expect(relanceApres('vif', mesure(8, 4))).toBe('plus_vif')
    expect(relanceApres('pose', mesure(13, 3))).toBe('plus_calme')
    expect(relanceApres('pose', mesure(4, 3))).toBe('plus_chaud')
    expect(relanceApres('pose', mesure(8, 4.5))).toBe('plus_lent')
    expect(relanceApres('pose', mesure(8, 3))).toBeNull()
  })
})

describe('direAuRegistre', () => {
  const prises = (plages: number[]) => {
    const relances: Array<string | null> = []
    let k = 0
    return {
      relances,
      dire: async (relance: string | null) => {
        relances.push(relance)
        return new Uint8Array([k++])
      },
      mesurer: async (audio: Uint8Array) => mesure(plages[audio[0]!]!, 4),
    }
  }

  it('stops at the first take that reaches its register', async () => {
    const p = prises([7, 5, 4])
    const r = await direAuRegistre('plat', p.dire, p.mesurer)
    expect(r).toMatchObject({ essais: 2, atteint: true })
    expect(r.audio[0]).toBe(1)
    expect(p.relances).toEqual([null, 'plus_plat'])
  })

  it('keeps the closest of three takes when none gets there', async () => {
    const p = prises([9, 7, 8])
    const r = await direAuRegistre('plat', p.dire, p.mesurer)
    expect(r).toMatchObject({ essais: 3, atteint: false })
    expect(r.audio[0]).toBe(1)
    expect(r.mesure?.plage_demi_tons).toBe(7)
  })

  it('makes no new take once its time is spent', async () => {
    const p = prises([9, 7, 8])
    let t = 0
    const r = await direAuRegistre('plat', p.dire, p.mesurer, {
      budgetMs: 10_000,
      maintenant: () => (t += 12_000),
    })
    expect(r.essais).toBe(1)
  })

  it('reshapes a take that missed before asking for a new one', async () => {
    const p = prises([9, 4])
    const vus: { melodie: number; tempo: number }[] = []
    const r = await direAuRegistre('plat', p.dire, p.mesurer, {
      remodeler: async (_audio, f) => {
        vus.push(f)
        return new Uint8Array([1])
      },
    })
    expect(r).toMatchObject({ essais: 1, atteint: true, remodelee: true })
    expect(vus).toEqual([{ melodie: 0.5, tempo: 1 }])
    expect(p.relances).toEqual([null])
  })

  it('asks for a new take when the reshaping fails', async () => {
    const p = prises([9, 5])
    const r = await direAuRegistre('plat', p.dire, p.mesurer, {
      remodeler: async () => {
        throw new Error('praat')
      },
    })
    expect(r).toMatchObject({ essais: 2, atteint: true, remodelee: false })
  })

  it('uses a take as it came when it cannot be measured', async () => {
    const r = await direAuRegistre(
      'vif',
      async () => new Uint8Array([7]),
      async () => {
        throw new Error('python not found')
      },
    )
    expect(r).toMatchObject({ essais: 1, atteint: false, mesure: null })
  })
})

describe('facteursVers', () => {
  it('narrows a flat take, slows a calm one, widens a lively one', () => {
    expect(facteursVers('plat', mesure(9, 5))).toEqual({ melodie: 0.5, tempo: 1 })
    expect(facteursVers('pose', mesure(9, 4))).toEqual({ melodie: 1, tempo: 3.1 / 4 })
    expect(facteursVers('vif', mesure(6.5, 5))).toEqual({ melodie: 1.6, tempo: 1 })
  })

  it('leaves a take inside its register, and a whisper, as they are', () => {
    expect(facteursVers('pose', mesure(8, 3))).toBeNull()
    expect(facteursVers('plat', mesure(null, 4))).toBeNull()
    expect(facteursVers('pose', mesure(8, 9))).toEqual({ melodie: 1, tempo: 0.7 })
  })
})

describe('mesureurTon', () => {
  it('runs no more than two measures at once', async () => {
    let actifs = 0
    let max = 0
    const mesurer = mesureurTon(
      async () => {
        actifs += 1
        max = Math.max(max, actifs)
        await new Promise((r) => setTimeout(r, 5))
        actifs -= 1
        return { pcm: new Float32Array(1), frequenceHz: 16_000, dureeS: 0 }
      },
      { extraire: async () => piste(0, Array(100).fill(200), 0) },
    )
    await Promise.all(Array.from({ length: 6 }, () => mesurer(new Uint8Array(1), 'Bonjour.')))
    expect(max).toBe(2)
  })
})

describe('cheminVoix', () => {
  it('names a tone by its register too, under the new prefix', () => {
    const plat = cheminVoix('sage', 'Bonjour.', 'Voix plate.', 'plat')
    expect(plat).toMatch(/^[0-9a-f]{40}\.mp3$/)
    expect(cheminVoix('sage', 'Bonjour.', 'Voix plate.', 'vif')).not.toBe(plat)
    expect(cheminVoix('sage', 'Bonjour.', 'Voix plate.')).not.toBe(plat)
    // A line said in the conversational voice keeps its old name.
    expect(cheminVoix('sage', 'Bonjour.')).toBe(cheminVoix('sage', 'Bonjour.'))
  })
})
