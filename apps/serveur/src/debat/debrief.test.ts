import { describe, expect, it } from 'vitest'

import {
  aReecrire,
  assemblerDebrief,
  nettoyerCitation,
  retrouverTour,
  versStockage,
} from './debrief.js'
import type { TourDebrief } from './fournisseurs.js'

const TOURS: TourDebrief[] = [
  { numero: 1, locuteur: 'retor', texte: 'Le télétravail isole les équipes.' },
  {
    numero: 2,
    locuteur: 'utilisateur',
    texte: "Je ne dis pas que c'est impossible. Je dis que je ne l'ai jamais vu.",
  },
  { numero: 3, locuteur: 'retor', texte: 'Votre expérience ne fait pas une règle.' },
  {
    numero: 4,
    locuteur: 'utilisateur',
    texte: 'Les chiffres de productivité montent depuis 2020.',
  },
]

function moment(champs: Record<string, unknown> = {}) {
  return {
    genre: 'force',
    titre: 'Tu as gagné du terrain',
    tour: 2,
    citation: "Je dis que je ne l'ai jamais vu.",
    explication: 'Tu as concédé un point pour en tenir un autre.',
    ...champs,
  }
}

const VERDICT = { vainqueur: 'personne', raison: 'Tu as répondu à son objection avec un chiffre.' }
const LEVIER = { titre: 'Répondre avant de relancer', conseil: 'Réponds à son objection.' }

describe('retrouverTour', () => {
  it('keeps the turn the model named when the quote is in it', () => {
    expect(retrouverTour("je ne l'ai jamais vu", TOURS, 2)).toBe(2)
  })

  it('finds the right turn when the model named the wrong one', () => {
    expect(retrouverTour('Les chiffres de productivité montent', TOURS, 2)).toBe(4)
  })

  it('accepts a quote cut with an ellipsis, as long as every piece was said', () => {
    expect(retrouverTour("Je ne dis pas… je ne l'ai jamais vu", TOURS, 2)).toBe(2)
  })

  it('answers null for words nobody said', () => {
    expect(retrouverTour('Le télétravail rend heureux', TOURS, 1)).toBeNull()
  })

  it('reads through the apostrophes and accents the model changes', () => {
    expect(retrouverTour('je ne l’ai jamais vu', TOURS, null)).toBe(2)
  })
})

describe('nettoyerCitation', () => {
  it('takes off the guillemets the model wraps a quote in', () => {
    expect(nettoyerCitation('« Je dis que je ne l’ai jamais vu. »')).toBe(
      "Je dis que je ne l'ai jamais vu.",
    )
  })
})

describe('assemblerDebrief', () => {
  it('keeps a well-formed note whole', () => {
    const note = assemblerDebrief(
      { bilan: 'Tu as tenu ta position.', verdict: VERDICT, moments: [moment()], levier: LEVIER },
      TOURS,
    )
    expect(note.bilan).toBe('Tu as tenu ta position.')
    expect(note.verdict).toEqual(VERDICT)
    expect(note.moments).toEqual([moment()])
    expect(note.levier).toEqual(LEVIER)
    expect(note.provisoire).toBe(false)
  })

  it('drops a moment whose quote is nowhere in the debate', () => {
    const note = assemblerDebrief(
      { verdict: VERDICT, moments: [moment({ citation: 'Je suis sûr de moi.' })], levier: LEVIER },
      TOURS,
    )
    expect(note.moments).toEqual([])
  })

  it('points a moment at the turn that really holds its quote', () => {
    const note = assemblerDebrief(
      { moments: [moment({ tour: 3, citation: 'Les chiffres de productivité montent' })] },
      TOURS,
    )
    expect(note.moments[0]?.tour).toBe(4)
  })

  it('drops a moment whose explanation still carries a banned shape', () => {
    const note = assemblerDebrief(
      { moments: [moment({ explication: "C'est un fait, pas une opinion." })] },
      TOURS,
    )
    expect(note.moments).toEqual([])
  })

  it('leaves the quote alone: they are the words of the person or of Rétor', () => {
    const tours: TourDebrief[] = [
      { numero: 1, locuteur: 'utilisateur', texte: 'Non, pas du tout !' },
      { numero: 2, locuteur: 'utilisateur', texte: 'Encore.' },
    ]
    const note = assemblerDebrief(
      { moments: [moment({ tour: 1, citation: 'Non, pas du tout !' })] },
      tours,
    )
    expect(note.moments).toHaveLength(1)
  })

  it('keeps three moments at most', () => {
    const note = assemblerDebrief({ moments: [moment(), moment(), moment(), moment()] }, TOURS)
    expect(note.moments).toHaveLength(3)
  })

  it('names no winner when the person spoke only once', () => {
    const note = assemblerDebrief({ verdict: VERDICT, moments: [moment()] }, TOURS.slice(0, 2))
    expect(note.verdict).toBeNull()
  })

  it('names no winner without a reason that survives the checks', () => {
    const note = assemblerDebrief(
      { verdict: { vainqueur: 'retor', raison: "C'est lui, pas toi." } },
      TOURS,
    )
    expect(note.verdict).toBeNull()
  })

  it('refuses a winner outside the three it knows', () => {
    const note = assemblerDebrief(
      { verdict: { vainqueur: 'personne_b', raison: 'Raison.' } },
      TOURS,
    )
    expect(note.verdict).toBeNull()
  })

  it('empties a summary that carries a banned shape', () => {
    const note = assemblerDebrief({ bilan: 'Voici ton débat.' }, TOURS)
    expect(note.bilan).toBe('')
  })

  it('empties a summary that talks about itself or the transcript', () => {
    expect(assemblerDebrief({ bilan: "J'ai relu ton débat en entier." }, TOURS).bilan).toBe('')
    expect(
      assemblerDebrief({ bilan: 'La transcription montre que tu as tenu.' }, TOURS).bilan,
    ).toBe('')
  })

  it('sets the levier in the app typography, since it ships even after a failed rewrite', () => {
    const note = assemblerDebrief(
      { levier: { titre: 'Répondre avant de relancer', conseil: 'Réponds \u2014 puis relance!' } },
      TOURS,
    )
    expect(note.levier?.conseil).toBe('Réponds, puis relance.')
  })
})

describe('aReecrire', () => {
  it('asks for a rewrite when a sentence the model wrote carries a banned shape', () => {
    expect(aReecrire({ bilan: 'Tu as tenu — bravo.' })).toBe(true)
    expect(aReecrire({ levier: { titre: 'Écouter', conseil: 'Écoute, pas parle.' } })).toBe(true)
  })

  it('asks for one when a sentence talks about itself', () => {
    expect(aReecrire({ bilan: 'Je note que tu as tenu ta position.' })).toBe(true)
  })

  it('does not ask for one because of a quote', () => {
    expect(aReecrire({ moments: [moment({ citation: 'Non, pas du tout !' })] })).toBe(false)
  })
})

describe('versStockage', () => {
  it('also writes the plain sentences an older build reads', () => {
    const note = assemblerDebrief(
      { bilan: 'Tu as tenu.', verdict: VERDICT, moments: [moment()], levier: LEVIER },
      TOURS,
    )
    const ligne = versStockage(note)
    expect(ligne['moments']).toEqual(['Tu as concédé un point pour en tenir un autre.'])
    expect(ligne['axe']).toBe('Réponds à son objection.')
    expect(ligne['moments_cites']).toEqual(note.moments)
    expect(ligne['verdict']).toEqual(VERDICT)
  })
})
