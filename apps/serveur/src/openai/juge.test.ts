import type { Mesures } from '@leq/domaine'
import { describe, expect, it } from 'vitest'
import { lignesMesures, lireNoteDuel, noterPriseDuel } from './juge.js'

describe("la note de l'analyse d'une prise de duel", () => {
  it('lit la note et la tient entre 0 et 100', () => {
    expect(lireNoteDuel('{"note": 68}')).toBe(68)
    expect(lireNoteDuel('{"note": 67.6}')).toBe(68)
    expect(lireNoteDuel('{"note": 140}')).toBe(100)
    expect(lireNoteDuel('{"note": -3}')).toBe(0)
  })

  it("ne fabrique pas de note quand la réponse n'en a pas", () => {
    expect(lireNoteDuel('{}')).toBeNull()
    expect(lireNoteDuel('{"note": "soixante"}')).toBeNull()
    expect(lireNoteDuel('pas du json')).toBeNull()
    expect(lireNoteDuel(null)).toBeNull()
  })

  it('donne zéro à une prise où rien ne se dit, sans appeler personne', async () => {
    const note = await noterPriseDuel(
      { cle: 'jamais-appelee', base: 'http://127.0.0.1:9' },
      { sujet: 'Un sujet', transcription: { texte: '   ' }, mesures: {} as Mesures },
    )
    expect(note).toBe(0)
  })

  it('passe les mesures entendues et laisse de côté celles qui manquent', () => {
    const lignes = lignesMesures({
      duree_parole_s: 61.24,
      debit: { mots_par_minute: 142.3 },
      mots_bequilles: { par_minute: 1.25 },
      silences: { tenus_par_minute: 4, hesitations_par_minute: undefined },
    } as unknown as Mesures)
    expect(lignes).toContain('Durée de parole : 61.2 s')
    expect(lignes).toContain('Débit : 142.3 mots par minute')
    expect(lignes).toContain('Mots béquilles : 1.3 par minute')
    expect(lignes).toContain('Silences tenus : 4 par minute')
    expect(lignes).not.toContain('Hésitations')
  })
})
