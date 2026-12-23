import { z } from 'zod'
import {
  AnnonceSchema,
  AtelierSchema,
  lireRefusAnnonce,
  type Annonce,
  type Atelier,
  type AtelierEditable,
  type NouvelleAnnonce,
} from '@leq/domaine'
import {
  ReponseDicteeAnnonceSchema,
  ReponseDicteeAtelierSchema,
  type ReponseDicteeAnnonce,
  type ReponseDicteeAtelier,
} from '@leq/domaine'
import { demanderAssistant, type EntreeAssistant } from './assistant'
import { supabase } from './supabase'

export const cleRequeteAteliers = ['ateliers'] as const
export const cleRequeteAnnonces = ['annonces'] as const
export const cleRequeteAnnoncesDuMois = ['annonces_du_mois'] as const

function exigerLigne(data: unknown, quoi: string): void {
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error(
      `No row updated for ${quoi}: check the admin role in the token and the RLS policies.`,
    )
  }
}

export async function chargerAteliers(): Promise<Atelier[]> {
  const { data, error } = await supabase
    .from('ateliers')
    .select('*')
    .order('date_debut', { ascending: false })
  if (error) throw new Error(error.message)
  return z.array(AtelierSchema).parse(data)
}

export async function creerAtelier(valeur: AtelierEditable, creePar: string): Promise<Atelier> {
  const { data, error } = await supabase
    .from('ateliers')
    .insert({ ...valeur, cree_par: creePar })
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return AtelierSchema.parse(data)
}

export async function modifierAtelier(id: string, valeur: Partial<AtelierEditable>): Promise<void> {
  const { data, error } = await supabase.from('ateliers').update(valeur).eq('id', id).select('id')
  if (error) throw new Error(error.message)
  exigerLigne(data, 'workshop')
}

export async function chargerAnnonces(): Promise<Annonce[]> {
  const { data, error } = await supabase
    .from('annonces')
    .select('*')
    .order('envoyee_le', { ascending: false })
  if (error) throw new Error(error.message)
  return z.array(AnnonceSchema).parse(data)
}

export async function chargerAnnoncesDuMois(): Promise<number> {
  const { data, error } = await supabase.rpc('annonces_du_mois')
  if (error) throw new Error(error.message)
  return z.coerce.number().int().parse(data)
}

export class ErreurAnnonce extends Error {
  constructor(
    readonly refus: 'plafond_annonces_atteint' | null,
    message: string,
  ) {
    super(message)
  }
}

/** Takes it off the app; the monthly cap still counts it (`retirer_annonce`). */
export async function retirerAnnonce(id: string): Promise<void> {
  const { error } = await supabase.rpc('retirer_annonce', { p_annonce: id })
  if (error) throw new Error(error.message)
}

/** The cap and the filter are the database's: this only carries the message. */
export async function publierAnnonce(annonce: NouvelleAnnonce): Promise<string> {
  const { data, error } = await supabase.rpc('publier_annonce', {
    p_titre: annonce.titre,
    p_corps: annonce.corps,
    p_atelier: annonce.atelier_id,
    p_regions: annonce.regions,
    p_image: annonce.image_chemin,
  })
  if (error) throw new ErreurAnnonce(lireRefusAnnonce(error.message), error.message)
  return z.uuid().parse(data)
}

/** What she wants to announce, as a title and a message to correct before sending. */
export function dicterAnnonce(entree: EntreeAssistant): Promise<ReponseDicteeAnnonce> {
  return demanderAssistant('annonce', entree, ReponseDicteeAnnonceSchema)
}

/** A workshop as she describes it, as the sheet to correct before saving. */
export function dicterAtelier(entree: EntreeAssistant): Promise<ReponseDicteeAtelier> {
  return demanderAssistant('atelier', entree, ReponseDicteeAtelierSchema)
}
