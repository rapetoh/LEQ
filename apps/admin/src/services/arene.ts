import { z } from 'zod'
import {
  PrisePubliqueSchema,
  SujetAreneSchema,
  TheseSchema,
  type PrisePublique,
  type SujetArene,
  type SujetAreneEditable,
  type These,
  type TheseEditable,
  BUCKET_AUDIO_PUBLIC,
  ModerationTranscriptionSchema,
} from '@leq/domaine'
import { supabase } from './supabase'

export const cleRequeteSujets = ['sujets_arene'] as const
export const cleRequeteModeration = ['moderation'] as const

function exigerLigne(data: unknown, quoi: string): void {
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error(
      `Aucune ligne modifiée pour ${quoi}. Vérifie le rôle admin dans le jeton et les règles RLS.`,
    )
  }
}

export async function chargerSujets(): Promise<SujetArene[]> {
  const { data, error } = await supabase.from('sujets_arene').select('*').order('ordre')
  if (error) throw new Error(error.message)
  return z.array(SujetAreneSchema).parse(data)
}

export async function creerSujet(valeur: SujetAreneEditable): Promise<SujetArene> {
  const { data, error } = await supabase.from('sujets_arene').insert(valeur).select('*').single()
  if (error) throw new Error(error.message)
  return SujetAreneSchema.parse(data)
}

export const cleRequeteBanqueArene = ['etat_banque_arene'] as const

/**
 * How long the bank lasts: the new subjects still waiting, and the day the Arena starts reopening
 * old ones if nothing is added (`etat_banque_arene()`).
 */
const EtatBanqueSchema = z.object({
  a_venir: z.number().int().min(0),
  premiere_reprise_le: z.string().nullable(),
})
export type EtatBanque = z.output<typeof EtatBanqueSchema>

export async function chargerEtatBanque(): Promise<EtatBanque> {
  const { data, error } = await supabase.rpc('etat_banque_arene')
  if (error) throw new Error(error.message)
  return EtatBanqueSchema.parse(data)
}

export type ModificationSujet = { id: string; valeur: Partial<SujetAreneEditable> }

export async function modifierSujet(modification: ModificationSujet): Promise<void> {
  const { data, error } = await supabase
    .from('sujets_arene')
    .update(modification.valeur)
    .eq('id', modification.id)
    .select('id')
  if (error) throw new Error(error.message)
  exigerLigne(data, 'ce sujet')
}

/** A public take as the moderation queue shows it, with its subject or duel. */
export type PriseAModerer = PrisePublique & { sujet: string | null }

const LigneModerationSchema = PrisePubliqueSchema.extend({
  sujets_arene: z.object({ texte: z.string() }).nullable(),
  duels: z.object({ sujet: z.string() }).nullable(),
})

export async function chargerModeration(): Promise<PriseAModerer[]> {
  const { data, error } = await supabase
    .from('prises_publiques')
    .select('*, sujets_arene(texte), duels(sujet)')
    .order('cree_le', { ascending: false })
    .limit(200)
  if (error) throw new Error(error.message)
  return z
    .array(LigneModerationSchema)
    .parse(data)
    .map(({ sujets_arene, duels, ...prise }) => ({
      ...prise,
      sujet: sujets_arene?.texte ?? duels?.sujet ?? null,
    }))
}

/** What Rebecca reads before she decides: that take's transcript and the filter's verdict. */
const PriseARelireSchema = z.object({
  texte: z.string().nullable(),
  moderation: ModerationTranscriptionSchema.nullable(),
  prenom: z.string().nullable(),
})
export type PriseARelire = z.output<typeof PriseARelireSchema>

export async function lirePriseARelire(priseId: string): Promise<PriseARelire> {
  const { data, error } = await supabase.rpc('lire_prise_a_relire', { p_prise: priseId })
  if (error) throw new Error(error.message)
  return PriseARelireSchema.parse(data)
}

const DUREE_SIGNATURE_S = 60 * 60

/** A signed URL on the public bucket; the storage policy lets an admin read any public take. */
export async function urlAudioPrise(chemin: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(BUCKET_AUDIO_PUBLIC)
    .createSignedUrl(chemin, DUREE_SIGNATURE_S)
  if (error || !data?.signedUrl) throw new Error(error?.message ?? 'URL indisponible')
  return data.signedUrl
}

export async function modererPrise(
  id: string,
  decision: 'publiee' | 'retiree',
  motif?: string,
): Promise<void> {
  const { error } = await supabase.rpc('moderer_prise', {
    p_prise: id,
    p_decision: decision,
    p_motif: motif ?? null,
  })
  if (error) throw new Error(error.message)
}

// --------------------------------------------------------------------------------------------
// The thesis bank of the face-à-face (Phase 8)
// --------------------------------------------------------------------------------------------

export const cleRequeteTheses = ['theses'] as const

export async function chargerTheses(): Promise<These[]> {
  const { data, error } = await supabase.from('theses').select('*').order('ordre')
  if (error) throw new Error(error.message)
  return z.array(TheseSchema).parse(data)
}

export async function creerThese(valeur: TheseEditable): Promise<These> {
  const { data, error } = await supabase.from('theses').insert(valeur).select('*').single()
  if (error) throw new Error(error.message)
  return TheseSchema.parse(data)
}

export type ModificationThese = { id: string; valeur: Partial<TheseEditable> }

export async function modifierThese(modification: ModificationThese): Promise<void> {
  const { data, error } = await supabase
    .from('theses')
    .update(modification.valeur)
    .eq('id', modification.id)
    .select('id')
  if (error) throw new Error(error.message)
  exigerLigne(data, 'cette thèse')
}

/** The rules of the weeks worth a prize, kept in `configuration` (`reglement_concours`). */
export const cleRequeteReglement = ['reglement_concours'] as const

export async function chargerReglement(): Promise<string> {
  const { data, error } = await supabase
    .from('configuration')
    .select('valeur')
    .eq('cle', 'reglement_concours')
    .maybeSingle()
  if (error) throw new Error(error.message)
  const valeur = (data as { valeur?: unknown } | null)?.valeur
  return typeof valeur === 'string' ? valeur : ''
}

export async function enregistrerReglement(texte: string, modifiePar: string): Promise<void> {
  const { data, error } = await supabase
    .from('configuration')
    .update({ valeur: texte, modifie_par: modifiePar })
    .eq('cle', 'reglement_concours')
    .select('cle')
  if (error) throw new Error(error.message)
  exigerLigne(data, 'le règlement')
}

export interface GagnantSemaine {
  prenom: string | null
  email: string | null
  votes: number
}

/** The first place of a closed week, with how to reach that person; null when nobody got a vote. */
export async function chargerGagnant(sujetId: string): Promise<GagnantSemaine | null> {
  const { data, error } = await supabase.rpc('gagnant_semaine_arene', { p_sujet: sujetId })
  if (error) throw new Error(error.message)
  if (!data) return null
  const lu = data as { prenom?: unknown; email?: unknown; votes?: unknown }
  return {
    prenom: typeof lu.prenom === 'string' ? lu.prenom : null,
    email: typeof lu.email === 'string' ? lu.email : null,
    votes: Number(lu.votes ?? 0),
  }
}
