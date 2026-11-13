import { describe, expect, it } from 'vitest'

import {
  familleDuGenre,
  GENRES_JOURNAL,
  lireFamillesJournal,
  lireLignesJournal,
} from './journal.js'
import { ResumeProgresSchema } from './progres.js'

const ligne = {
  genre: 'partie',
  id: 'f0000000-0000-4000-8000-000000000001',
  quand: '2026-11-12T10:00:00.123456+00:00',
  titre: "L'affaire du coq",
  sous_titre: 'Tribunal',
  issue: 'gagnee',
  tentative_id: null,
  statut: null,
  rang: 2,
  mecanique: 'plaider',
  parlee: true,
  mots_par_minute: '128',
  bequilles: 2,
  duree_parole_s: '61',
}

describe('lireLignesJournal', () => {
  it('reads a page as PostgREST sends it, numerics as strings or numbers', () => {
    const [lue] = lireLignesJournal([ligne])
    expect(lue?.mots_par_minute).toBe(128)
    expect(lue?.duree_parole_s).toBe(61)
    // The keyset of the next page needs the instant to the microsecond, as the database wrote it.
    expect(lue?.quand).toBe('2026-11-12T10:00:00.123456+00:00')
  })

  it('leaves out a row of a kind this build does not know, never the page', () => {
    expect(lireLignesJournal([{ ...ligne, genre: 'concert' }, ligne])).toHaveLength(1)
    expect(lireLignesJournal(null)).toEqual([])
  })

  it('reads an outcome it does not know as none', () => {
    expect(lireLignesJournal([{ ...ligne, issue: 'podium' }])[0]?.issue).toBeNull()
  })
})

describe('the families of the chips', () => {
  it('puts every genre in a family', () => {
    for (const genre of GENRES_JOURNAL) expect(familleDuGenre(genre)).toBeTruthy()
    expect(familleDuGenre('duel')).toBe('arene')
    expect(familleDuGenre('jeu')).toBe('defis')
  })

  it('keeps the chip order and drops what it does not know', () => {
    expect(lireFamillesJournal(['debats', 'inconnue', 'ville'])).toEqual(['ville', 'debats'])
    expect(lireFamillesJournal(undefined)).toEqual([])
  })
})

describe('ResumeProgresSchema', () => {
  const semaine = ['06', '07', '08', '09', '10', '11', '12'].map((j) => ({
    jour: `2026-11-${j}`,
    actif: false,
  }))
  const serie = {
    aujourdhui: '2026-11-12',
    courante: 0,
    record: 0,
    semaines_gagnees: 0,
    derniere_journee: null,
    validee_aujourdhui: false,
    semaine,
    recuperation: {
      par_mois: 1,
      utilisees_ce_mois: 0,
      restantes: 1,
      jour_reparable: null,
      jour_a_couvrir: null,
    },
  }
  const avant = {
    serie,
    points: { solde: 0, cumul: 0, cette_semaine: 0, formule: 'gratuit' },
    mois: { prises: 0, duree_parole_s: 0, defis_releves: 0 },
    premiere: null,
    derniere: null,
    bequilles_semaines: [],
  }

  it('reads a summary from before the city was counted', () => {
    const lu = ResumeProgresSchema.safeParse(avant)
    expect(lu.success).toBe(true)
    expect(lu.data?.mois.parties).toBe(0)
    expect(lu.data?.ensemble).toBeNull()
    expect(lu.data?.debit_recent).toBeNull()
  })

  it('reads the city, the whole and the latest pace', () => {
    const lu = ResumeProgresSchema.parse({
      ...avant,
      mois: { ...avant.mois, parties: 3, scenes_gagnees: 1 },
      ensemble: { prises: 0, parties: 3, debats: 0 },
      debit_recent: { valeur: 128, quand: '2026-11-12T10:00:00+00:00' },
    })
    expect(lu.ensemble?.parties).toBe(3)
    expect(lu.debit_recent?.valeur).toBe(128)
  })
})
