// Pure model of Rebecca's path rules (docs/DATA-MODEL.md, `regles_parcours`): what the rule form
// holds, how it validates, and what the page needs to warn about. No I/O here.

import {
  BLOCAGES_ACCUEIL,
  CONTEXTES_ACCUEIL,
  MESURES_REGLE,
  OBJECTIFS_ACCUEIL,
  type ComparaisonRegle,
  type Defi,
  type EffetRegle,
  type MesureRegle,
  type ModeleActe,
  type QuestionRegle,
  type RegleParcours,
  type RegleParcoursEditable,
} from '@leq/domaine'
import type { Erreurs, ResultatValidation } from './defis'

export { MESURES_REGLE }
export type { ComparaisonRegle, EffetRegle, MesureRegle, QuestionRegle, RegleParcours }

/** The answers a question accepts, in the order the phone shows them. */
export const VALEURS_PAR_QUESTION: Readonly<Record<QuestionRegle, readonly string[]>> = {
  contexte: CONTEXTES_ACCUEIL,
  blocage: BLOCAGES_ACCUEIL,
  objectif: OBJECTIFS_ACCUEIL,
}

/**
 * A ratio is written as a percentage: Rebecca types 40 for « 40 % », the measure holds 0.4.
 */
const FACTEUR: Partial<Record<MesureRegle, number>> = { 'volume.ratio_chutes': 100 }

const enSaisie = (mesure: MesureRegle, valeur: number) => valeur * (FACTEUR[mesure] ?? 1)
const enMesure = (mesure: MesureRegle, valeur: number) => valeur / (FACTEUR[mesure] ?? 1)

/** A stored threshold as Rebecca reads it, in French notation. */
export function seuilLisible(mesure: MesureRegle, seuil: number): string {
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(
    enSaisie(mesure, seuil),
  )
}

/** What the rule form holds: the threshold as text, so a half-typed value never crashes. */
export type SaisieRegle = {
  defi_id: string
  source: 'reponse' | 'mesure'
  question: QuestionRegle
  valeur: string
  mesure: MesureRegle
  comparaison: ComparaisonRegle
  seuil: string
  effet: EffetRegle
  actif: boolean
}

export function saisieRegleVierge(defiId = ''): SaisieRegle {
  return {
    defi_id: defiId,
    source: 'reponse',
    question: 'blocage',
    valeur: BLOCAGES_ACCUEIL[0],
    mesure: 'debit.mots_par_minute',
    comparaison: 'au_dessus',
    seuil: '',
    effet: 'inclure',
    actif: true,
  }
}

export function saisieDepuisRegle(regle: RegleParcours): SaisieRegle {
  const vierge = saisieRegleVierge(regle.defi_id)
  return regle.source === 'reponse'
    ? {
        ...vierge,
        source: 'reponse',
        question: regle.question,
        valeur: regle.valeur,
        effet: regle.effet,
        actif: regle.actif,
      }
    : {
        ...vierge,
        source: 'mesure',
        mesure: regle.mesure,
        comparaison: regle.comparaison,
        seuil: String(enSaisie(regle.mesure, Number(regle.seuil))).replace('.', ','),
        effet: regle.effet,
        actif: regle.actif,
      }
}

export function validerRegle(saisie: SaisieRegle): ResultatValidation<RegleParcoursEditable> {
  const erreurs: Erreurs = {}
  if (saisie.defi_id === '') erreurs.defi_id = 'requis'

  if (saisie.source === 'reponse') {
    if (!VALEURS_PAR_QUESTION[saisie.question].includes(saisie.valeur)) erreurs.valeur = 'requis'
    if (Object.keys(erreurs).length > 0) return { ok: false, erreurs }
    return {
      ok: true,
      valeur: {
        defi_id: saisie.defi_id,
        source: 'reponse',
        question: saisie.question,
        valeur: saisie.valeur,
        mesure: null,
        comparaison: null,
        seuil: null,
        effet: saisie.effet,
        actif: saisie.actif,
      },
    }
  }

  const texte = saisie.seuil.trim().replace(',', '.')
  const seuil = Number(texte)
  if (texte === '') erreurs.seuil = 'requis'
  else if (!Number.isFinite(seuil)) erreurs.seuil = 'nombre'
  else if (seuil < 0) erreurs.seuil = 'positif'
  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs }
  return {
    ok: true,
    valeur: {
      defi_id: saisie.defi_id,
      source: 'mesure',
      question: null,
      valeur: null,
      mesure: saisie.mesure,
      comparaison: saisie.comparaison,
      seuil: enMesure(saisie.mesure, seuil),
      effet: saisie.effet,
      actif: saisie.actif,
    },
  }
}

