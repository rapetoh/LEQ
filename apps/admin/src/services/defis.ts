import { z } from 'zod'
import {
  DefiSchema,
  ExerciceSchema,
  ModeleActeSchema,
  ReponseDicteeDefiSchema,
  ReponseDicteeExercicesSchema,
  type BrouillonDefi,
  type Defi,
  type DefiEditable,
  type Exercice,
  type ExerciceEditable,
  type ModeleActe,
  type ReponseDicteeDefi,
  type ReponseDicteeExercices,
} from '@leq/domaine'
import { demanderAssistant, type EntreeAssistant } from './assistant'
import { supabase } from './supabase'

// The banks, as the admin reads and writes them. RLS lets only the admin role write; a
// refused write comes back as zero rows, so an empty result is treated as a failure.

export const cleRequeteActes = ['modeles_actes'] as const
export const cleRequeteDefis = ['defis'] as const
export const cleRequeteExercices = ['exercices'] as const

function exigerLigne(data: unknown, quoi: string): void {
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error(
      `Aucune ligne modifiée pour ${quoi}. Vérifie le rôle admin dans le jeton et les règles RLS.`,
    )
  }
}

export async function chargerModelesActes(): Promise<ModeleActe[]> {
  const { data, error } = await supabase.from('modeles_actes').select('*').order('ordre')
  if (error) throw new Error(error.message)
  return z.array(ModeleActeSchema).parse(data)
}

export type ModeleActeEditable = {
  ordre: number
  titre: string
  sous_titre: string | null
  objectif: string | null
}

/** Creates or renames an act model. The order is the key: it never changes here. */
export async function enregistrerModeleActe(acte: ModeleActeEditable): Promise<void> {
  const { data, error } = await supabase
    .from('modeles_actes')
    .upsert(acte, { onConflict: 'ordre' })
    .select('ordre')
  if (error) throw new Error(error.message)
  exigerLigne(data, `l'acte ${acte.ordre}`)
}

/** Deletes an act with no défi left in it; the database refuses one that still has some. */
export async function supprimerModeleActe(ordre: number): Promise<void> {
  const { error } = await supabase.rpc('supprimer_modele_acte', { p_ordre: ordre })
  if (error) throw new Error(error.message)
}

/** Every défi, active or not: the admin sees the whole bank. */
export async function chargerDefis(): Promise<Defi[]> {
  const { data, error } = await supabase
    .from('defis')
    .select('*')
    .order('ordre_acte')
    .order('ordre')
  if (error) throw new Error(error.message)
  return z.array(DefiSchema).parse(data)
}

export async function creerDefi(valeur: DefiEditable): Promise<Defi> {
  const { data, error } = await supabase.from('defis').insert(valeur).select('*').single()
  if (error) throw new Error(error.message)
  return DefiSchema.parse(data)
}

/**
 * Copies a challenge into an acte, with a key of its own.
 *
 * Rebecca asked to reuse a challenge without retyping it: the same quiz every Friday, with
 * different answers, or one exercise that belongs in two actes. A copy rather than a shared row,
 * because she then edits each one on its own, which is the whole point of the Friday quiz.
 */
export async function dupliquerDefi(options: {
  defi: Defi
  ordreActe: number
  defis: readonly Defi[]
}): Promise<Defi> {
  const { defi, ordreActe, defis } = options
  const prises = new Set(defis.map((d) => d.cle))
  const base = `${defi.cle}_copie`
  let cle = base
  for (let n = 2; prises.has(cle); n += 1) cle = `${base}_${n}`
  const ordre =
    defis.filter((d) => d.ordre_acte === ordreActe).reduce((max, d) => Math.max(max, d.ordre), 0) +
    1

  const { id, cree_le, modifie_le, ...reste } = defi
  void id
  void cree_le
  void modifie_le
  const { data, error } = await supabase
    .from('defis')
    .insert({ ...reste, cle, ordre_acte: ordreActe, ordre })
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return DefiSchema.parse(data)
}

export type ModificationDefi = { id: string; valeur: Partial<DefiEditable> }

export async function modifierDefi(modification: ModificationDefi): Promise<void> {
  const { data, error } = await supabase
    .from('defis')
    .update(modification.valeur)
    .eq('id', modification.id)
    .select('id')
  if (error) throw new Error(error.message)
  exigerLigne(data, 'ce défi')
}

/** Swaps the order of two défis of the same act, atomically, through the database function. */
export async function echangerOrdreDefis(a: string, b: string): Promise<void> {
  const { error } = await supabase.rpc('echanger_ordre_defis', { p_a: a, p_b: b })
  if (error) throw new Error(error.message)
}

export async function chargerExercices(): Promise<Exercice[]> {
  const { data, error } = await supabase
    .from('exercices')
    .select('*')
    .order('competence')
    .order('cle')
  if (error) throw new Error(error.message)
  return z.array(ExerciceSchema).parse(data)
}

export async function creerExercice(valeur: ExerciceEditable): Promise<Exercice> {
  const { data, error } = await supabase.from('exercices').insert(valeur).select('*').single()
  if (error) throw new Error(error.message)
  return ExerciceSchema.parse(data)
}

export type ModificationExercice = { id: string; valeur: Partial<ExerciceEditable> }

export async function modifierExercice(modification: ModificationExercice): Promise<void> {
  const { data, error } = await supabase
    .from('exercices')
    .update(modification.valeur)
    .eq('id', modification.id)
    .select('id')
  if (error) throw new Error(error.message)
  exigerLigne(data, 'cet exercice')
}

/** Her description of exercises, turned into drafts she corrects before anything is saved. */
export function dicterExercices(entree: EntreeAssistant): Promise<ReponseDicteeExercices> {
  return demanderAssistant('exercices', entree, ReponseDicteeExercicesSchema)
}

/**
 * Her description of a challenge, turned into a draft; with `brouillon`, her new words answer its
 * questions or change it, and the draft comes back whole.
 */
export function dicterDefi(
  entree: EntreeAssistant,
  brouillon: BrouillonDefi | null,
): Promise<ReponseDicteeDefi> {
  return demanderAssistant(
    'defi',
    { ...entree, ...(brouillon ? { parametres: { brouillon } } : {}) },
    ReponseDicteeDefiSchema,
  )
}
