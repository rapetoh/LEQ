import { afterEach, describe, expect, it, vi } from 'vitest'

import { balisesDuTon, nettoyerBalises, prise, ralentir, REGISTRES_V4 } from './jeu.js'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('les balises', () => {
  it('garde des balises, trois au plus', () => {
    expect(nettoyerBalises('[sighs] [dry, fed up]')).toBe('[sighs] [dry, fed up]')
    expect(nettoyerBalises('')).toBe('')
    expect(nettoyerBalises('[a] [b] [c] [d]')).toBe('')
  })

  it('refuse tout ce qui serait lu à voix haute', () => {
    expect(nettoyerBalises('[sighs] Bonjour')).toBe('')
    expect(nettoyerBalises('Voix lasse')).toBe('')
    expect(nettoyerBalises(`[${'x'.repeat(61)}]`)).toBe('')
    expect(nettoyerBalises(42)).toBe('')
  })

  it("dit la réplique sans balise quand l'indication ne se traduit pas", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('panne', { status: 500 })),
    )
    const b = await balisesDuTon({ cle: 'sk', base: 'https://exemple.test' }, 'Voix en panne')
    expect(b).toEqual({ avant: '', apres: '' })
  })

  it('traduit une indication une seule fois', async () => {
    const appel = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            choices: [{ message: { content: '{"avant":"[tired] [slow]","apres":"[sighs]"}' } }],
          }),
          { status: 200 },
        ),
    )
    vi.stubGlobal('fetch', appel)
    const config = { cle: 'sk', base: 'https://exemple.test' }
    const a = await balisesDuTon(config, 'Voix lasse, débit traînant')
    const b = await balisesDuTon(config, 'Voix lasse, débit traînant')
    expect(a).toEqual({ avant: '[tired] [slow]', apres: '[sighs]' })
    expect(b).toBe(a)
    expect(appel).toHaveBeenCalledTimes(1)
  })
})

describe('une prise', () => {
  const balises = { avant: '[tired]', apres: '[sighs]' }

  it('dit le registre avant la direction, et sa stabilité', () => {
    const p = prise('Encore toi.', balises, 'plat', null)
    expect(p.texte).toBe(`${REGISTRES_V4.plat.balise} [tired] Encore toi. [sighs]`)
    expect(p.stabilite).toBe(1)
  })

  it('pousse dans le sens manqué après une prise ratée', () => {
    const p = prise('Encore toi !', balises, 'vif', 'plus_vif')
    expect(p.texte.startsWith(`${REGISTRES_V4.vif.balise} [much more melodic`)).toBe(true)
    expect(p.stabilite).toBe(0)
  })

  it('ralentit une prise posée par sa ponctuation', () => {
    expect(prise('Oui, bien sûr. On verra.', { avant: '', apres: '' }, 'pose', null).texte).toBe(
      `${REGISTRES_V4.pose.balise} Oui... bien sûr... On verra...`,
    )
  })

  it('sans registre, dit la réplique avec sa seule direction', () => {
    expect(prise('Salut.', balises, undefined, undefined)).toEqual({
      texte: '[tired] Salut. [sighs]',
      stabilite: 0.5,
    })
  })
})

describe('ralentir', () => {
  it('ne touche ni aux points de suspension, ni à la ponctuation collée', () => {
    expect(ralentir('Bon... alors, 3,5 euros.')).toBe('Bon... alors... 3,5 euros...')
    expect(ralentir('Quoi ? Non !')).toBe('Quoi ? Non !')
  })
})
