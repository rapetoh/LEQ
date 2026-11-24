import { describe, expect, it } from 'vitest'
import type { Activite, Lieu } from '@leq/domaine'

import {
  avecFiche,
  avecLieu,
  basculerCompetence,
  cleActivite,
  ficheDepuisSaisie,
  ficheEnCours,
  grouperJeux,
  nombresScenes,
  ordreSuivant,
  saisieDepuisActivite,
  saisieVierge,
  scenesDe,
  validerActivite,
  type SaisieActivite,
} from './activites'

// The games of La Ville in the admin: their scenes counted, listed by place, and the form that
// creates or changes one.

const lieu = (cle: string, nom: string, ordre: number): Lieu => ({
  cle,
  nom,
  description: '',
  contexte: 'public',
  carriere: null,
  hote: null,
  bloc: null,
  reglages: null,
  ouverture: { genre: 'toujours' },
  porte: false,
  ordre,
  provisoire: true,
  actif: true,
})

const jeu = (id: string, cle: string, titre: string, lieu: string, ordre: number): Activite => ({
  id,
  cle,
  lieu,
  titre,
  description: `Joue à ${titre}.`,
  mecanique: 'dialoguer',
  competences: ['Tenue'],
  ordre,
  provisoire: true,
  actif: true,
})

const LIEUX = [
  lieu('tribunal', 'Tribunal', 1),
  lieu('marche', 'Marché', 6),
  lieu('cafe', 'Café', 2),
]
const JEUX = [
  jeu('a1', 'criee', 'La criée', 'marche', 1),
  jeu('a2', 'marchander', 'Marchander', 'marche', 2),
  jeu('a3', 'plaider', 'Plaider', 'tribunal', 1),
  jeu('a4', 'egare', 'Égaré', 'disparu', 1),
]

describe('the scenes of each game', () => {
  it('counts the public scenes and every scene apart', () => {
    const n = nombresScenes([
      { activite_id: 'a1', proprietaire_id: null },
      { activite_id: 'a1', proprietaire_id: null },
      { activite_id: 'a2', proprietaire_id: 'u1' },
    ])
    expect(scenesDe(n, 'a1')).toEqual({ publiques: 2, total: 2 })
    expect(scenesDe(n, 'a2')).toEqual({ publiques: 0, total: 1 })
    expect(scenesDe(n, 'a3')).toEqual({ publiques: 0, total: 0 })
  })
})

describe('the list of games', () => {
  it('groups by place in the order of the city, an empty place included, the lost ones last', () => {
    const groupes = grouperJeux(JEUX, LIEUX, '')
    expect(groupes.map((g) => g.cle)).toEqual(['tribunal', 'cafe', 'marche', ''])
    expect(groupes[1]?.jeux).toEqual([])
    expect(groupes[2]?.jeux.map((j) => j.cle)).toEqual(['criee', 'marchander'])
  })

  it('keeps the games a search finds, accents aside, and only their places', () => {
    const groupes = grouperJeux(JEUX, LIEUX, 'egare')
    expect(groupes.map((g) => g.cle)).toEqual([''])
    expect(grouperJeux(JEUX, LIEUX, 'joue marchander').map((g) => g.cle)).toEqual(['marche'])
  })
})

