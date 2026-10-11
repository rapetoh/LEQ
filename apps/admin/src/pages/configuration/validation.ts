// Turns what Rebecca typed into a value of the row's type, or a French error, and back.
// A number is shown in the unit people use (days, seconds, %) and stored in the key's own unit;
// a list is typed as words separated by commas. Pure: covered by validation.test.ts.

import { validerValeurContrat } from '../../domaine'
import { fr } from '../../fr'
import type { TypeConfiguration } from '../../modele/configuration'
import { AFFICHAGE } from './sections'

export type Saisie = string | boolean

export type ResultatValidation = { ok: true; valeur: unknown } | { ok: false; erreur: string }

/** Rounds away the float dust of a unit conversion (2,2 s is 2200 ms, never 2200.0000000002). */
function arrondir(n: number): number {
  return Number(n.toFixed(6))
}

function formaterNombre(n: number): string {
  return String(arrondir(n)).replace('.', ',')
}

/** The text shown in the field for a stored value. */
export function texteDeValeur(cle: string, type: TypeConfiguration, valeur: unknown): Saisie {
  const affichage = AFFICHAGE[cle]
  switch (type) {
    case 'booleen':
      return valeur === true
    case 'nombre':
      return typeof valeur === 'number' ? formaterNombre(valeur * (affichage?.facteur ?? 1)) : ''
    case 'texte':
      return typeof valeur === 'string' ? valeur : ''
    case 'json':
      if (affichage?.liste && Array.isArray(valeur)) return valeur.join(', ')
      return JSON.stringify(valeur, null, 2)
  }
}

export function validerSaisie(
  cle: string,
  type: TypeConfiguration,
  saisie: Saisie,
): ResultatValidation {
  const affichage = AFFICHAGE[cle]
  let valeur: unknown
  switch (type) {
    case 'booleen':
      valeur = saisie === true
      break
    case 'nombre': {
      const texte = String(saisie).trim().replace(',', '.')
      if (texte === '') return { ok: false, erreur: fr.configuration.erreurs.vide }
      const nombre = Number(texte)
      if (!Number.isFinite(nombre)) return { ok: false, erreur: fr.configuration.erreurs.nombre }
      valeur = arrondir(nombre / (affichage?.facteur ?? 1))
      break
    }
    case 'texte': {
      const texte = String(saisie)
      if (texte.trim() === '' && cle !== 'lien_reservation_rebecca')
        return { ok: false, erreur: fr.configuration.erreurs.vide }
      valeur = texte.trim()
      break
    }
    case 'json': {
      const texte = String(saisie).trim()
      if (affichage?.liste) {
        const mots = texte
          .split(',')
          .map((mot) => mot.trim().toLowerCase())
          .filter((mot) => mot !== '')
        if (mots.length === 0) return { ok: false, erreur: fr.configuration.erreurs.liste }
        valeur = [...new Set(mots)]
        break
      }
      if (texte === '') return { ok: false, erreur: fr.configuration.erreurs.vide }
      try {
        valeur = JSON.parse(texte) as unknown
      } catch {
        return { ok: false, erreur: fr.configuration.erreurs.json }
      }
      break
    }
  }
  const erreurContrat = validerValeurContrat(cle, valeur)
  if (erreurContrat) return { ok: false, erreur: erreurContrat }
  return { ok: true, valeur }
}

/** True when the field differs from the stored value. */
export function estModifie(
  cle: string,
  type: TypeConfiguration,
  valeur: unknown,
  saisie: Saisie,
): boolean {
  const resultat = validerSaisie(cle, type, saisie)
  if (!resultat.ok) return String(saisie) !== String(texteDeValeur(cle, type, valeur))
  return JSON.stringify(resultat.valeur) !== JSON.stringify(valeur)
}
