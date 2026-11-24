import type { Rang } from '@leq/domaine'

import { t } from '@/i18n/fr'

/** A difficulty's name (Facile to Expert), apart from the scene's audio so any screen can read it. */
export function nomNiveau(rang: Rang): string {
  return t(`ville.niveaux.n${rang}`)
}
