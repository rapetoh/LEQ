import { describe, expect, it } from 'vitest'

import { gainsCompetences, niveauCompetence, toutesLesCompetences } from './competences.js'

describe('niveauCompetence', () => {
  it('starts at level 1 and reaches level 2 after four Facile wins', () => {
    expect(niveauCompetence(0)).toEqual({ niveau: 1, points: 0, prochain: 4, part: 0 })
    expect(niveauCompetence(3).niveau).toBe(1)
    expect(niveauCompetence(4)).toEqual({ niveau: 2, points: 4, prochain: 10, part: 0 })
    expect(niveauCompetence(7).part).toBe(0.5)
  })

  it('stops at level 10, full', () => {
    expect(niveauCompetence(200)).toEqual({ niveau: 10, points: 200, prochain: null, part: 1 })
    expect(niveauCompetence(999).niveau).toBe(10)
  })

  it('reads a negative or fractional figure as the whole points below it', () => {
    expect(niveauCompetence(-2).points).toBe(0)
    expect(niveauCompetence(4.9).niveau).toBe(2)
  })
})

describe('toutesLesCompetences', () => {
  it('lists the nine skills, the ones with points first', () => {
    const toutes = toutesLesCompetences([{ competence: 'Voix', points: 3, scenes: 2 }])
    expect(toutes).toHaveLength(9)
    expect(toutes[0]).toEqual({ competence: 'Voix', points: 3, scenes: 2 })
    expect(toutes[1]).toEqual({ competence: 'Démarrage', points: 0, scenes: 0 })
  })
})

describe('gainsCompetences', () => {
  const points = [{ competence: 'Structure', points: 3, scenes: 3 }]

  it('gives a first win at Facile one point to each skill of the activity, and says a level was reached', () => {
    const gains = gainsCompetences({
      competences: ['Structure', 'Tenue'],
      gagnee: true,
      rang: 1,
      meilleurAvant: null,
      points,
    })
    expect(gains.map((g) => [g.competence, g.gain, g.avant.niveau, g.apres.niveau])).toEqual([
      ['Structure', 1, 1, 2],
      ['Tenue', 1, 1, 1],
    ])
  })

  it('gives the difference when the scene was already won lower', () => {
    const [g] = gainsCompetences({
      competences: ['Structure'],
      gagnee: true,
      rang: 3,
      meilleurAvant: 1,
      points,
    })
    expect(g!.gain).toBe(2)
  })

  it('gives nothing for a loss or a difficulty already won', () => {
    expect(
      gainsCompetences({
        competences: ['Structure'],
        gagnee: false,
        rang: 2,
        meilleurAvant: null,
        points,
      })[0]!.gain,
    ).toBe(0)
    expect(
      gainsCompetences({
        competences: ['Structure'],
        gagnee: true,
        rang: 2,
        meilleurAvant: 3,
        points,
      })[0]!.gain,
    ).toBe(0)
  })
})
