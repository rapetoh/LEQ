import { describe, expect, it } from 'vitest'

import { lignesGardees } from './lignes.js'

describe('les répliques gardées d’une scène', () => {
  it('liste ce que le téléphone demande, étape par étape', () => {
    const lignes = lignesGardees({
      etapes: [
        { mecanique: 'dialoguer', avec: 'vendeur', ouverture: 'Bonjour !' },
        {
          mecanique: 'plaider',
          juge: 'juge',
          objection: { par: 'avocat', texte: 'Objection.' },
          decision: { gagnee: 'Accordé.', perdue: 'Refusé.' },
        },
        { mecanique: 'repondre', par: 'rh', questions: [{ texte: 'Pourquoi nous ?' }] },
        { mecanique: 'juger', plaidoiries: [{ par: 'a', texte: 'Moi.' }] },
        { mecanique: 'reperer', voix: 'radio', texte: 'Euh, bon.' },
        {
          mecanique: 'ecouter_ton',
          manches: [
            {
              par: 'client',
              phrase: 'Encore toi.',
              versions: [
                { ton: 'Voix lasse', registre: 'plat' },
                { ton: 'Voix joyeuse', registre: 'vif' },
              ],
            },
          ],
        },
        { mecanique: 'tenir', sujet: 'Le quartier' },
      ],
    } as never)
    expect(lignes).toEqual([
      { personnage: 'vendeur', texte: 'Bonjour !' },
      { personnage: 'avocat', texte: 'Objection.' },
      { personnage: 'juge', texte: 'Accordé.' },
      { personnage: 'juge', texte: 'Refusé.' },
      { personnage: 'rh', texte: 'Pourquoi nous ?' },
      { personnage: 'a', texte: 'Moi.' },
      { personnage: 'radio', texte: 'Euh, bon.' },
      { personnage: 'client', texte: 'Encore toi.', ton: 'Voix lasse', registre: 'plat' },
      { personnage: 'client', texte: 'Encore toi.', ton: 'Voix joyeuse', registre: 'vif' },
    ])
  })
})
