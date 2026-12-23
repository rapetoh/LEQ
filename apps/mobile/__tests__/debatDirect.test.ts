import {
  DetecteurCoupure,
  EnveloppeVoix,
  dureeEstimeeMs,
  enveloppe,
  motsDits,
  niveauNormalise,
  texteCoupe,
} from '@/services/debatDirect'

// The live face-à-face (ADR-015): cutting Rétor off by voice must happen when the person speaks
// and never on his own echo, and his words must be shown at the pace he says them.

describe('DetecteurCoupure', () => {
  function entendre(detecteur: DetecteurCoupure, niveaux: number[]): number | null {
    for (let i = 0; i < niveaux.length; i += 1) if (detecteur.entendre(niveaux[i]!)) return i
    return null
  }

  it('cuts in when a voice rises over his echo for three frames', () => {
    const d = new DetecteurCoupure()
    // Echo cancellation leaves him around -65 dBFS; the person speaks at -28.
    const coupe = entendre(d, [...Array(10).fill(-65), -28, -27, -26, -27])
    expect(coupe).toBe(12)
  })

  it('never cuts on his echo alone, even loud, when there is no echo cancellation', () => {
    const d = new DetecteurCoupure()
    // Without echo cancellation the microphone hears him at -30 to -24 dBFS.
    const echo = Array.from({ length: 80 }, (_, i) => -27 + 3 * Math.sin(i / 2))
    expect(entendre(d, echo)).toBeNull()
  })

  it('needs the voice to stand out from a loud echo', () => {
    const d = new DetecteurCoupure()
    const echo = Array(10).fill(-30)
    expect(entendre(d, [...echo, -20, -19, -20])).toBeNull()
    d.reinitialiser()
    expect(entendre(d, [...echo, -12, -11, -12])).toBe(12)
  })

  it('ignores a cough, and the first half second of each answer', () => {
    const d = new DetecteurCoupure()
    expect(entendre(d, [-20, -20, -20, -20])).toBeNull()
    d.reinitialiser()
    expect(entendre(d, [...Array(8).fill(-65), -25, -25, -65, -65, -25, -65])).toBeNull()
  })
})

describe('EnveloppeVoix', () => {
  it('gives his level at the instant it is heard, and silence after the end', () => {
    const e = new EnveloppeVoix()
    e.ajouter(1000, [-30, -20, -40])
    expect(e.niveauA(990)).toBe(-100)
    expect(e.niveauA(1060)).toBe(-20)
    expect(e.niveauA(1110)).toBe(-40)
    expect(e.niveauA(1300)).toBe(-100)
  })

  it('moves what is still to be heard when the playback pauses', () => {
    const e = new EnveloppeVoix()
    e.ajouter(1000, [-30, -20, -40])
    e.decaler(1050, 2000)
    expect(e.niveauA(1010)).toBe(-30)
    expect(e.niveauA(3060)).toBe(-20)
  })
})

describe('enveloppe', () => {
  it('measures each 50 ms of a chunk', () => {
    const echantillons = new Float32Array(2400)
    echantillons.fill(0.5, 1200)
    const niveaux = enveloppe(echantillons, 24000)
    expect(niveaux).toHaveLength(2)
    expect(niveaux[0]).toBe(-100)
    expect(niveaux[1]).toBeCloseTo(-6, 0)
  })
})

describe('motsDits', () => {
  it('shows the share of his words matching the share of his voice played', () => {
    expect(motsDits('un deux trois quatre', 0, 4000)).toBe('')
    expect(motsDits('un deux trois quatre', 1000, 4000)).toBe('un')
    expect(motsDits('un deux trois quatre', 2100, 4000)).toBe('un deux trois')
    expect(motsDits('un deux trois quatre', 9000, 4000)).toBe('un deux trois quatre')
  })
})

describe('niveauNormalise', () => {
  it('draws silence at zero and a strong voice at one', () => {
    expect(niveauNormalise(-100)).toBe(0)
    expect(niveauNormalise(-10)).toBe(1)
    expect(niveauNormalise(-35)).toBeGreaterThan(0.6)
  })
})

describe('texteCoupe', () => {
  it('keeps the words heard and marks the cut, like the record the server writes', () => {
    expect(texteCoupe('Les bureaux sont vides, et pourtant.', 2000, 4000)).toBe('Les bureaux sont…')
    expect(texteCoupe('Les bureaux sont vides, et pourtant.', 4000, 4000)).toBe(
      'Les bureaux sont vides, et pourtant.',
    )
    expect(texteCoupe('Les bureaux sont vides.', 100, 4000)).toBe('')
  })

  it('drops the punctuation left before the cut', () => {
    expect(texteCoupe('Non, pas du tout.', 1000, 3000)).toBe('Non…')
  })
})

describe('dureeEstimeeMs', () => {
  it('paces a written answer on its length', () => {
    expect(dureeEstimeeMs('un deux trois quatre cinq')).toBe(1800)
    expect(dureeEstimeeMs('  ')).toBe(0)
  })
})
