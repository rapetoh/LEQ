import { describe, expect, it } from 'vitest'
import { JeuSchema } from '@leq/domaine'

import { jeuVierge, lignes, MECANIQUES_JEU, nettoyer, problemesJeu } from './jeux'

describe('jeuVierge', () => {
  it('opens every mechanic on a game that says what is missing, never on an error', () => {
    for (const mecanique of MECANIQUES_JEU) {
      expect(problemesJeu(jeuVierge(mecanique)).length).toBeGreaterThan(0)
    }
  })

  it('lists the fillers already, for the falling words', () => {
    const jeu = jeuVierge('mots_tombants')
    expect(jeu.mecanique === 'mots_tombants' && jeu.pieges).toContain('euh')
  })
})

describe('problemesJeu', () => {
  it('counts what is left to write', () => {
    const jeu = { ...jeuVierge('mots_tombants'), bons: ['ensuite', 'pourtant', ''] }
    expect(problemesJeu(jeu)).toContainEqual({ code: 'bonsManquants', manque: 4 })
  })

  it('wants the gap marked in every sentence', () => {
    const jeu = jeuVierge('phrase_a_trou')
    expect(problemesJeu(jeu)).toContainEqual({ code: 'trouManquant', numero: 1 })
  })

  it('says nothing once the game is playable, and the contract agrees', () => {
    const jeu = {
      ...jeuVierge('sans_euh'),
      sujets: ['Ton plat préféré', '  ', 'Le dernier film vu'],
    }
    expect(problemesJeu(jeu)).toEqual([])
    expect(JeuSchema.safeParse(nettoyer(jeu)).success).toBe(true)
  })
})

describe('lignes', () => {
  it('keeps what is being typed, so « parce que » can be written', () => {
    expect(lignes('parce \nensuite')).toEqual(['parce ', 'ensuite'])
  })
})