/** The défis kept for rules that no active rule brings in: nobody will ever get them. */
export function defisJamaisAjoutes(
  defis: readonly Defi[],
  regles: readonly RegleParcours[],
): Defi[] {
  const vises = new Set(regles.filter((r) => r.actif).map((r) => r.defi_id))
  return defis.filter((d) => d.actif && !d.obligatoire && !vises.has(d.id))
}

/**
 * The acts with active défis but none for everyone. The path gives such an act whole to anyone
 * no rule picks a défi of it for, so the page says so where Rebecca sets the switches.
 */
export function actesSansDefiCommun(
  actes: readonly ModeleActe[],
  defis: readonly Defi[],
): ModeleActe[] {
  return actes.filter((acte) => {
    const actifs = defis.filter((d) => d.actif && d.ordre_acte === acte.ordre)
    return actifs.length > 0 && actifs.every((d) => !d.obligatoire)
  })
}

/** The measures the active rules read, in the order of the list: the preview asks only for those. */
export function mesuresUtilisees(regles: readonly RegleParcours[]): MesureRegle[] {
  const utilisees = new Set(
    regles.flatMap((r) => (r.actif && r.source === 'mesure' ? [r.mesure] : [])),
  )
  return MESURES_REGLE.filter((m) => utilisees.has(m))
}

/** Rules grouped by the défi they bring in, in the order of the bank. */
export function reglesParDefi(
  defis: readonly Defi[],
  regles: readonly RegleParcours[],
): { defi: Defi; regles: RegleParcours[] }[] {
  return [...defis]
    .sort((a, b) => a.ordre_acte - b.ordre_acte || a.ordre - b.ordre)
    .map((defi) => ({ defi, regles: regles.filter((r) => r.defi_id === defi.id) }))
    .filter((groupe) => groupe.regles.length > 0)
}

/** The preview's measures as the database reads them: `{"debit": {"mots_par_minute": 180}}`. */
export function mesuresEnJson(
  valeurs: Partial<Record<MesureRegle, string>>,
): Record<string, unknown> | null {
  const racine: Record<string, unknown> = {}
  let une = false
  for (const [chemin, texte] of Object.entries(valeurs)) {
    const propre = (texte ?? '').trim().replace(',', '.')
    if (propre === '' || !Number.isFinite(Number(propre))) continue
    une = true
    const morceaux = chemin.split('.')
    let noeud = racine
    for (const morceau of morceaux.slice(0, -1)) {
      noeud[morceau] ??= {}
      noeud = noeud[morceau] as Record<string, unknown>
    }
    noeud[morceaux[morceaux.length - 1]!] = enMesure(chemin as MesureRegle, Number(propre))
  }
  return une ? racine : null
}

/** True when an identical rule is already saved: the dictation then shows it as already there. */
export function regleExisteDeja(
  regle: RegleParcoursEditable,
  regles: readonly RegleParcours[],
): boolean {
  return regles.some(
    (r) =>
      r.defi_id === regle.defi_id &&
      r.source === regle.source &&
      r.effet === regle.effet &&
      r.question === regle.question &&
      r.valeur === regle.valeur &&
      r.mesure === regle.mesure &&
      r.comparaison === regle.comparaison &&
      (r.seuil === null ? regle.seuil === null : Number(r.seuil) === regle.seuil),
  )
}
