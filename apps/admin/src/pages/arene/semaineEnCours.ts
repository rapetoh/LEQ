import type { SujetArene } from '@leq/domaine'

import { etatSujet } from '../../modele/sujets'

/** The week running now: opened and not closed. The latest opened, should two ever overlap. */
export function semaineEnCours(sujets: readonly SujetArene[]): SujetArene | null {
  return (
    [...sujets]
      .filter((s) => s.actif && s.actif_le !== null && s.ferme_le === null)
      .sort((a, b) => (b.actif_le ?? '').localeCompare(a.actif_le ?? ''))[0] ?? null
  )
}

/** The day of the week the Arena card shows (« Jour 3 sur 7 »), counted as the app counts it. */
export function jourDeLaSemaine(
  actifLe: string | null,
  jours: number,
  maintenant: Date = new Date(),
): number {
  if (!actifLe) return 1
  const debut = Date.parse(actifLe)
  if (!Number.isFinite(debut)) return 1
  const passes = Math.floor((maintenant.getTime() - debut) / 86_400_000)
  return Math.min(Math.max(passes + 1, 1), jours)
}

/**
 * The week whose card the rules preview draws: the week running now if it has a prize, or else
 * the next week with a prize, so the badge is seen next to the rules it depends on. Without any
 * prize, the week running now, drawn without a badge.
 */
export function semaineAMontrer(
  sujets: readonly SujetArene[],
  maintenant: Date = new Date(),
): { sujet: SujetArene; enCours: boolean } | null {
  const courante = semaineEnCours(sujets)
  if (courante?.prix) return { sujet: courante, enCours: true }
  const prochaine = [...sujets]
    .filter((s) => s.prix && etatSujet(s, maintenant) === 'a_venir')
    .sort((a, b) => {
      if (a.prevu_le && b.prevu_le && a.prevu_le !== b.prevu_le) {
        return a.prevu_le < b.prevu_le ? -1 : 1
      }
      if (a.prevu_le && !b.prevu_le) return -1
      if (!a.prevu_le && b.prevu_le) return 1
      return a.ordre - b.ordre
    })[0]
  if (prochaine) return { sujet: prochaine, enCours: false }
  return courante ? { sujet: courante, enCours: true } : null
}
