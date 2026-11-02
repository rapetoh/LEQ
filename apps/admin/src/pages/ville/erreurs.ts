import { fr } from '../../fr'
import type { ErreurLieu, ErreurTexte } from '../../modele/ville'

/** What a field's error says, from the code the model of the form gives. */
export function messageErreur(
  erreur: { code: ErreurTexte | ErreurLieu; max: number | null } | undefined,
): string | null {
  if (!erreur) return null
  const e = fr.ville.erreurs
  switch (erreur.code) {
    case 'requis':
      return e.requis
    case 'long':
      return erreur.max === null ? null : e.long(erreur.max)
    case 'tiret':
      return e.tiret
    case 'entier':
      return e.entier
    case 'victoires':
      return e.victoires
    case 'carriere':
      return e.carriere
  }
}
