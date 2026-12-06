import { describe, expect, it } from 'vitest'

import { choisirReplique } from './adversaire.js'

// Rétor's line once his first answer was sent back for a banned shape: it is read and heard, so
// it ships set in the app's typography, and the one free of the shape wins.
describe('la réplique de Rétor après une réécriture', () => {
  it('garde la réécriture, posée dans la typographie de l’application', () => {
    expect(
      choisirReplique("Ce n'est pas un détail, c'est le cœur.", 'Le coût décide de tout !'),
    ).toBe('Le coût décide de tout.')
  })

  it('reprend la première réponse quand la typographie suffit à la corriger', () => {
    expect(
      choisirReplique(
        'Le bureau crée du lien \u2014 chaque jour.',
        "Ce n'est pas un détail, c'est le cœur.",
      ),
    ).toBe('Le bureau crée du lien, chaque jour.')
  })

  it('répond quand même quand les deux portent encore la forme', () => {
    expect(choisirReplique('Voici mon argument.', "Ce n'est pas faux, c'est incomplet.")).toBe(
      "Ce n'est pas faux, c'est incomplet.",
    )
    expect(choisirReplique('Le coût décide.', '')).toBe('Le coût décide.')
  })
})
