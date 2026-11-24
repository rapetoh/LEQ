import { describe, expect, it } from 'vitest'

import { EtapeEcouterTonSchema, type EtapeDe, type RegistreTon } from './ville.js'
import { signesVisibles, verdictEcouterTon, versionsJouees } from './villeRegles.js'

type Manche = EtapeDe<'ecouter_ton'>['manches'][number]

function manche(versions: Array<{ registre?: RegistreTon; juste?: boolean }>): Manche {
  return EtapeEcouterTonSchema.parse({
    mecanique: 'ecouter_ton',
    consigne: 'Écoute chaque version.',
    manches: [
      {
        par: 'mamadou',
        phrase: 'Les fraises de Plougastel.',
        question: 'Laquelle fait s’arrêter les passants ?',
        versions: versions.map((v, i) => ({
          ton: `Version ${i}`,
          juste: v.juste ?? false,
          explication: 'Parce que.',
          ...(v.registre ? { registre: v.registre } : {}),
        })),
      },
    ],
  }).manches[0]!
}

describe('« Le ton juste » by difficulty', () => {
  const trois = manche([
    { registre: 'vif' },
    { registre: 'pose', juste: true },
    { registre: 'plat' },
  ])

  it('plays every version on Difficile and Expert', () => {
    expect(versionsJouees(trois, 3)).toEqual([0, 1, 2])
    expect(versionsJouees(trois, 4)).toEqual([0, 1, 2])
  })

  it('plays three on Moyen: a round of three is whole', () => {
    expect(versionsJouees(trois, 2)).toEqual([0, 1, 2])
  })

  it('plays the right one and the furthest on Facile, in the round’s order', () => {
    // From a calm right answer, the lively version is further than the flat one.
    expect(versionsJouees(trois, 1)).toEqual([0, 1])
    const platJuste = manche([
      { registre: 'pose' },
      { registre: 'vif' },
      { registre: 'plat', juste: true },
    ])
    expect(versionsJouees(platJuste, 1)).toEqual([1, 2])
    const vifJuste = manche([
      { registre: 'vif', juste: true },
      { registre: 'pose' },
      { registre: 'plat' },
    ])
    expect(versionsJouees(vifJuste, 1)).toEqual([0, 2])
  })

  it('drops the version closest to the right one on Moyen when a round has four', () => {
    const quatre = manche([
      { registre: 'pose' },
      { registre: 'vif' },
      { registre: 'pose', juste: true },
      { registre: 'plat' },
    ])
    expect(versionsJouees(quatre, 2)).toEqual([1, 2, 3])
    expect(versionsJouees(quatre, 1)).toEqual([1, 2])
  })

  it('keeps the round’s first versions when registers are missing', () => {
    const sans = manche([{}, { juste: true }, {}, {}])
    expect(versionsJouees(sans, 1)).toEqual([0, 1])
    expect(versionsJouees(sans, 2)).toEqual([0, 1, 2])
  })

  it('is judged on the round’s own indices', () => {
    const etape = EtapeEcouterTonSchema.parse({
      mecanique: 'ecouter_ton',
      consigne: 'Écoute.',
      minimum: 1,
      manches: [trois],
    })
    const [, juste] = versionsJouees(trois, 1)
    expect(verdictEcouterTon(etape, [juste!])).toEqual({ gagnee: true, justes: 1 })
  })
})

describe('« Lis la salle » signs by difficulty', () => {
  it('shows them from the start on Facile, after a first wrong tap on Moyen, never above', () => {
    expect(signesVisibles(1, 0)).toBe(true)
    expect(signesVisibles(2, 0)).toBe(false)
    expect(signesVisibles(2, 1)).toBe(true)
    expect(signesVisibles(3, 2)).toBe(false)
    expect(signesVisibles(4, 5)).toBe(false)
  })
})
