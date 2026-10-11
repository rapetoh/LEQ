import { disposerNoeuds, gaucheEtiquette, hauteurCarte, tracer } from '@/services/carteVue'

describe('the map geometry', () => {
  it('zigzags the nodes gently and spaces them down the land', () => {
    const points = disposerNoeuds(5, 354)
    expect(points.map((p) => p.x)).toEqual([177, 262, 177, 92, 177])
    expect(points.map((p) => p.y)).toEqual([196, 328, 460, 592, 724])
    expect(hauteurCarte(5)).toBe(834)
    expect(hauteurCarte(0)).toBe(180)
  })

  it('leaves room above the step to play now for its tag', () => {
    const points = disposerNoeuds(4, 354, 2)
    expect(points.map((p) => p.y)).toEqual([196, 328, 494, 626])
    expect(hauteurCarte(4, true)).toBe(hauteurCarte(4) + 34)
  })

  it('keeps the labels inside the land', () => {
    expect(gaucheEtiquette(60, 354)).toBe(4)
    expect(gaucheEtiquette(177, 354)).toBe(87)
    expect(gaucheEtiquette(340, 354)).toBe(170)
  })

  it('draws one S-curve per segment and nothing for an empty land', () => {
    expect(tracer([])).toBe('')
    expect(tracer([{ x: 60, y: 90 }])).toBe('M 60 90')
    expect(
      tracer([
        { x: 60, y: 90 },
        { x: 250, y: 170 },
      ]),
    ).toBe('M 60 90 C 60 138 250 122 250 170')
  })
})
