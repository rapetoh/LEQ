import { describe, expect, it } from 'vitest'
import {
  aujourdhui,
  consignesAnnonce,
  consignesAtelier,
  consignesRecompense,
  lireAnnonce,
  lireAtelier,
  lireRecompense,
} from './dicter.js'

// What comes back from the model fills a form Rebecca saves herself: set in French typography,
// held to the lengths the app shows, and never carrying a date, a link or a price that does not
// read as one.

describe('lireAnnonce', () => {
  it('sets the title and the message in French typography, without a final period', () => {
    expect(
      lireAnnonce({
        titre: 'Rebecca ouvre un atelier à Lyon.',
        corps: 'Viens le 12 : douze places!',
      }),
    ).toEqual({ titre: 'Rebecca ouvre un atelier à Lyon', corps: 'Viens le 12 : douze places.' })
  })

  it('holds a title too long for the contract under its limit', () => {
    const { titre } = lireAnnonce({ titre: 'mot '.repeat(40), corps: 'Viens.' })
    expect(titre.length).toBeLessThanOrEqual(80)
  })

  it('answers empty fields for an answer that is not one', () => {
    expect(lireAnnonce(null)).toEqual({ titre: '', corps: '' })
  })
})

describe('lireAtelier', () => {
  const brut = {
    titre: 'Parler devant un petit groupe.',
    date: '2026-12-04',
    heure: '19:00',
    en_ligne: false,
    lieu: 'Lyon',
    places: 12,
    description: 'Deux heures en petit groupe. Tu repars avec ton ouverture.',
    lien: 'https://exemple.fr/reserver',
  }

  it('keeps a workshop as she said it', () => {
    expect(lireAtelier(brut)).toEqual({ ...brut, titre: 'Parler devant un petit groupe' })
  })

  it('drops a date, an hour, a number of places or a link that does not read as one', () => {
    expect(
      lireAtelier({ ...brut, date: 'jeudi', heure: '7 h', places: 0, lien: 'sur mon site' }),
    ).toMatchObject({ date: '', heure: '', places: null, lien: null })
  })

  it('gives no place to an online workshop', () => {
    expect(lireAtelier({ ...brut, en_ligne: true, lieu: 'Zoom' })).toMatchObject({
      en_ligne: true,
      lieu: '',
    })
  })
})

describe('lireRecompense', () => {
  it('keeps the cost and the cap she gave', () => {
    expect(
      lireRecompense({
        titre: 'La masterclass',
        type: 'contenu',
        sous_titre: 'Vidéo de Rebecca, 40 min',
        description: '',
        cout_points: 1000,
        plafond_par_mois: null,
      }),
    ).toEqual({
      titre: 'La masterclass',
      type: 'contenu',
      sous_titre: 'Vidéo de Rebecca, 40 min',
      description: '',
      cout_points: 1000,
      plafond_par_mois: null,
    })
  })

  it('gives a distinction neither cost nor cap, and an unknown type the first one', () => {
    expect(
      lireRecompense({
        titre: 'Une heure',
        type: 'distinction',
        cout_points: 500,
        plafond_par_mois: 1,
      }),
    ).toMatchObject({ type: 'distinction', cout_points: null, plafond_par_mois: null })
    expect(lireRecompense({ titre: 'X', type: 'cadeau' }).type).toBe('contenu')
  })
})

describe('consignes', () => {
  it('give the announcement the workshops to come, and the form being corrected', () => {
    const texte = consignesAnnonce(
      [
        {
          titre: 'Le pitch',
          date_debut: '2026-12-04T18:00:00.000Z',
          lieu: 'Lyon',
          en_ligne: false,
          places: 12,
        },
      ],
      { titre: 'Atelier', corps: 'Viens.' },
    )
    expect(texte).toContain('« Le pitch », vendredi 4 décembre à 19:00, Lyon, 12 places')
    expect(texte).toContain('"titre":"Atelier"')
  })

  it('date the workshop from today in Paris', () => {
    const jour = aujourdhui(new Date('2026-11-14T23:30:00.000Z'))
    expect(jour).toBe('dimanche 15 novembre 2026 (2026-11-15)')
    expect(consignesAtelier(jour, null)).toContain("Aujourd'hui : dimanche 15 novembre 2026")
  })

  it('show the reward the shop as it stands, and never ask the model for a price', () => {
    const texte = consignesRecompense(
      [{ titre: 'La masterclass', type: 'contenu', cout_points: 1000 }],
      null,
    )
    expect(texte).toContain('« La masterclass » (contenu, 1000 points)')
    expect(texte).toContain("Ne propose jamais un prix qu'elle n'a pas dit")
  })
})
