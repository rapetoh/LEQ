import { Ecoute, type EvenementEcoute } from '@/services/ecoute'

// The live listening of the voice games, on signals whose truth is known: a voiced sound with
// syllables (a 4 Hz swell on a harmonic tone), silences of chosen lengths, a room's hiss.

const HZ = 16000

/** A pseudo-random hiss, the same on every run. */
function souffle(n: number, niveau: number, graine = 7): Float32Array {
  const x = new Float32Array(n)
  let s = graine
  for (let i = 0; i < n; i += 1) {
    s = (s * 1103515245 + 12345) % 2147483648
    x[i] = ((s / 2147483648) * 2 - 1) * niveau
  }
  return x
}

/**
 * A voice for `dureeS` seconds: a harmonic tone whose pitch glides by `glisseDemiTons` over the
 * stretch, swelling `syllabesParS` times a second.
 */
function voix(dureeS: number, hz = 120, syllabesParS = 4, glisseDemiTons = 0): Float32Array {
  const n = Math.round(dureeS * HZ)
  const x = new Float32Array(n)
  let phase = 0
  for (let i = 0; i < n; i += 1) {
    const t = i / HZ
    const f = hz * 2 ** ((glisseDemiTons * Math.sin((2 * Math.PI * t) / dureeS)) / 12)
    phase += (2 * Math.PI * f) / HZ
    const enveloppe = 0.25 + 0.75 * Math.sin(Math.PI * syllabesParS * t) ** 2
    let s = 0
    for (let h = 1; h <= 5; h += 1) s += Math.sin(h * phase) / h
    x[i] = 0.2 * enveloppe * s
  }
  return x
}

function silence(dureeS: number): Float32Array {
  return souffle(Math.round(dureeS * HZ), 0.0005)
}

function enchainer(...morceaux: Float32Array[]): Float32Array {
  const total = morceaux.reduce((n, m) => n + m.length, 0)
  const x = new Float32Array(total)
  let k = 0
  for (const m of morceaux) {
    x.set(m, k)
    k += m.length
  }
  return x
}

/** Feeds the signal in 100 ms pieces, as the microphone does, and keeps every event. */
function ecouter(x: Float32Array, ecoute = new Ecoute(HZ)) {
  const evenements: EvenementEcoute[] = []
  ecoute.surEvenement((e) => evenements.push(e))
  for (let i = 0; i < x.length; i += 1600) ecoute.pousser(x.subarray(i, i + 1600))
  return { ecoute, evenements }
}

const de = <T extends EvenementEcoute['type']>(evenements: EvenementEcoute[], type: T) =>
  evenements.filter((e): e is Extract<EvenementEcoute, { type: T }> => e.type === type)

describe('Ecoute', () => {
  it('hears speech start and stop where they do, and measures the silence between', () => {
    const { evenements } = ecouter(
      enchainer(
        silence(0.5),
        voix(2),
        silence(1.2),
        voix(1.5),
        silence(2.5),
        voix(1),
        silence(0.5),
      ),
    )
    const paroles = de(evenements, 'parole')
    const silences = de(evenements, 'silence')
    expect(paroles.map((e) => e.t)).toEqual([
      expect.closeTo(0.5, 1),
      expect.closeTo(3.7, 1),
      expect.closeTo(7.7, 1),
    ])
    // The first one: the time before the first word.
    expect(paroles.map((e) => e.apresSilenceS)).toEqual([
      expect.closeTo(0.5, 1),
      expect.closeTo(1.2, 1),
      expect.closeTo(2.5, 1),
    ])
    expect(silences.map((e) => e.t)).toEqual([
      expect.closeTo(2.5, 1),
      expect.closeTo(5.2, 1),
      expect.closeTo(8.7, 1),
    ])
  })

  it('does not cut a sentence on a breath shorter than a quarter of a second', () => {
    const { evenements } = ecouter(enchainer(silence(0.3), voix(1), silence(0.15), voix(1)))
    expect(de(evenements, 'parole')).toHaveLength(1)
    expect(de(evenements, 'silence')).toHaveLength(0)
  })

  it('counts the silence going on, and the speech time without the pauses', () => {
    const { ecoute } = ecouter(enchainer(silence(0.3), voix(2), silence(1.5)))
    const etat = ecoute.etat()
    expect(etat.parle).toBe(false)
    expect(etat.silenceS).toBeCloseTo(1.5, 0)
    expect(etat.paroleS).toBeCloseTo(2, 0)
  })

  it('takes a louder room as the floor, so its hiss is never speech', () => {
    const { evenements, ecoute } = ecouter(enchainer(souffle(HZ * 3, 0.02), voix(1.5)))
    expect(de(evenements, 'parole')).toHaveLength(1)
    expect(de(evenements, 'parole')[0]?.t).toBeCloseTo(3, 0)
    expect(ecoute.etat().parle).toBe(true)
  })

  it('reads the pitch of the voice', () => {
    const { ecoute } = ecouter(enchainer(silence(0.3), voix(1, 150)))
    expect(ecoute.etat().hauteurHz).toBeGreaterThan(140)
    expect(ecoute.etat().hauteurHz).toBeLessThan(160)
  })

  it('tells a flat voice from one that moves', () => {
    const plate = ecouter(enchainer(silence(0.3), voix(4, 120, 4, 0))).ecoute.etat()
    const vivante = ecouter(enchainer(silence(0.3), voix(4, 120, 4, 5))).ecoute.etat()
    expect(plate.melodieDemiTons).toBeLessThan(1)
    expect(vivante.melodieDemiTons).toBeGreaterThan(5)
  })

  it('beats on the syllables', () => {
    const lent = de(ecouter(enchainer(silence(0.3), voix(4, 120, 3))).evenements, 'syllabe')
    const rapide = de(ecouter(enchainer(silence(0.3), voix(4, 120, 6))).evenements, 'syllabe')
    expect(lent.length).toBeGreaterThanOrEqual(10)
    expect(lent.length).toBeLessThanOrEqual(13)
    expect(rapide.length).toBeGreaterThan(lent.length * 1.6)
  })

  it('gives the loudness of the voice, louder when the voice is', () => {
    const doux = ecouter(
      enchainer(
        silence(0.3),
        voix(2).map((v) => v * 0.1),
      ),
    ).ecoute.etat()
    const fort = ecouter(enchainer(silence(0.3), voix(2))).ecoute.etat()
    expect(fort.volumeParoleDb).not.toBeNull()
    expect((fort.volumeParoleDb ?? 0) - (doux.volumeParoleDb ?? 0)).toBeCloseTo(20, -1)
  })
})

describe('Ecoute, deaf for a moment', () => {
  it('lets the time run without changing what it heard', () => {
    const ecoute = new Ecoute(HZ)
    const x = enchainer(silence(0.5), voix(1))
    ecoute.pousser(x)
    ecoute.pousser(souffle(HZ * 0.3, 0.3), true)
    const etat = ecoute.etat()
    expect(etat.parle).toBe(true)
    expect(etat.t).toBeCloseTo(1.8, 1)
  })
})
