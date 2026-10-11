// Games, from the phone (défi of format `jeu`, 2026-10-11).
//
// A game played by tapping ends on the phone: the result is computed here with the domain's
// function and shown at once. The answers are then sent as an attempt with no audio; the worker
// scores them again with the same function, validates the step and pays its points, and the
// screen follows the row until it has.
import {
  NouvellePartieSchema,
  ResultatJeuSchema,
  type ReponsesJeu,
  type ResultatJeu,
  type ResultatTentative,
} from '@leq/domaine'
import { useQuery } from '@tanstack/react-query'
import { randomUUID } from 'expo-crypto'

import { horodatageLocal } from './prises'
import { supabase } from './supabase'

/** PostgREST answers 23505 when the row is already there: a retry of the same game counts once. */
function estDoublon(erreur: { code?: string } | null): boolean {
  return erreur?.code === '23505'
}

export interface PartieAEnvoyer {
  id: string
  etapeId: string
  reponses: ReponsesJeu
  dureeS: number
  debut: Date
}

/** A game just finished, with an id of its own so that sending it twice is harmless. */
export function nouvellePartie(
  etapeId: string,
  reponses: ReponsesJeu,
  dureeS: number,
  debut: Date,
): PartieAEnvoyer {
  return { id: randomUUID(), etapeId, reponses, dureeS, debut }
}

export async function envoyerPartie(partie: PartieAEnvoyer): Promise<void> {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  const utilisateurId = data.session?.user.id
  if (!utilisateurId) throw new Error('Pas de session')
  const horodatage = horodatageLocal(partie.debut)
  const ligne = NouvellePartieSchema.parse({
    id: partie.id,
    utilisateur_id: utilisateurId,
    etape_id: partie.etapeId,
    enregistre_le: horodatage.enregistre_le.toISOString(),
    fuseau_horaire: horodatage.fuseau_horaire,
    decalage_minutes: horodatage.decalage_minutes,
    duree_s: Math.round(partie.dureeS * 100) / 100,
    jeu: { reponses: partie.reponses },
  })
  const insertion = await supabase.from('tentatives').insert(ligne)
  if (insertion.error && !estDoublon(insertion.error)) {
    throw new Error(insertion.error.message)
  }
}

export interface SuiviPartie {
  /** True once the server has scored the game and moved the step, or decided not to. */
  termine: boolean
  resultat: ResultatTentative | null
  jeu: ResultatJeu | null
}

/**
 * Follows a sent game until the worker has applied it. It takes a second or two: a short poll
 * is simpler than a subscription for something this brief, and it stops on its own.
 */
export function useSuiviPartie(id: string | null, envoyee: boolean) {
  return useQuery({
    queryKey: ['partie', id],
    enabled: id !== null && envoyee,
    queryFn: async (): Promise<SuiviPartie> => {
      const { data, error } = await supabase
        .from('tentatives')
        .select('statut, resultat, jeu')
        .eq('id', id as string)
        .maybeSingle()
      if (error) throw new Error(error.message)
      const statut = data?.statut as string | undefined
      const lu = ResultatJeuSchema.safeParse((data?.jeu as { resultat?: unknown } | null)?.resultat)
      return {
        termine: statut === 'retour_disponible' || statut === 'abandon_technique',
        resultat: (data?.resultat as ResultatTentative | null) ?? null,
        jeu: lu.success ? lu.data : null,
      }
    },
    refetchInterval: (requete) => (requete.state.data?.termine ? false : 1200),
    staleTime: 0,
  })
}

/** One of `n`, drawn on the phone: the subject or the series of a game played out loud. */
export function tirer(n: number): number {
  return n <= 1 ? 0 : Math.floor(Math.random() * n)
}

/** Fisher-Yates, so a game never starts in the order the bank was written. */
export function melanger<T>(liste: readonly T[]): T[] {
  const copie = [...liste]
  for (let i = copie.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const a = copie[i] as T
    copie[i] = copie[j] as T
    copie[j] = a
  }
  return copie
}
