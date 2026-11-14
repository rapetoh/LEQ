import { z } from 'zod'
import { ProfilSchema, SuspensionSchema, type Profil, type Suspension } from '@leq/domaine'
import { supabase } from './supabase'

export const cleRequeteProfils = ['profils'] as const
export const cleRequeteSuspensions = ['suspensions'] as const
export const cleRequeteComptes = ['comptes_admin'] as const

export async function chargerProfils(): Promise<Profil[]> {
  const { data, error } = await supabase
    .from('profils')
    .select('*')
    .order('cree_le', { ascending: false })
    .limit(500)
  if (error) throw new Error(error.message)
  return z.array(ProfilSchema).parse(data)
}

export async function chargerSuspensions(): Promise<Suspension[]> {
  const { data, error } = await supabase
    .from('suspensions')
    .select('*')
    .order('cree_le', { ascending: false })
  if (error) throw new Error(error.message)
  return z.array(SuspensionSchema).parse(data)
}

export async function suspendreCompte(utilisateurId: string, motif: string): Promise<void> {
  const { error } = await supabase.rpc('suspendre_compte', { p_uid: utilisateurId, p_motif: motif })
  if (error) throw new Error(error.message)
}

export async function reactiverCompte(utilisateurId: string): Promise<void> {
  const { error } = await supabase.rpc('reactiver_compte', { p_uid: utilisateurId })
  if (error) throw new Error(error.message)
}

/** What the sign-in knows about a person and the profile does not: how to reach them. */
export type Compte = { email: string | null; anonyme: boolean }

const CompteSchema = z.object({
  id: z.string(),
  email: z.string().nullable(),
  anonyme: z.boolean(),
})

/**
 * The address of each of these people, for the pages that have to reach them (an exchange to
 * honour, a person to tell apart from another without a first name). The address lives with the
 * sign-in, out of the profiles' reach: `comptes_admin()` reads it for an admin only.
 *
 * Until that function is on the database, the pages work without the addresses rather than
 * failing: an empty answer, and nothing else changes.
 */
export async function chargerComptes(ids: readonly string[]): Promise<Map<string, Compte>> {
  if (ids.length === 0) return new Map()
  const { data, error } = await supabase.rpc('comptes_admin', { p_ids: [...new Set(ids)] })
  if (error) {
    if (error.code === 'PGRST202') return new Map()
    throw new Error(error.message)
  }
  return new Map(
    z
      .array(CompteSchema)
      .parse(data)
      .map((c) => [c.id, { email: c.email, anonyme: c.anonyme }]),
  )
}
