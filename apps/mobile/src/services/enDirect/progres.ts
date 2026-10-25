/**
 * Where the person stands in « En direct »: the best stars and the record audience of each
 * segment. On the phone for now; it moves to the account with the game's tables, once the game
 * is validated by playing it (docs/JEUX.md, « Content and authoring »).
 */
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

import { CLES, ecrireJson, lireJson } from '../stockage'
import type { Resultat } from './resultat'
import { CHAPITRE_1, type IdSegment } from './segments'

export interface ProgresSegment {
  etoiles: 0 | 1 | 2 | 3
  record: number
}

export type ProgresEnDirect = Partial<Record<IdSegment, ProgresSegment>>

const CLE_REQUETE = ['progres-en-direct'] as const

export function useProgresEnDirect() {
  return useQuery({
    queryKey: CLE_REQUETE,
    queryFn: async () => (await lireJson<ProgresEnDirect>(CLES.progresEnDirect)) ?? {},
    staleTime: Infinity,
  })
}

/** Keeps the best of each: stars and record never go down. */
export function fusionner(
  progres: ProgresEnDirect,
  id: IdSegment,
  resultat: Pick<Resultat, 'etoiles' | 'spectateurs'>,
): ProgresEnDirect {
  const avant = progres[id]
  return {
    ...progres,
    [id]: {
      etoiles: Math.max(avant?.etoiles ?? 0, resultat.etoiles) as ProgresSegment['etoiles'],
      record: Math.max(avant?.record ?? 0, resultat.spectateurs),
    },
  }
}

export function useEnregistrerResultat() {
  const client = useQueryClient()
  return useCallback(
    async (id: IdSegment, resultat: Pick<Resultat, 'etoiles' | 'spectateurs'>) => {
      const progres = (await lireJson<ProgresEnDirect>(CLES.progresEnDirect)) ?? {}
      const suite = fusionner(progres, id, resultat)
      await ecrireJson(CLES.progresEnDirect, suite)
      client.setQueryData(CLE_REQUETE, suite)
    },
    [client],
  )
}

/** A segment opens when the one before it is won. */
export function estOuvert(progres: ProgresEnDirect, index: number): boolean {
  if (index === 0) return true
  const precedent = CHAPITRE_1[index - 1]
  return precedent !== undefined && (progres[precedent.id]?.etoiles ?? 0) > 0
}

/** The first segment not yet won, or the last one. */
export function segmentCourant(progres: ProgresEnDirect): number {
  const i = CHAPITRE_1.findIndex((s) => (progres[s.id]?.etoiles ?? 0) === 0)
  return i === -1 ? CHAPITRE_1.length - 1 : i
}

export function etoilesTotales(progres: ProgresEnDirect): number {
  return CHAPITRE_1.reduce((n, s) => n + (progres[s.id]?.etoiles ?? 0), 0)
}
