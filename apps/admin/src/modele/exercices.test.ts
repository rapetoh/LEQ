import type { Defi, Exercice } from '@leq/domaine'
import { describe, expect, it } from 'vitest'
import { competencesConnues, filtrerGroupes, grouperParCompetence, sansExercice } from './exercices'

// The page reads the link the way the app does: an exercise answers a défi when their compétence
// is the same word, and only an active exercise is ever offered.

const defi = (id: string, competence: string, ordre_acte: number, ordre: number, actif = true) =>
  ({ id, titre: id, competence, ordre_acte, ordre, actif }) as Defi

const exercice = (id: string, competence: string, actif = true) =>
  ({ id, titre: id, competence, actif }) as Exercice

describe('grouperParCompetence', () => {
  it('follows the path, then lists compétences no active défi trains', () => {
    const groupes = grouperParCompetence(
      [
        defi('silence', 'Silences', 2, 1),
        defi('bonjour', 'Démarrage', 1, 1),
        defi('rythme', 'Débit', 1, 2),
        defi('ancien', 'Voix', 1, 3, false),
      ],
      [exercice('lent', 'Débit'), exercice('regard', 'Regard'), exercice('voix', 'Voix')],
    )
    expect(groupes.map((g) => g.competence)).toEqual([
      'Démarrage',
      'Débit',
      'Silences',
      'Regard',
      'Voix',
    ])
    expect(groupes[1]?.exercices.map((e) => e.id)).toEqual(['lent'])
    expect(groupes[4]?.defis).toEqual([])
  })

  it('puts the active exercises first', () => {
    const [groupe] = grouperParCompetence(
      [defi('rythme', 'Débit', 1, 1)],
      [exercice('a', 'Débit', false), exercice('b', 'Débit')],
    )
    expect(groupe?.exercices.map((e) => e.id)).toEqual(['b', 'a'])
  })
})

describe('sansExercice', () => {
  it('flags défis that two failures lead back to with no active exercise', () => {
    const [vide, inactif, couvert, orphelin] = grouperParCompetence(
      [defi('a', 'Voix', 1, 1), defi('b', 'Tenue', 1, 2), defi('c', 'Débit', 1, 3)],
      [exercice('x', 'Tenue', false), exercice('y', 'Débit'), exercice('z', 'Regard')],
    )
    expect(sansExercice(vide!)).toBe(true)
    expect(sansExercice(inactif!)).toBe(true)
    expect(sansExercice(couvert!)).toBe(false)
    expect(sansExercice(orphelin!)).toBe(false)
  })
})

describe('competencesConnues', () => {
  it('lists each compétence once, in French alphabetical order', () => {
    expect(
      competencesConnues(
        [{ competence: 'Voix' }, { competence: 'Débit' }],
        [{ competence: 'Débit' }, { competence: 'Articulation' }],
      ),
    ).toEqual(['Articulation', 'Débit', 'Voix'])
  })
})

describe('filtrerGroupes', () => {
  const groupes = grouperParCompetence(
    [defi('bonjour', 'Démarrage', 1, 1), defi('rythme', 'Débit', 1, 2)],
    [{ ...exercice('Trois phrases lentes', 'Débit'), consigne: 'Marque chaque virgule.' }],
  )

  it('keeps the gaps, or the covered ones, or all', () => {
    expect(filtrerGroupes(groupes, 'manque', '').map((g) => g.competence)).toEqual(['Démarrage'])
    expect(filtrerGroupes(groupes, 'couvert', '').map((g) => g.competence)).toEqual(['Débit'])
    expect(filtrerGroupes(groupes, 'tout', '')).toHaveLength(2)
  })

  it('finds a word in a compétence, an exercise or a défi, whatever its case', () => {
    expect(filtrerGroupes(groupes, 'tout', 'VIRGULE').map((g) => g.competence)).toEqual(['Débit'])
    expect(filtrerGroupes(groupes, 'tout', 'bonjour').map((g) => g.competence)).toEqual([
      'Démarrage',
    ])
    expect(filtrerGroupes(groupes, 'manque', 'virgule')).toEqual([])
  })
})
