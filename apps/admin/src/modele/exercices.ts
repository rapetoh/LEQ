// The link between the défis and the exercises, read the way the app reads it: after two failures
// on a défi, the person is offered the active exercise whose compétence is the défi's, word for
// word. Pure, so the page and its tests share it.
import type { Defi, Exercice } from '@leq/domaine'

export type GroupeCompetence = {
  competence: string
  /** The active défis that train it, in path order. */
  defis: Defi[]
  /** Its exercises, active ones first. */
  exercices: Exercice[]
}

const ordreFr = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'base' })

/**
 * Every compétence a défi or an exercise names, in the order the path meets them; compétences
 * no active défi trains come last, alphabetically.
 */
export function grouperParCompetence(
  defis: readonly Defi[],
  exercices: readonly Exercice[],
): GroupeCompetence[] {
  const groupes = new Map<string, GroupeCompetence>()
  const groupe = (competence: string) => {
    let g = groupes.get(competence)
    if (!g) {
      g = { competence, defis: [], exercices: [] }
      groupes.set(competence, g)
    }
    return g
  }
  for (const defi of [...defis]
    .filter((d) => d.actif)
    .sort((a, b) => a.ordre_acte - b.ordre_acte || a.ordre - b.ordre)) {
    groupe(defi.competence).defis.push(defi)
  }
  const sansDefi = [...new Set(exercices.map((e) => e.competence))]
    .filter((c) => !groupes.has(c))
    .sort(ordreFr)
  for (const competence of sansDefi) groupe(competence)
  for (const exercice of [...exercices].sort(
    (a, b) => Number(b.actif) - Number(a.actif) || ordreFr(a.titre, b.titre),
  )) {
    groupe(exercice.competence).exercices.push(exercice)
  }
  return [...groupes.values()]
}

/** Défis are there and no active exercise answers them: two failures lead straight back. */
export function sansExercice(groupe: GroupeCompetence): boolean {
  return groupe.defis.length > 0 && !groupe.exercices.some((e) => e.actif)
}

/** The compétences to choose from, alphabetically: those of the défis and of the exercises. */
export function competencesConnues(
  defis: readonly Pick<Defi, 'competence'>[],
  exercices: readonly Pick<Exercice, 'competence'>[],
): string[] {
  return [...new Set([...defis, ...exercices].map((x) => x.competence))].sort(ordreFr)
}

export type FiltreExercices = 'tout' | 'manque' | 'couvert'

/**
 * The cards a filter and a search leave: the gaps alone, the covered alone, or all; a word finds
 * a compétence, an exercise (title or consigne) or a défi that leads to it.
 */
export function filtrerGroupes(
  groupes: readonly GroupeCompetence[],
  filtre: FiltreExercices,
  recherche: string,
): GroupeCompetence[] {
  const terme = recherche.trim().toLocaleLowerCase('fr-FR')
  return groupes.filter((g) => {
    if (filtre === 'manque' && !sansExercice(g)) return false
    if (filtre === 'couvert' && sansExercice(g)) return false
    if (terme === '') return true
    return [
      g.competence,
      ...g.exercices.flatMap((e) => [e.titre, e.consigne]),
      ...g.defis.map((d) => d.titre),
    ].some((texte) => texte.toLocaleLowerCase('fr-FR').includes(terme))
  })
}
