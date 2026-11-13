import { describe, expect, it } from 'vitest'
import { annoterTranscription, lireTranscription, type Transcription } from './transcription.js'

function mots(...entrees: Array<[string, number, number]>): Transcription['mots'] {
  return entrees.map(([mot, debut_s, fin_s]) => ({ mot, debut_s, fin_s, confiance: 0.9 }))
}

const PRISE: Transcription = {
  texte: "Bonjour, je m'appelle Camille. Euh, du coup, je suis là pour parler.",
  mots: mots(
    ['Bonjour', 0.5, 0.9],
    ['je', 1.0, 1.1],
    ["m'appelle", 1.1, 1.5],
    ['Camille', 1.5, 2.0],
    ['Euh', 3.6, 3.9],
    ['du', 4.0, 4.1],
    ['coup', 4.1, 4.4],
    ['je', 4.5, 4.6],
    ['suis', 4.6, 4.8],
    ['là', 4.8, 5.0],
    ['pour', 5.0, 5.2],
    ['parler', 5.2, 5.7],
  ),
}

describe('lireTranscription', () => {
  it('gives every timed word the written form of the text, punctuation included', () => {
    const lus = lireTranscription(PRISE)
    expect(lus.map((lu) => lu.texte).join(' ')).toBe(PRISE.texte)
    expect(lus[0]).toEqual({ texte: 'Bonjour,', index: 0, debut_s: 0.5, fin_s: 0.9 })
    expect(lus[3]).toMatchObject({ texte: 'Camille.', debut_s: 1.5 })
  })

  it('keeps a word the text left out, as the timed list spells it', () => {
    const lus = lireTranscription({
      texte: 'Je pense que oui.',
      mots: mots(
        ['Je', 0, 0.2],
        ['euh', 0.3, 0.6],
        ['pense', 0.7, 1],
        ['que', 1, 1.1],
        ['oui', 1.1, 1.4],
      ),
    })
    expect(lus.map((lu) => lu.texte)).toEqual(['Je', 'euh', 'pense', 'que', 'oui.'])
    expect(lus[1]?.debut_s).toBe(0.3)
  })

  it('writes a number the way the text does, without repeating it', () => {
    const lus = lireTranscription({
      texte: 'Ça coûte 2 000 euros.',
      mots: mots(['Ça', 0, 0.2], ['coûte', 0.2, 0.5], ['2000', 0.5, 1], ['euros', 1, 1.4]),
    })
    expect(lus.map((lu) => lu.texte).join(' ')).toBe('Ça coûte 2 000 euros.')
    expect(lus[2]).toMatchObject({ texte: '2', debut_s: 0.5 })
    expect(lus[3]).toMatchObject({ texte: '000', debut_s: null })
  })

  it('falls back on the timed words when there is no text', () => {
    expect(lireTranscription({ texte: '', mots: mots(['oui', 0, 0.3]) })).toEqual([
      { texte: 'oui', index: 0, debut_s: 0, fin_s: 0.3 },
    ])
  })
})

describe('annoterTranscription', () => {
  it('marks the fillers where they were said and places a held pause between its two words', () => {
    const [paragraphe] = annoterTranscription(PRISE, {
      bequilles: [
        { mot: 'euh', debut_s: 3.6 },
        { mot: 'du coup', debut_s: 4.0 },
      ],
      silences: [
        { debut_s: 2.0, duree_s: 1.6 },
        { debut_s: 4.4, duree_s: 0.1 },
      ],
    })
    expect(paragraphe).toBeDefined()
    const marques = (paragraphe ?? []).filter((e) => e.genre === 'mot' && e.bequille)
    expect(marques.map((e) => (e.genre === 'mot' ? e.texte : ''))).toEqual(['Euh,', 'du', 'coup,'])
    const silence = (paragraphe ?? []).findIndex((e) => e.genre === 'silence')
    expect(paragraphe?.[silence]).toEqual({ genre: 'silence', duree_s: 1.6 })
    expect(paragraphe?.[silence - 1]).toMatchObject({ texte: 'Camille.' })
    expect(paragraphe?.[silence + 1]).toMatchObject({ texte: 'Euh,' })
    // A pause under a second is not marked.
    expect((paragraphe ?? []).filter((e) => e.genre === 'silence')).toHaveLength(1)
  })

  it('closes a paragraph at the end of a sentence once it is long enough', () => {
    const paragraphes = annoterTranscription(
      PRISE,
      { bequilles: [], silences: [] },
      { motsParParagraphe: 4 },
    )
    expect(paragraphes).toHaveLength(2)
    expect(paragraphes[0]?.at(-1)).toMatchObject({ texte: 'Camille.' })
  })
})
