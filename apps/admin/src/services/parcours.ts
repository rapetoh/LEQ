import { z } from 'zod'
import {
  LigneApercuParcoursSchema,
  RegleParcoursSchema,
  ReponseDicteeSchema,
  type LigneApercuParcours,
  type RegleParcours,
  type RegleParcoursEditable,
  type ReponseDictee,
} from '@leq/domaine'
import { supabase } from './supabase'

// Rebecca's path rules, and the preview that reads them exactly as the path builder does.

export const cleRequeteRegles = ['regles_parcours'] as const

export async function chargerRegles(): Promise<RegleParcours[]> {
  const { data, error } = await supabase.from('regles_parcours').select('*').order('cree_le')
  if (error) throw new Error(error.message)
  return z.array(RegleParcoursSchema).parse(data)
}

export async function creerRegle(valeur: RegleParcoursEditable): Promise<void> {
  const ligne: Record<string, unknown> = { ...valeur }
  const { error } = await supabase.from('regles_parcours').insert(ligne)
  if (error) throw new Error(error.message)
}

export async function modifierRegle(modification: {
  id: string
  valeur: Partial<RegleParcoursEditable>
}): Promise<void> {
  const { data, error } = await supabase
    .from('regles_parcours')
    .update(modification.valeur)
    .eq('id', modification.id)
    .select('id')
  if (error) throw new Error(error.message)
  if (!data || data.length === 0) throw new Error('Aucune ligne modifiée pour cette règle.')
}

export async function supprimerRegle(id: string): Promise<void> {
  const { error } = await supabase.from('regles_parcours').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export type DemandeApercu = {
  contexte: string
  blocage: string
  objectif: string
  mesures: Record<string, unknown> | null
}

export async function apercuParcours(demande: DemandeApercu): Promise<LigneApercuParcours[]> {
  const { data, error } = await supabase.rpc('apercu_parcours', {
    p_contexte: demande.contexte,
    p_blocage: demande.blocage,
    p_objectif: demande.objectif,
    p_mesures: demande.mesures,
  })
  if (error) throw new Error(error.message)
  return z.array(LigneApercuParcoursSchema).parse(data)
}

/** The server that turns Rebecca's dictation into suggestions. Same host in production. */
const SERVEUR = (import.meta.env.VITE_SERVEUR_URL ?? '').replace(/\/$/, '')

export async function dicterRegles(entree: {
  audio: Blob | null
  texte: string
}): Promise<ReponseDictee> {
  const { data } = await supabase.auth.getSession()
  const jeton = data.session?.access_token
  if (!jeton) throw new Error('Session expirée.')
  const corps = new FormData()
  if (entree.audio) corps.append('audio', entree.audio, 'dictee')
  if (entree.texte.trim() !== '') corps.append('texte', entree.texte.trim())
  const reponse = await fetch(`${SERVEUR}/admin-api/dicter-regles`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${jeton}` },
    body: corps,
  })
  if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`)
  return ReponseDicteeSchema.parse(await reponse.json())
}
