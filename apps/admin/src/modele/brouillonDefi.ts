// A challenge drafted from Rebecca's dictation, read as the regular form reads a challenge: the
// draft becomes a form entry, the form's own checks say whether it can be created, and what they
// refuse is named. Pure.
import type { BrouillonDefi, Defi, Jeu } from '@leq/domaine'
import {
  cleLibre,
  prochainOrdre,
  validerDefi,
  type DefiEditable,
  type FormatDefi,
  type SaisieDefi,
} from './defis'
import { problemesJeu, type ProblemeJeu } from './jeux'

/** The draft as the form holds it, ready to be checked, created, or opened for editing. */
export function saisieDepuisBrouillon(b: BrouillonDefi, defis: readonly Defi[]): SaisieDefi {
  const nombre = (v: number | null) => (v === null ? '' : String(v))
  const format: FormatDefi = b.format ?? 'standard'
  return {
    cle: b.titre
      ? cleLibre(
          b.titre,
          defis.map((d) => d.cle),
          'defi',
        )
      : '',
    ordre_acte: nombre(b.ordre_acte),
    ordre: b.ordre_acte === null ? '' : String(prochainOrdre(defis, b.ordre_acte)),
    format,
    titre: b.titre ?? '',
    consigne: b.consigne ?? '',
    focus: b.focus ?? '',
    plan: [],
    texte_a_lire: b.texte_a_lire ?? '',
    duree_lecture_s: nombre(b.duree_lecture_s),
    duree_preparation_s: nombre(b.duree_preparation_s),
    duree_max_s: nombre(b.duree_max_s),
    points: nombre(b.points),
    competence: b.competence ?? '',
    seuil_reussite: b.seuil_reussite === null ? '' : String(b.seuil_reussite).replace('.', ','),
    // What she checked and asked for is hers: it is not waiting for her version.
    provisoire: false,
    actif: true,
    obligatoire: true,
    jeu: format === 'jeu' ? ((b.jeu as Jeu | null) ?? null) : null,
  }
}

/** What still keeps the draft from being created, in the order the screen lists it. */
export type ManqueBrouillon =
  | {
      champ: 'format' | 'ordre_acte' | 'titre' | 'consigne' | 'competence' | 'texte_a_lire' | 'jeu'
    }
  | { champ: 'probleme_jeu'; probleme: ProblemeJeu }
  | { champ: 'autre' }

export type EtatBrouillon =
  { pret: true; valeur: DefiEditable; manques: [] } | { pret: false; manques: ManqueBrouillon[] }

export function etatBrouillon(b: BrouillonDefi, defis: readonly Defi[]): EtatBrouillon {
  const manques: ManqueBrouillon[] = []
  if (!b.format) manques.push({ champ: 'format' })
  if (b.ordre_acte === null) manques.push({ champ: 'ordre_acte' })
  if (!b.titre) manques.push({ champ: 'titre' })
  if (!b.consigne) manques.push({ champ: 'consigne' })
  if (!b.competence) manques.push({ champ: 'competence' })
  if (b.format === 'texte' && !b.texte_a_lire) manques.push({ champ: 'texte_a_lire' })
  if (b.format === 'jeu') {
    if (!b.jeu) manques.push({ champ: 'jeu' })
    else
      for (const probleme of problemesJeu(b.jeu as Jeu))
        manques.push({ champ: 'probleme_jeu', probleme })
  }
  if (manques.length > 0) return { pret: false, manques }
  const lu = validerDefi(saisieDepuisBrouillon(b, defis))
  return lu.ok
    ? { pret: true, valeur: lu.valeur, manques: [] }
    : { pret: false, manques: [{ champ: 'autre' }] }
}
