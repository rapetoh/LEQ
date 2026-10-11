import type { Defi, MecaniqueJeu } from '@leq/domaine'

import type { NomMaterial, NomSF } from '@/components/ui/Icone'

// What a challenge looks like before it is opened: a voice challenge and a game do not wear the
// same face on the map, and each game its own mechanic. Rebecca's ask (2026-10-11): the promise
// is play, so the map has to show the games as games.

export type GenreDefi = 'voix' | 'jeu'

export type IconeDefi = { sf: NomSF; material: NomMaterial }

export const ICONES_JEU: Record<MecaniqueJeu, IconeDefi> = {
  mots_tombants: { sf: 'hand.tap.fill', material: 'touch-app' },
  phrase_a_trou: { sf: 'character.cursor.ibeam', material: 'text-fields' },
  bon_ordre: { sf: 'list.number', material: 'format-list-numbered' },
  sans_euh: { sf: 'waveform', material: 'graphic-eq' },
  mots_imposes: { sf: 'text.bubble.fill', material: 'chat-bubble' },
}

const ICONES_VOIX: Record<Exclude<Defi['format'], 'jeu'>, IconeDefi> = {
  standard: { sf: 'mic.fill', material: 'mic' },
  texte: { sf: 'book.fill', material: 'menu-book' },
  long: { sf: 'theatermasks.fill', material: 'theater-comedy' },
}

export function genreDefi(defi: Pick<Defi, 'format'>): GenreDefi {
  return defi.format === 'jeu' ? 'jeu' : 'voix'
}

export function iconeDefi(defi: Pick<Defi, 'format' | 'jeu'>): IconeDefi {
  if (defi.format === 'jeu') {
    return defi.jeu
      ? ICONES_JEU[defi.jeu.mecanique]
      : { sf: 'gamecontroller.fill', material: 'sports-esports' }
  }
  return ICONES_VOIX[defi.format]
}
