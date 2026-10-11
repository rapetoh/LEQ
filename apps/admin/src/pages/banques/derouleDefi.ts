import type { BrouillonDefi, Jeu } from '@leq/domaine'
import { fr } from '../../fr'

const t = fr.defis.dictee
const duree = fr.exercices.duree

/** How the challenge plays, in one or two plain sentences. */
export function deroule(brouillon: BrouillonDefi): string[] {
  const jeu = brouillon.format === 'jeu' ? (brouillon.jeu as Jeu | null) : null
  if (jeu) {
    switch (jeu.mecanique) {
      case 'mots_tombants':
        return [t.deroule.mots_tombants(jeu.duree_s, jeu.min_attrapes, jeu.vies)]
      case 'phrase_a_trou':
        return [
          t.deroule.phrase_a_trou(jeu.questions.length, jeu.min_bonnes),
          ...(jeu.secondes_par_question > 0
            ? [t.deroule.parPhrase(jeu.secondes_par_question)]
            : []),
        ]
      case 'bon_ordre':
        return [t.deroule.bon_ordre(jeu.morceaux.length), t.deroule.erreurs(jeu.max_erreurs)]
      case 'sans_euh':
        return [t.deroule.sans_euh(jeu.duree_s, jeu.vies)]
      case 'mots_imposes':
        return [t.deroule.mots_imposes(jeu.duree_s)]
    }
  }
  const max = duree(brouillon.duree_max_s ?? 120)
  if (brouillon.format === 'texte') return [t.deroule.texte(max)]
  if (brouillon.format === 'long')
    return [t.deroule.long(duree(brouillon.duree_preparation_s ?? 120), max)]
  if (brouillon.format === 'standard') return [t.deroule.standard(max)]
  return []
}
