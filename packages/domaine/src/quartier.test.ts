import { describe, expect, it } from 'vitest'

import { DuelVueSchema, lireRefusArene } from './arene.js'
import { ChargeNotifierDuelSchema, EVENEMENTS_DUEL } from './jobs.js'
import { messageDuelDefie } from './notifications.js'
import { MiseAJourProfilSchema } from './profil.js'
import {
  adresseDe,
  DetailSignalementSchema,
  lireRefusQuartier,
  lireVoisinsVille,
  rueEtNumero,
  RUES_QUARTIER,
  SignalementSchema,
  VOISINS_PAR_VILLE,
} from './quartier.js'

const BRUNO = 'b0000000-0000-4000-8000-00000000000b'
const ALICE = 'a0000000-0000-4000-8000-00000000000a'
const DUEL = '3f7b7d2e-4c8a-4d7e-9a3f-1e2d3c4b5a69'

/** A house as Postgres renders it in jsonb. */
const maison = {
  id: BRUNO,
  prenom: null,
  adresse: 14,
  apparence: { peau: '#8d5524', cheveux: { style: 'court', couleur: '#2b1b0e' }, tenue: 'pull' },
  accord: 'il',
  carriere: { cle: 'avocat', rang: 2 },
  victoires: 3,
  competences: [
    { competence: 'Structure', points: 4 },
    { competence: 'Clarté', points: 2 },
  ],
  recentes: [
    {
      scenario_id: '0b9a1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d',
      titre: 'Le coq de Mme Fontaine',
      lieu: 'tribunal',
      rang: 2,
      joue_le: '2026-11-27T10:00:00.123456+00:00',
    },
  ],
  duel_en_cours: null,
}

describe('the address', () => {
  it('reads the same street and number for everyone, from the address alone', () => {
    expect(rueEtNumero(1)).toEqual({ rue: 0, numero: 2 })
    expect(rueEtNumero(12)).toEqual({ rue: 11, numero: 2 })
    expect(rueEtNumero(13)).toEqual({ rue: 0, numero: 4 })
    expect(rueEtNumero(26)).toEqual({ rue: 1, numero: 6 })
  })

  it('names the street the same way on the phone and in the admin', () => {
    expect(adresseDe(1)).toEqual({ numero: 2, rue: 'rue des Tilleuls' })
    expect(adresseDe(14)).toEqual({ numero: 4, rue: 'rue Victor-Hugo' })
    expect(adresseDe(24)).toEqual({ numero: 4, rue: 'rue de la Gare' })
    expect(new Set(RUES_QUARTIER).size).toBe(12)
  })

  it('is never chosen by the person', () => {
    expect(MiseAJourProfilSchema.parse({ adresse: 3, visible_en_ville: false })).toEqual({
      visible_en_ville: false,
    })
  })
})

describe('voisins_ville', () => {
  it('reads a house as the database answers it', () => {
    const [lue] = lireVoisinsVille([maison])
    expect(lue?.id).toBe(BRUNO)
    expect(lue?.prenom).toBeNull()
    expect(lue?.recentes[0]?.joue_le).toBe('2026-11-27T10:00:00.123456+00:00')
  })

  it('leaves out a house it cannot draw, never the whole neighbourhood', () => {
    const cassee = { ...maison, id: ALICE, apparence: { peau: '#000' } }
    expect(lireVoisinsVille([cassee, maison]).map((v) => v.id)).toEqual([BRUNO])
    expect(lireVoisinsVille(null)).toEqual([])
    expect(lireVoisinsVille({ id: BRUNO })).toEqual([])
  })

  it('holds a neighbourhood, not a directory', () => {
    expect(VOISINS_PAR_VILLE).toBe(24)
  })
})

describe('a duel from a house', () => {
  it('is an event of its own, pushed with the duel to open', () => {
    expect(EVENEMENTS_DUEL).toContain('defie')
    expect(
      ChargeNotifierDuelSchema.parse({ duel_id: DUEL, evenement: 'defie', acteur_id: ALICE }),
    ).toEqual({ duel_id: DUEL, evenement: 'defie', acteur_id: ALICE })
  })

  it('names the challenger, or says they come from the city', () => {
    expect(messageDuelDefie('Alice').titre).toBe('Alice te défie')
    expect(messageDuelDefie(null).titre).toBe("Quelqu'un de la ville te défie")
    expect(messageDuelDefie('Alice').corps).not.toContain('«')
  })

  it('is read with the house of the other side, and no link', () => {
    const vue = DuelVueSchema.parse({
      id: DUEL,
      sujet: 'Le silence est-il une réponse ?',
      statut: 'ouvert',
      verdict: null,
      echeance: '2026-11-29T10:00:00+00:00',
      cree_le: '2026-11-27T10:00:00+00:00',
      clos_le: null,
      duree_max_s: 90,
      origine: 'quartier',
      role: 'inviteur',
      jeton: null,
      adversaire: { prenom: null, avatar: null, id: BRUNO, adresse: 14 },
      moi: { a_parle: false },
      lui: { a_parle: false },
    })
    expect(vue.origine).toBe('quartier')
    expect(vue.adversaire).toEqual({ prenom: null, avatar: null, id: BRUNO, adresse: 14 })
  })

  it('leaves a duel by link read as it always was', () => {
    const vue = DuelVueSchema.parse({
      id: DUEL,
      sujet: 'Le talent existe-t-il ?',
      statut: 'ouvert',
      verdict: null,
      echeance: '2026-11-29T10:00:00+00:00',
      cree_le: '2026-11-27T10:00:00+00:00',
      clos_le: null,
      duree_max_s: 90,
      role: 'invite',
      adversaire: { prenom: 'Roch', avatar: null },
      moi: { a_parle: false },
      lui: { a_parle: true },
    })
    expect(vue.origine).toBe('lien')
    expect(vue.adversaire).toEqual({ prenom: 'Roch', avatar: null, id: null, adresse: null })
  })
})

describe('refusals', () => {
  it('reads the neighbourhood refusals from the error message', () => {
    expect(lireRefusQuartier('duel_en_cours')).toBe('duel_en_cours')
    expect(lireRefusQuartier('ERROR: hors_du_quartier')).toBe('hors_du_quartier')
    expect(lireRefusQuartier('deja_signale')).toBe('deja_signale')
    expect(lireRefusQuartier('duel_complet')).toBeNull()
  })

  it('never takes a neighbourhood refusal for an Arena one', () => {
    for (const refus of [
      'joueur_introuvable',
      'duel_en_cours',
      'signalement_sur_soi',
      'blocage_sur_soi',
    ]) {
      expect(lireRefusArene(refus)).toBeNull()
    }
  })
})

describe('signalements', () => {
  it('keeps a detail to 500 characters, trimmed', () => {
    expect(DetailSignalementSchema.parse('  Son prénom insulte quelqu’un.  ')).toBe(
      'Son prénom insulte quelqu’un.',
    )
    expect(DetailSignalementSchema.safeParse('x'.repeat(501)).success).toBe(false)
  })

  it('reads a report whose author has left', () => {
    const lu = SignalementSchema.parse({
      id: DUEL,
      auteur_id: null,
      cible_id: BRUNO,
      motif: 'harcelement',
      detail: null,
      statut: 'traite',
      traite_par: ALICE,
      traite_le: '2026-11-27T12:00:00+00:00',
      cree_le: '2026-11-27T10:00:00+00:00',
    })
    expect(lu.auteur_id).toBeNull()
  })
})
