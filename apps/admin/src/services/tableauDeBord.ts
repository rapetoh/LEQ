import { z } from 'zod'

import { supabase } from './supabase'

export const cleRequeteTableau = ['tableau_de_bord'] as const

/** What `tableau_de_bord()` answers. Validated here, so a shape change fails loudly. */
export const TableauSchema = z.object({
  a_traiter: z.object({
    moderation: z.number().int().min(0),
    echanges: z.number().int().min(0),
    demandes_donnees: z.number().int().min(0),
  }),
  semaine: z.object({
    prises: z.number().int().min(0),
    personnes: z.number().int().min(0),
    defis_valides: z.number().int().min(0),
    /**
     * The scenes of La Ville played since Monday (migration 20261114120000). Absent from a
     * database that has not had it yet: the home then leaves the tile out rather than show 0.
     */
    parties: z.number().int().min(0).optional(),
    comptes: z.number().int().min(0),
  }),
  /**
   * The last eight weeks, oldest first, the current one last (migration 20261207120000). Absent
   * from a database that has not had it yet: the home then shows this week's numbers alone.
   */
  semaines: z
    .array(
      z.object({
        debut: z.string(),
        prises: z.number().int().min(0),
        personnes: z.number().int().min(0),
        defis_valides: z.number().int().min(0),
        parties: z.number().int().min(0),
        comptes: z.number().int().min(0),
      }),
    )
    .optional(),
  etat: z.object({
    drapeaux: z.record(z.string(), z.boolean()),
    sujet_arene: z.object({ texte: z.string(), jour: z.number().int() }).nullable(),
    annonces_ce_mois: z.number().int().min(0),
    plafond_annonces: z.number().int().min(0),
    grille_publiee: z.boolean(),
  }),
  a_ecrire: z.object({
    defis: z.number().int().min(0),
    exercices: z.number().int().min(0),
    recompenses: z.number().int().min(0),
    sujets_arene: z.number().int().min(0),
    theses: z.number().int().min(0),
    /** The scenes of La Ville's bank still to review (migration 20261207120000). */
    scenes: z.number().int().min(0).optional(),
  }),
})
export type Tableau = z.output<typeof TableauSchema>

export async function chargerTableau(): Promise<Tableau> {
  const { data, error } = await supabase.rpc('tableau_de_bord')
  if (error) throw new Error(error.message)
  return TableauSchema.parse(data)
}
