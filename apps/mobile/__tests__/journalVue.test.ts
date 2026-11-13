import type { LigneJournal } from '@leq/domaine'

import {
  curseurApres,
  grouperParJour,
  libelleAccessible,
  puceIssue,
  routeLigne,
  sousTitreLigne,
  titreJour,
  titreLigne,
} from '@/services/journalVue'

const base: LigneJournal = {
  genre: 'defi',
  id: '10000000-0000-4000-8000-000000000002',
  quand: '2026-11-12T10:00:00.000000+00:00',
  titre: 'Le silence avant la chute',
  sous_titre: 'Poser sa voix',
  issue: 'reussie',
  tentative_id: '10000000-0000-4000-8000-000000000002',
  statut: 'retour_disponible',
  rang: null,
  mecanique: null,
  parlee: true,
  mots_par_minute: 138.4,
  bequilles: 2,
  duree_parole_s: 90,
}

describe('a row of the journal', () => {
  it('names a défi by its title, its act and its pace', () => {
    expect(titreLigne(base)).toBe('Le silence avant la chute')
    expect(sousTitreLigne(base)).toBe('Poser sa voix · 138 mots/min')
    expect(puceIssue(base.issue)).toEqual({ libelle: 'Réussi', ton: 'succes' })
  })

  it('names a scene by its place and its difficulty, or says it was played without a word', () => {
    const scene: LigneJournal = {
      ...base,
      genre: 'partie',
      titre: "L'affaire du coq",
      sous_titre: 'Tribunal',
      rang: 2,
      issue: 'gagnee',
      mots_par_minute: 128,
    }
    expect(sousTitreLigne(scene)).toBe('Tribunal · Moyen · 128 mots/min')
    expect(sousTitreLigne({ ...scene, parlee: false, mots_par_minute: null })).toBe(
      'Tribunal · Moyen · Sans parler',
    )
    expect(puceIssue(scene.issue)?.libelle).toBe('Gagné')
  })

  it('names the diagnostic, a duel by the other side, a debate by the time spoken', () => {
    expect(titreLigne({ ...base, genre: 'diagnostic', titre: null, sous_titre: null })).toBe(
      'Ta prise de départ',
    )
    expect(sousTitreLigne({ ...base, genre: 'duel', sous_titre: 'Bastien' })).toBe(
      'Contre Bastien · 138 mots/min',
    )
    expect(
      sousTitreLigne({ ...base, genre: 'duel', sous_titre: null, mots_par_minute: null }),
    ).toBe('Duel')
    expect(
      sousTitreLigne({ ...base, genre: 'debat', mots_par_minute: null, duree_parole_s: 245 }),
    ).toBe('Face-à-face · 4 min de parole')
  })

  it('shows no chip for a performance with no outcome', () => {
    expect(puceIssue(null)).toBeNull()
    expect(puceIssue('sans_verdict')?.libelle).toBe('Sans verdict')
    expect(puceIssue('echec')?.ton).toBe('neutre')
  })

  it('opens the feedback of each kind, and the failure screen of a failed analysis', () => {
    expect(routeLigne(base)).toBe(`/retour/${base.id}`)
    expect(routeLigne({ ...base, statut: 'abandon_technique' })).toBe(`/analyse/${base.id}`)
    expect(routeLigne({ ...base, genre: 'partie' })).toBe(`/ville/partie/${base.id}`)
    expect(routeLigne({ ...base, genre: 'debat' })).toBe(`/face-a-face/${base.id}/debrief`)
    expect(routeLigne({ ...base, genre: 'duel' })).toBe(`/duel/${base.id}`)
  })

  it('reads as one sentence to VoiceOver', () => {
    expect(libelleAccessible(base)).toBe(
      'Le silence avant la chute, Poser sa voix · 138 mots/min, Réussi',
    )
  })
})

describe('the days', () => {
  const maintenant = new Date(2026, 10, 12, 18, 0)

  it('says today and yesterday, then the weekday and the date', () => {
    expect(titreJour(new Date(2026, 10, 12, 8, 0), maintenant)).toBe("Aujourd'hui")
    expect(titreJour(new Date(2026, 10, 11, 23, 30), maintenant)).toBe('Hier')
    expect(titreJour(new Date(2026, 10, 9, 12, 0), maintenant)).toBe('Lundi 9 novembre')
    expect(titreJour(new Date(2025, 11, 3, 12, 0), maintenant)).toBe('3 décembre 2025')
  })

  it('groups the rows of one day under one title, in order', () => {
    const a = { ...base, id: 'a', quand: new Date(2026, 10, 12, 9, 0).toISOString() }
    const b = { ...base, id: 'b', quand: new Date(2026, 10, 12, 8, 0).toISOString() }
    const c = { ...base, id: 'c', quand: new Date(2026, 10, 10, 8, 0).toISOString() }
    const jours = grouperParJour([a, b, c], maintenant)
    expect(jours.map((j) => j.titre)).toEqual(["Aujourd'hui", 'Mardi 10 novembre'])
    expect(jours[0]?.lignes.map((l) => l.id)).toEqual(['a', 'b'])
  })
})

describe('the next page', () => {
  it('starts after the last row, to the microsecond, and stops on a short page', () => {
    expect(curseurApres([base], 1)).toEqual({ avant: base.quand, avantId: base.id })
    expect(curseurApres([base], 30)).toBeNull()
    expect(curseurApres([], 30)).toBeNull()
  })
})
