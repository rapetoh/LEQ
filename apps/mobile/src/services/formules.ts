import { FormuleDetailSchema, type FormuleDetail } from '@leq/domaine'
import { useQuery } from '@tanstack/react-query'

import { t } from '@/i18n/fr'

import { supabase } from './supabase'

// The tiers and what they give. They are rows now, so a third one is a setting and not a release
// (meeting of 12 September 2026), and the application has to read their names rather than hold a
// list of two.

export const CLE_FORMULES = ['formules'] as const

export function useFormules() {
  return useQuery({
    queryKey: CLE_FORMULES,
    queryFn: async (): Promise<FormuleDetail[]> => {
      const { data, error } = await supabase
        .from('formules')
        .select(
          'cle, nom, ordre, etapes_par_jour, scenes_parlees_par_jour, debats_par_mois, duree_debat_s, acces_communaute, produit_store, actif',
        )
        .eq('actif', true)
        .order('ordre')
      if (error) throw new Error(error.message)
      return FormuleDetailSchema.array().parse(data ?? [])
    },
    staleTime: 5 * 60_000,
  })
}

/** The tier's name as Rebecca wrote it, or its key while the list is still loading. */
export function nomFormule(formules: readonly FormuleDetail[] | undefined, cle: string): string {
  return formules?.find((f) => f.cle === cle)?.nom ?? cle
}

/**
 * What a tier gives, one line each, as the account screen and the offer both say it. With La
 * Ville the défis are gone: the daily line counts the tier's spoken scenes instead.
 */
export function droitsFormule(formule: FormuleDetail, ville: boolean): string[] {
  const quotidien = ville
    ? formule.scenes_parlees_par_jour === 0
      ? t('moi.monCompte.scenesSansLimite')
      : formule.scenes_parlees_par_jour === 1
        ? t('moi.monCompte.sceneParJour')
        : t('moi.monCompte.scenesParJour', { n: formule.scenes_parlees_par_jour })
    : formule.etapes_par_jour === 0
      ? t('moi.monCompte.etapesSansLimite')
      : formule.etapes_par_jour === 1
        ? t('moi.monCompte.etapeParJour')
        : t('moi.monCompte.etapesParJour', { n: formule.etapes_par_jour })
  const debats =
    formule.debats_par_mois === 0
      ? t('moi.monCompte.debatsAucun')
      : formule.debats_par_mois === 1
        ? t('moi.monCompte.debatParMois')
        : t('moi.monCompte.debatsParMois', { n: formule.debats_par_mois })
  return [
    quotidien,
    debats,
    ...(formule.debats_par_mois > 0
      ? [t('moi.monCompte.dureeDebat', { min: Math.round(formule.duree_debat_s / 60) })]
      : []),
  ]
}

/** The tier sold in the app, if one is: the one whose store entitlement is set. */
export function formuleVendue(
  formules: readonly FormuleDetail[] | undefined,
): FormuleDetail | null {
  return (formules ?? []).filter((f) => f.produit_store !== null).at(-1) ?? null
}
