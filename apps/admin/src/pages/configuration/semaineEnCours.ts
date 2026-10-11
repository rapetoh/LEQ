import type { SujetArene } from '@leq/domaine'

/** The week running now: opened and not closed. The latest opened, should two ever overlap. */
export function semaineEnCours(sujets: readonly SujetArene[]): SujetArene | null {
  return (
    [...sujets]
      .filter((s) => s.actif && s.actif_le !== null && s.ferme_le === null)
      .sort((a, b) => (b.actif_le ?? '').localeCompare(a.actif_le ?? ''))[0] ?? null
  )
}
