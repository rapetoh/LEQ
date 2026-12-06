import { describe, expect, it } from 'vitest'

import { raisonLisible } from './modele.js'

// The sentence under a scene's result or a debate's verdict, read by the person.
describe('raisonLisible', () => {
  it('sets the sentence in the app typography', () => {
    expect(raisonLisible('Tu as cité la facture \u2014 au bon moment !')).toBe(
      'Tu as cité la facture, au bon moment.',
    )
  })

  it('drops a banned shape, a word of ours or a « Je »: the result line stands alone', () => {
    expect(raisonLisible("Tu as convaincu par les faits, pas par l'aplomb.")).toBe('')
    expect(raisonLisible("J'ai trouvé ton argument solide.")).toBe('')
    expect(raisonLisible('La transcription montre un argument solide.')).toBe('')
  })
})