describe('the form of a game', () => {
  const valide: SaisieActivite = {
    lieu: 'marche',
    mecanique: 'dialoguer',
    titre: ' Le tapis. ',
    description: "Négocie le prix d'un tapis : Mamadou en veut 300 € !",
    competences: ['Présence', 'Tenue'],
    ordre: '3',
    actif: true,
  }

  it('puts a new game after the last game of its place', () => {
    expect(ordreSuivant(JEUX, 'marche')).toBe(3)
    expect(ordreSuivant(JEUX, 'cafe')).toBe(1)
    expect(saisieVierge(JEUX).ordre).toBe('')
    expect(saisieVierge(JEUX, 'marche')).toMatchObject({ lieu: 'marche', ordre: '3', actif: true })
  })

  it('moves the position with the place, unless she typed her own', () => {
    const marche = saisieVierge(JEUX, 'marche')
    expect(avecLieu(marche, 'tribunal', JEUX, true).ordre).toBe('2')
    expect(avecLieu({ ...marche, ordre: '9' }, 'tribunal', JEUX, true).ordre).toBe('9')
    expect(avecLieu(saisieVierge(JEUX), 'cafe', JEUX, true).ordre).toBe('1')
    const existant = saisieDepuisActivite(JEUX[0]!)
    expect(avecLieu(existant, 'tribunal', JEUX, false)).toEqual({ ...existant, lieu: 'tribunal' })
  })

  it('takes her words whole, her switch kept, the skills in the order of the list', () => {
    const fiche = {
      lieu: 'cafe',
      mecanique: 'reflexe' as const,
      titre: 'Du tac au tac',
      description: 'Trouve la relance à temps.',
      competences: ['Tenue' as const, 'Démarrage' as const],
    }
    const apres = avecFiche({ ...saisieVierge(JEUX), actif: false }, fiche, JEUX, true)
    expect(apres).toEqual({
      ...fiche,
      competences: ['Démarrage', 'Tenue'],
      ordre: '1',
      actif: false,
    })
  })

  it('sends what was saved for a field she emptied', () => {
    const vide = { ...saisieDepuisActivite(JEUX[1]!), titre: ' ', competences: [] }
    expect(ficheDepuisSaisie(vide, JEUX[1]!)).toEqual({
      lieu: 'marche',
      mecanique: 'dialoguer',
      titre: 'Marchander',
      description: 'Joue à Marchander.',
      competences: ['Tenue'],
    })
  })

  it('describes a new game from nothing until it has a place, a type and a title', () => {
    const vierge = saisieVierge(JEUX, 'marche')
    expect(ficheEnCours(vierge)).toBeNull()
    expect(ficheEnCours({ ...vierge, mecanique: 'tri', titre: 'Range' })).toEqual({
      lieu: 'marche',
      mecanique: 'tri',
      titre: 'Range',
      description: '',
      competences: [],
    })
  })

  it('ticks and unticks a skill, in the order of the list', () => {
    expect(basculerCompetence(['Tenue'], 'Démarrage')).toEqual(['Démarrage', 'Tenue'])
    expect(basculerCompetence(['Démarrage', 'Tenue'], 'Tenue')).toEqual(['Démarrage'])
  })

  it('accepts a whole game, in the city typography, without the final period of a title', () => {
    const lu = validerActivite(valide, ['marche'])
    expect(lu).toEqual({
      ok: true,
      valeur: {
        lieu: 'marche',
        mecanique: 'dialoguer',
        titre: 'Le tapis',
        description: "Négocie le prix d'un tapis : Mamadou en veut 300 € !",
        competences: ['Présence', 'Tenue'],
        ordre: 3,
        actif: true,
      },
    })
  })

  it('says what is missing: place, type, texts, a skill, a whole position', () => {
    const lu = validerActivite(
      {
        lieu: 'disparu',
        mecanique: '',
        titre: '',
        description: 'x'.repeat(81),
        competences: [],
        ordre: '2,5',
        actif: true,
      },
      ['marche'],
    )
    expect(lu).toEqual({
      ok: false,
      erreurs: {
        lieu: 'lieu',
        mecanique: 'mecanique',
        titre: 'requis',
        description: 'long',
        competences: 'competences',
        ordre: 'entier',
      },
    })
    expect(validerActivite({ ...valide, titre: 'Le tapis \u2014 vite' }, ['marche'])).toMatchObject(
      {
        ok: false,
        erreurs: { titre: 'tiret' },
      },
    )
  })

  it('makes a key from the title that no other game holds', () => {
    expect(cleActivite("L'échauffement du matin", [])).toBe('l_echauffement_du_matin')
    expect(cleActivite('Marchander', ['marchander'])).toBe('marchander_2')
    expect(cleActivite('!!!', [])).toBe('jeu')
  })
})
