import { pino } from 'pino'
import { describe, expect, it } from 'vitest'

import { creerHandlerEvaluerJeu } from './evaluerJeu.js'
import { noterJeuVocal, type DepotAnalyse } from './analyserTentative.js'
import type { Mesures, Transcription } from '../contrat.js'

const contexte = { log: pino({ level: 'silent' }), dernierEssai: false }
const ID = '11111111-1111-4111-8111-111111111111'
const job = { id: 1, type: 'evaluer_jeu', charge: { tentative_id: ID } } as never

const TROUS = {
  version: 1,
  mecanique: 'phrase_a_trou',
  min_bonnes: 2,
  questions: [0, 1, 2].map(() => ({
    phrase: 'Trois points. ___, le plus simple.',
    choix: ["D'abord", 'Du coup'],
    bonne: 0,
    explication: "« D'abord » annonce le premier.",
  })),
}

function deps(options: { statut?: string | null; jeu?: unknown; reponses?: unknown }) {
  const ecrits: Array<{ id: string; resultat: unknown }> = []
  const abandons: string[] = []
  const handler = creerHandlerEvaluerJeu({
    lireStatut: async () => (options.statut === undefined ? 'envoyee' : options.statut),
    lireJeu: async () => ({
      jeu: options.jeu ?? TROUS,
      reponses: options.reponses ?? { mecanique: 'phrase_a_trou', choix: [0, 0, 1] },
    }),
    enregistrer: async (id, resultat) => {
      ecrits.push({ id, resultat })
      return 'etape_validee'
    },
    abandonner: async (id) => {
      abandons.push(id)
    },
  })
  return { handler, ecrits, abandons }
}

describe('evaluer_jeu', () => {
  it('scores the answers against the game the bank holds, and applies it', async () => {
    const { handler, ecrits } = deps({})
    await handler(job, contexte)
    expect(ecrits).toHaveLength(1)
    expect(ecrits[0]?.resultat).toMatchObject({ reussi: true, score: 2, max: 3 })
  })

  it('leaves an attempt already scored alone', async () => {
    const { handler, ecrits } = deps({ statut: 'retour_disponible' })
    await handler(job, contexte)
    expect(ecrits).toEqual([])
  })

  it('ends an attempt whose answers belong to another game, rather than retrying for ever', async () => {
    const { handler, ecrits, abandons } = deps({
      reponses: { mecanique: 'bon_ordre', touches: [0] },
    })
    await handler(job, contexte)
    expect(ecrits).toEqual([])
    expect(abandons).toEqual([ID])
  })

  it('does nothing for an attempt that is gone', async () => {
    const { handler, ecrits, abandons } = deps({ statut: null })
    await handler(job, contexte)
    expect(ecrits).toEqual([])
    expect(abandons).toEqual([])
  })
})

describe('noterJeuVocal', () => {
  const mesures = {
    duree_parole_s: 42,
    mots_bequilles: {
      total: 1,
      par_minute: 1.4,
      par_type: { euh: 1 },
      occurrences: [{ mot: 'euh', debut_s: 4 }],
    },
  } as unknown as Mesures
  const transcription = {
    texte: 'Mon plat préféré euh le couscous',
    mots: ['Mon', 'plat', 'préféré', 'euh', 'le', 'couscous'].map((mot, i) => ({
      mot,
      debut_s: i,
      fin_s: i + 0.5,
    })),
  } as unknown as Transcription
  const depot = (jeu: unknown, reponses: unknown) =>
    ({ lireJeu: async () => ({ jeu, reponses }) }) as unknown as DepotAnalyse

  it('takes a life for each filler the analysis heard', async () => {
    const r = await noterJeuVocal(
      depot(
        { version: 1, mecanique: 'sans_euh', sujets: ['Ton plat préféré'], duree_s: 45, vies: 3 },
        { mecanique: 'sans_euh', sujet: 0 },
      ),
      ID,
      mesures,
      transcription,
    )
    expect(r).toMatchObject({ reussi: true, vies_restantes: 2, etoiles: 2 })
  })

  it('answers nothing for a take that is not a game', async () => {
    const r = await noterJeuVocal(
      { lireJeu: async () => null } as unknown as DepotAnalyse,
      ID,
      mesures,
      transcription,
    )
    expect(r).toBeNull()
  })

  it('answers nothing for a game played by tapping: the worker scores those', async () => {
    const r = await noterJeuVocal(depot(TROUS, null), ID, mesures, transcription)
    expect(r).toBeNull()
  })
})
