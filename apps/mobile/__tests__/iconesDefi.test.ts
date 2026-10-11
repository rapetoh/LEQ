import type { Defi } from '@leq/domaine'

import { genreDefi, iconeDefi } from '@/services/iconesDefi'

// The map shows a game as a game and a voice challenge as a voice challenge, each with its face.

const jeu = (mecanique: string) => ({ format: 'jeu', jeu: { mecanique } }) as unknown as Defi

describe('the face of a challenge on the map', () => {
  it('tells a game from a voice challenge', () => {
    expect(genreDefi({ format: 'jeu' })).toBe('jeu')
    expect(genreDefi({ format: 'standard' })).toBe('voix')
    expect(genreDefi({ format: 'long' })).toBe('voix')
  })

  it('gives each game mechanic and each voice format its own icon', () => {
    expect(iconeDefi(jeu('mots_tombants')).sf).toBe('hand.tap.fill')
    expect(iconeDefi(jeu('sans_euh')).sf).toBe('waveform')
    expect(iconeDefi({ format: 'texte', jeu: null }).sf).toBe('book.fill')
    expect(iconeDefi({ format: 'standard', jeu: null }).sf).toBe('mic.fill')
  })
})
