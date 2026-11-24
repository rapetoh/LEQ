/**
 * The skills of La Ville as a person sees them grow (2026-11-24). A skill's points are the
 * distinct scenes won with it, each worth the best difficulty won on it (Facile 1 to Expert 4),
 * read back from the ledger by `ma_ville()`; the level is read from the points here, so the
 * result sheet, Progrès and the home screen say the same thing.
 */
import { COMPETENCES_VILLE, type CompetenceVille } from './ville.js'

/** The points each level starts at: level 2 after four Facile wins, level 10 at 200. */
export const PALIERS_COMPETENCE = [0, 4, 10, 20, 35, 55, 80, 110, 150, 200] as const

export type NiveauCompetence = {
  niveau: number
  points: number
  /** The points of the next level, null at the last one. */
  prochain: number | null
  /** How far the person is from this level to the next, from 0 to 1 (1 at the last level). */
  part: number
}

export function niveauCompetence(points: number): NiveauCompetence {
  const p = Math.max(0, Math.floor(points))
  let i = 0
  while (i + 1 < PALIERS_COMPETENCE.length && p >= PALIERS_COMPETENCE[i + 1]!) i += 1
  const depuis = PALIERS_COMPETENCE[i]!
  const prochain = PALIERS_COMPETENCE[i + 1] ?? null
  return {
    niveau: i + 1,
    points: p,
    prochain,
    part: prochain === null ? 1 : (p - depuis) / (prochain - depuis),
  }
}

export type PointsCompetence = { competence: string; points: number; scenes: number }

/** Every skill of the list with its points (0 when none was won yet), strongest first. */
export function toutesLesCompetences(
  lues: readonly PointsCompetence[],
): Array<{ competence: CompetenceVille; points: number; scenes: number }> {
  const par = new Map(lues.map((c) => [c.competence, c]))
  return COMPETENCES_VILLE.map((competence) => ({
    competence,
    points: par.get(competence)?.points ?? 0,
    scenes: par.get(competence)?.scenes ?? 0,
  })).sort(
    (a, b) =>
      b.points - a.points ||
      COMPETENCES_VILLE.indexOf(a.competence) - COMPETENCES_VILLE.indexOf(b.competence),
  )
}

export type GainCompetence = {
  competence: string
  /** Points this play adds: a first win at a difficulty above the best one won before. */
  gain: number
  avant: NiveauCompetence
  apres: NiveauCompetence
}

/**
 * What a play gives each skill of its activity. A win at a difficulty above the best one won on
 * the scene adds the difference; a loss, or a win at a difficulty already won, adds nothing.
 */
export function gainsCompetences(entree: {
  competences: readonly string[]
  gagnee: boolean
  rang: number
  meilleurAvant: number | null
  points: readonly PointsCompetence[]
}): GainCompetence[] {
  const gain = entree.gagnee ? Math.max(0, entree.rang - (entree.meilleurAvant ?? 0)) : 0
  const par = new Map(entree.points.map((c) => [c.competence, c.points]))
  return entree.competences.map((competence) => {
    const avant = par.get(competence) ?? 0
    return {
      competence,
      gain,
      avant: niveauCompetence(avant),
      apres: niveauCompetence(avant + gain),
    }
  })
}
