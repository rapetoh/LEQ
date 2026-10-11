// Pure model of the game editor (défi of format `jeu`, 2026-10-11): an empty game per mechanic
// and what still keeps one from being playable, as codes the form turns into sentences. No I/O.
import {
  JeuSchema,
  MECANIQUES_JEU,
  MOTS_BEQUILLES_V1,
  type Jeu,
  type JeuDe,
  type MecaniqueJeu,
} from '@leq/domaine'

export { MECANIQUES_JEU }
export type { Jeu, JeuDe, MecaniqueJeu }

/** A game to fill, with the defaults the domain gives and the fillers already listed. */
export function jeuVierge(mecanique: MecaniqueJeu): Jeu {
  switch (mecanique) {
    case 'mots_tombants':
      return {
        version: 1,
        mecanique,
        bons: [],
        pieges: [...MOTS_BEQUILLES_V1].filter((m) => m !== 'donc' && m !== 'enfin'),
        vies: 3,
        duree_s: 45,
        min_attrapes: 10,
      }
    case 'phrase_a_trou':
      return {
        version: 1,
        mecanique,
        questions: [questionVierge(), questionVierge(), questionVierge()],
        min_bonnes: 2,
        secondes_par_question: 15,
      }
    case 'bon_ordre':
      return {
        version: 1,
        mecanique,
        situation: '',
        morceaux: [morceauVierge(), morceauVierge(), morceauVierge()],
        max_erreurs: 2,
      }
    case 'sans_euh':
      return { version: 1, mecanique, sujets: [], duree_s: 45, vies: 3 }
    case 'mots_imposes':
      return { version: 1, mecanique, series: [serieVierge()], duree_s: 45 }
  }
}

export const questionVierge = () => ({ phrase: '', choix: ['', ''], bonne: 0, explication: '' })
export const morceauVierge = () => ({ role: '', texte: '' })
export const serieVierge = () => ({ sujet: '', mots: ['', '', ''] })

/**
 * One per line in a text area, kept as typed: trimming here would eat the space someone is about
 * to follow with the second word of « parce que ». Blank lines and spaces go at save time.
 */
export function lignes(texte: string): string[] {
  return texte.split('\n')
}

export function sansVides(liste: readonly string[]): string[] {
  return liste.map((x) => x.trim()).filter((x) => x !== '')
}

/** What keeps the game from being playable, as codes with the count when one matters. */
export type ProblemeJeu =
  | { code: 'bonsManquants'; manque: number }
  | { code: 'piegesManquants'; manque: number }
  | { code: 'minAttrapes' }
  | { code: 'phrasesManquantes'; manque: number }
  | { code: 'trouManquant'; numero: number }
  | { code: 'choixVide'; numero: number }
  | { code: 'explicationVide'; numero: number }
  | { code: 'minBonnes' }
  | { code: 'situationVide' }
  | { code: 'morceauxManquants'; manque: number }
  | { code: 'morceauVide'; numero: number }
  | { code: 'sujetsManquants' }
  | { code: 'serieIncomplete'; numero: number }
  | { code: 'nombres' }

export function problemesJeu(jeu: Jeu): ProblemeJeu[] {
  const problemes: ProblemeJeu[] = []
  switch (jeu.mecanique) {
    case 'mots_tombants': {
      const bons = sansVides(jeu.bons).length
      const pieges = sansVides(jeu.pieges).length
      if (bons < 6) problemes.push({ code: 'bonsManquants', manque: 6 - bons })
      if (pieges < 3) problemes.push({ code: 'piegesManquants', manque: 3 - pieges })
      if (jeu.min_attrapes < 1) problemes.push({ code: 'minAttrapes' })
      break
    }
    case 'phrase_a_trou': {
      if (jeu.questions.length < 3)
        problemes.push({ code: 'phrasesManquantes', manque: 3 - jeu.questions.length })
      jeu.questions.forEach((q, i) => {
        const numero = i + 1
        if (!q.phrase.includes('___')) problemes.push({ code: 'trouManquant', numero })
        if (q.choix.some((c) => c.trim() === '')) problemes.push({ code: 'choixVide', numero })
        if (q.explication.trim() === '') problemes.push({ code: 'explicationVide', numero })
      })
      if (jeu.min_bonnes < 1 || jeu.min_bonnes > jeu.questions.length)
        problemes.push({ code: 'minBonnes' })
      break
    }
    case 'bon_ordre': {
      if (jeu.situation.trim() === '') problemes.push({ code: 'situationVide' })
      if (jeu.morceaux.length < 3)
        problemes.push({ code: 'morceauxManquants', manque: 3 - jeu.morceaux.length })
      jeu.morceaux.forEach((m, i) => {
        if (m.role.trim() === '' || m.texte.trim() === '')
          problemes.push({ code: 'morceauVide', numero: i + 1 })
      })
      break
    }
    case 'sans_euh':
      if (sansVides(jeu.sujets).length === 0) problemes.push({ code: 'sujetsManquants' })
      break
    case 'mots_imposes':
      if (jeu.series.length === 0) problemes.push({ code: 'sujetsManquants' })
      jeu.series.forEach((serie, i) => {
        if (serie.sujet.trim() === '' || serie.mots.some((m) => m.trim() === ''))
          problemes.push({ code: 'serieIncomplete', numero: i + 1 })
      })
      break
  }
  // Anything the checks above let through and the contract still refuses: a number out of range.
  if (problemes.length === 0 && !JeuSchema.safeParse(nettoyer(jeu)).success)
    problemes.push({ code: 'nombres' })
  return problemes
}

/** The game as it is saved: blank lines of the lists dropped, text trimmed. */
export function nettoyer(jeu: Jeu): Jeu {
  switch (jeu.mecanique) {
    case 'mots_tombants':
      return { ...jeu, bons: sansVides(jeu.bons), pieges: sansVides(jeu.pieges) }
    case 'sans_euh':
      return { ...jeu, sujets: sansVides(jeu.sujets) }
    default:
      return jeu
  }
}
