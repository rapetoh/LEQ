// A house's address as a person reads it, « 14 rue des Tilleuls »: the street and the number
// from `adresseDe` (`@leq/domaine`, the same for the admin), the words from fr.ts. Apart from the
// neighbourhood's service so a duel's line can name a house without loading it.
import { adresseDe } from '@leq/domaine'

import { t } from '@/i18n/fr'

export function texteAdresse(adresse: number): string {
  const { numero, rue } = adresseDe(adresse)
  return t('ville.quartier.adresse', { numero: String(numero), rue })
}
