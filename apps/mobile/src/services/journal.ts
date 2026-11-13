// The journal: every performance of the person, newest first, read page by page from
// `mon_journal()` (migration 20261112020000). Progrès shows the latest three; /journal shows them
// all, by day, with the filter chips `mon_journal_familles()` says have something behind them.
import {
  lireFamillesJournal,
  lireLignesJournal,
  type FamilleJournal,
  type LigneJournal,
} from '@leq/domaine'
import {
  useInfiniteQuery,
  useQuery,
  type InfiniteData,
  type UseInfiniteQueryResult,
  type UseQueryResult,
} from '@tanstack/react-query'

import { curseurApres, type CurseurJournal } from './journalVue'
import { supabase, useSession } from './supabase'

/** The prefix of every journal query: invalidating it refreshes the page, the chips and Progrès. */
export const CLE_JOURNAL = ['journal'] as const
export const CLE_JOURNAL_RECENT = ['journal', 'recent'] as const
export const CLE_JOURNAL_FAMILLES = ['journal', 'familles'] as const

export const TAILLE_PAGE_JOURNAL = 30

export async function chargerPageJournal(
  curseur: CurseurJournal | null,
  famille: FamilleJournal | null,
  limite = TAILLE_PAGE_JOURNAL,
): Promise<LigneJournal[]> {
  const { data, error } = await supabase.rpc('mon_journal', {
    p_avant: curseur?.avant ?? null,
    p_avant_id: curseur?.avantId ?? null,
    p_limite: limite,
    p_famille: famille,
  })
  if (error) throw new Error(error.message)
  return lireLignesJournal(data)
}

export async function chargerFamillesJournal(): Promise<FamilleJournal[]> {
  const { data, error } = await supabase.rpc('mon_journal_familles')
  if (error) throw new Error(error.message)
  return lireFamillesJournal(data)
}

/** The whole journal, or one family of it, a page at a time. */
export function useJournal(
  famille: FamilleJournal | null,
): UseInfiniteQueryResult<InfiniteData<LigneJournal[], CurseurJournal | null>> {
  const { pret, session } = useSession()
  return useInfiniteQuery({
    queryKey: [...CLE_JOURNAL, 'pages', famille ?? 'tout'],
    enabled: pret && session !== null,
    staleTime: 30_000,
    initialPageParam: null as CurseurJournal | null,
    queryFn: ({ pageParam }) => chargerPageJournal(pageParam, famille),
    getNextPageParam: (page) => curseurApres(page, TAILLE_PAGE_JOURNAL),
  })
}

/** The three latest performances, for Progrès. */
export function useJournalRecent(nombre = 3): UseQueryResult<LigneJournal[]> {
  const { pret, session } = useSession()
  return useQuery({
    queryKey: [...CLE_JOURNAL_RECENT, nombre],
    enabled: pret && session !== null,
    staleTime: 30_000,
    queryFn: () => chargerPageJournal(null, null, nombre),
  })
}

export function useFamillesJournal(): UseQueryResult<FamilleJournal[]> {
  const { pret, session } = useSession()
  return useQuery({
    queryKey: CLE_JOURNAL_FAMILLES,
    enabled: pret && session !== null,
    staleTime: 60_000,
    queryFn: chargerFamillesJournal,
  })
}
