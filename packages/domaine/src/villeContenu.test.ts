import { describe, expect, it } from 'vitest'

import { ScenarioSchema } from './ville.js'
import {
  FicheActiviteSchema,
  longueursDepassees,
  PLACES_DECORS,
  pourquoiCouperAReprendre,
  typographierVille,
  typographieVille,
} from './villeContenu.js'

describe('typographieVille', () => {
  it('puts the French spaces in, including before a unit followed by punctuation', () => {
    expect(typographieVille('Il demande 10 000 €, tu as 150 €. Prêt ? « Oui » : allons-y !')).toBe(
      'Il demande 10 000 €, tu as 150 €. Prêt ? « Oui » : allons-y !',
    )
  })

  it('is stable when applied twice, and leaves a dash for the checks to refuse', () => {
    const une = typographieVille('À 6 h 30 — 62 dB ?')
    expect(typographieVille(une)).toBe(une)
    expect(une).toContain('—')
  })

  it('leaves keys and codes alone', () => {
    expect(typographierVille({ cle: 'a ?', texte: 'b ?' })).toEqual({
      cle: 'a ?',
      texte: 'b ?',
    })
  })
})

describe('longueursDepassees', () => {
  it('names each field longer than the phone shows', () => {
    const scenario = ScenarioSchema.parse({
      version: 1,
      accroche: 'x'.repeat(91),
      situation: 'Une situation.',
      decor: { cle: 'parc', distribution: [{ personnage: 'toi', place: 'orateur' }] },
      etapes: [
        {
          mecanique: 'tenir',
          consigne: 'Retiens les passants.',
          sujet: 'Les bancs du parc',
          duree_s: 60,
          objectif: 0.5,
          conseil: 'y'.repeat(121),
        },
      ],
    })
    expect(longueursDepassees('Le banc', scenario)).toEqual([
      { chemin: 'accroche', champ: 'accroche', etape: null, longueur: 91, max: 90 },
      { chemin: 'etapes.0.conseil', champ: 'conseil', etape: 0, longueur: 121, max: 120 },
    ])
  })
})

describe('the reasons of « Va à l’essentiel »', () => {
  const scenario = (segments: { texte: string; superflu: boolean; pourquoi?: string }[]) =>
    ScenarioSchema.parse({
      version: 1,
      accroche: 'Le miel du marché.',
      situation: 'Tu vends ton miel.',
      decor: { cle: 'marche', distribution: [{ personnage: 'toi', place: 'vendeur' }] },
      etapes: [
        {
          mecanique: 'couper',
          consigne: 'Touche ce que ton boniment peut perdre.',
          passages: [{ segments, explication: 'Les précautions font douter.' }],
        },
      ],
    })

  it('finds a superfluous piece without its reason, and a needed one with a reason', () => {
    const s = scenario([
      { texte: 'Bonjour,', superflu: false, pourquoi: 'Rien.' },
      { texte: 'alors, euh,', superflu: true },
      { texte: 'ce miel est à 9 €.', superflu: false },
    ])
    expect(pourquoiCouperAReprendre(s)).toEqual([
      { chemin: 'etapes.0.passages.0.segments.0.pourquoi', manque: false },
      { chemin: 'etapes.0.passages.0.segments.1.pourquoi', manque: true },
    ])
  })

  it('holds a reason to 120 characters', () => {
    const s = scenario([
      { texte: 'Bonjour,', superflu: false },
      { texte: 'je pense,', superflu: true, pourquoi: 'z'.repeat(121) },
      { texte: 'ce miel est à 9 €.', superflu: false },
    ])
    expect(pourquoiCouperAReprendre(s)).toEqual([])
    expect(longueursDepassees('Le miel', s)).toEqual([
      {
        chemin: 'etapes.0.passages.0.segments.1.pourquoi',
        champ: 'pourquoi',
        etape: 0,
        longueur: 121,
        max: 120,
      },
    ])
  })
})

describe('PLACES_DECORS', () => {
  it('gives every decor at least one place and its views', () => {
    for (const decor of Object.values(PLACES_DECORS)) {
      expect(decor.places.length).toBeGreaterThan(0)
      expect(decor.vues.length).toBeGreaterThan(0)
    }
  })
})

describe('FicheActiviteSchema', () => {
  const tapis = {
    lieu: 'marche',
    mecanique: 'dialoguer',
    titre: 'Le tapis',
    description: "Négocie le prix d'un tapis avec Mamadou.",
    competences: ['Tenue', 'Présence'],
  }

  it('takes a game of the city, and a new one still empty', () => {
    expect(FicheActiviteSchema.parse(tapis)).toEqual(tapis)
    expect(
      FicheActiviteSchema.safeParse({ ...tapis, titre: '', description: '', competences: [] })
        .success,
    ).toBe(true)
  })

  it('refuses a skill outside the closed list, a mechanic the city does not play, a bad key', () => {
    expect(FicheActiviteSchema.safeParse({ ...tapis, competences: ['Rythme'] }).success).toBe(false)
    expect(FicheActiviteSchema.safeParse({ ...tapis, mecanique: 'chanter' }).success).toBe(false)
    expect(FicheActiviteSchema.safeParse({ ...tapis, lieu: 'Marché' }).success).toBe(false)
  })
})
