import { z } from 'zod'
import { SignalementVuSchema, type SignalementVu } from '../modele/signalements'
import { supabase } from './supabase'

export const cleRequeteSignalements = ['signalements'] as const

/**
 * Every report, with the two people it is about. `signalements` has three keys to `profils`
 * (author, target, who handled it), so each embed names its constraint.
 */
export async function chargerSignalements(): Promise<SignalementVu[]> {
  const { data, error } = await supabase
    .from('signalements')
    .select(
      'id, motif, detail, statut, cree_le, traite_le, auteur:profils!signalements_auteur_id_fkey(id, prenom, adresse), cible:profils!signalements_cible_id_fkey(id, prenom, adresse, suspendu_le)',
    )
    .order('cree_le', { ascending: false })
    .limit(500)
  if (error) throw new Error(error.message)
  return z.array(SignalementVuSchema).parse(data)
}

/**
 * Closes one report. The database writes who closed it and when (`signalements_tracer`), in the
 * name of the admin making the change.
 */
export async function traiterSignalement(id: string): Promise<void> {
  const { data, error } = await supabase
    .from('signalements')
    .update({ statut: 'traite' })
    .eq('id', id)
    .select('id')
  if (error) throw new Error(error.message)
  if (!Array.isArray(data) || data.length === 0) {
    // The admin role is missing from the token, or the row is gone: shown as the technical detail.
    throw new Error(`no row updated for report ${id}`)
  }
}

/** Closes every open report about that person: a suspension answers all of them. */
export async function traiterSignalementsDe(cible: string): Promise<void> {
  const { error } = await supabase
    .from('signalements')
    .update({ statut: 'traite' })
    .eq('cible_id', cible)
    .eq('statut', 'ouvert')
  if (error) throw new Error(error.message)
}
