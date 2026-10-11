import { fr } from '../../../fr'
import type { ProblemeJeu } from '../../../modele/jeux'

const t = fr.jeux

/** What keeps a game from being playable, as a sentence that says what to do. */
export function phraseProbleme(p: ProblemeJeu): string {
  const m = t.problemes
  switch (p.code) {
    case 'bonsManquants':
      return m.bonsManquants(p.manque)
    case 'piegesManquants':
      return m.piegesManquants(p.manque)
    case 'phrasesManquantes':
      return m.phrasesManquantes(p.manque)
    case 'trouManquant':
      return m.trouManquant(p.numero)
    case 'choixVide':
      return m.choixVide(p.numero)
    case 'explicationVide':
      return m.explicationVide(p.numero)
    case 'morceauxManquants':
      return m.morceauxManquants(p.manque)
    case 'morceauVide':
      return m.morceauVide(p.numero)
    case 'serieIncomplete':
      return m.serieIncomplete(p.numero)
    case 'minAttrapes':
    case 'minBonnes':
    case 'situationVide':
    case 'sujetsManquants':
    case 'nombres':
      return m[p.code]
  }
}
