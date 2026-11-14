import { z } from 'zod'
import { IsoTimestampSchema, UuidSchema } from '@leq/domaine'
import { fr } from '../fr'
import { supabase } from './supabase'

export const cleRequeteDemandesExport = ['demandes_export'] as const

export const DemandeExportSchema = z.object({
  id: UuidSchema,
  utilisateur_id: UuidSchema,
  email: z.string().nullable(),
  traitee_le: IsoTimestampSchema.nullable(),
  traitee_par: UuidSchema.nullable(),
  cree_le: IsoTimestampSchema,
  profils: z.object({ prenom: z.string().nullable() }).nullable(),
})
export type DemandeExport = z.output<typeof DemandeExportSchema>

export async function chargerDemandesExport(): Promise<DemandeExport[]> {
  const { data, error } = await supabase
    .from('demandes_export')
    // Two foreign keys point to profils (the person, the admin who treated it): name the one meant.
    .select(
      'id, utilisateur_id, email, traitee_le, traitee_par, cree_le, profils!demandes_export_utilisateur_id_fkey(prenom)',
    )
    .order('cree_le', { ascending: false })
  if (error) throw new Error(error.message)
  return z.array(DemandeExportSchema).parse(data)
}

/** Marks every request of one person handled (or open again): one copy answers them all. */
export async function marquerDemandesTraitees(
  ids: readonly string[],
  traiteePar: string,
  traitee: boolean,
): Promise<void> {
  const { data, error } = await supabase
    .from('demandes_export')
    .update(
      traitee
        ? { traitee_le: new Date().toISOString(), traitee_par: traiteePar }
        : { traitee_le: null, traitee_par: null },
    )
    .in('id', [...ids])
    .select('id')
  if (error) throw new Error(error.message)
  if (!Array.isArray(data) || data.length === 0)
    throw new Error('Aucune ligne modifiée pour cette demande.')
}

/**
 * The copy of one person's data, as the file they receive: the sentences that say what is not in
 * it, then every section `copie_donnees()` answers. Downloaded by the browser, sent by Rebecca.
 */
export async function telechargerCopie(utilisateurId: string): Promise<void> {
  const { data, error } = await supabase.rpc('copie_donnees', { p_uid: utilisateurId })
  if (error) throw new Error(error.message)
  const { personne, ...sections } = z
    .object({ personne: z.record(z.string(), z.unknown()) })
    .catchall(z.unknown())
    .parse(data)
  const copie = {
    a_propos_de_cette_copie: {
      genere_le: new Date().toISOString(),
      personne,
      audio: fr.exports.copie.audio,
      autres_personnes: fr.exports.copie.autresPersonnes,
    },
    ...sections,
  }
  const fichier = new Blob([JSON.stringify(copie, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(fichier)
  const lien = document.createElement('a')
  lien.href = url
  lien.download = `leq-copie-donnees-${utilisateurId}-${new Date().toISOString().slice(0, 10)}.json`
  document.body.append(lien)
  lien.click()
  lien.remove()
  URL.revokeObjectURL(url)
}
