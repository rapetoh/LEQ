/**
 * The spoken scenes a tier gives a day (`formules.scenes_parlees_par_jour`, read through
 * `ma_ville().voix_haute`). A scene counts when it ends; a scene played without speaking never
 * counts. The server refuses the phrases of one scene too many by the same count.
 */
import type { MaVille } from './donnees'

/** The spoken scenes left today, or null when the tier sets no limit or the city is not read yet. */
export function scenesRestantes(voix: MaVille['voix_haute'] | null | undefined): number | null {
  if (!voix || voix.par_jour === 0) return null
  return Math.max(0, voix.par_jour - voix.jouees)
}

/**
 * The city as it stands once a spoken play is written, until the database's own count comes back
 * a moment later and replaces it: the next scene is refused before that, never after.
 */
export function compterSceneParlee(ville: MaVille | undefined): MaVille | undefined {
  if (!ville?.voix_haute) return ville
  return { ...ville, voix_haute: { ...ville.voix_haute, jouees: ville.voix_haute.jouees + 1 } }
}
