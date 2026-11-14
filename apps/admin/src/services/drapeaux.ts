import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { z } from 'zod'
import {
  EntreeDrapeauSchema,
  normaliserEntreeDrapeau,
  type EntreeDrapeau,
} from '../modele/drapeaux'
import { supabase } from './supabase'

export const cleRequeteDrapeaux = ['drapeaux'] as const

export async function chargerDrapeaux(): Promise<EntreeDrapeau[]> {
  const { data, error } = await supabase
    .from('drapeaux')
    .select('cle, actif, modifie_le')
    .order('cle', { ascending: true })

  if (error) throw new Error(error.message)
  return z.array(EntreeDrapeauSchema).parse(data).map(normaliserEntreeDrapeau)
}

export type ModificationDrapeau = {
  cle: string
  actif: boolean
  /** auth.uid() of the person saving, written to `modifie_par`. */
  modifiePar: string
}

export async function enregistrerDrapeau(modification: ModificationDrapeau): Promise<void> {
  const { data, error } = await supabase
    .from('drapeaux')
    .update({ actif: modification.actif, modifie_par: modification.modifiePar })
    .eq('cle', modification.cle)
    .select('cle')

  if (error) throw new Error(error.message)
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error(
      `Aucune ligne modifiée pour ${modification.cle}. Vérifie le rôle admin dans le jeton et les règles RLS.`,
    )
  }
}

const CLE_MEMOIRE = 'leq.admin.drapeaux'

function drapeauxMemorises(): Record<string, boolean> | undefined {
  try {
    const lu = localStorage.getItem(CLE_MEMOIRE)
    return lu ? (JSON.parse(lu) as Record<string, boolean>) : undefined
  } catch {
    return undefined
  }
}

/**
 * The switches as the menu reads them, by key. The last ones seen are kept in the browser, so the
 * menu opens with the right pages instead of changing under the cursor once they load.
 */
export function useDrapeauxMenu(): Readonly<Record<string, boolean>> {
  const requete = useQuery({ queryKey: cleRequeteDrapeaux, queryFn: chargerDrapeaux })
  const [memoire] = useState(drapeauxMemorises)
  const parCle = useMemo(
    () => (requete.data ? Object.fromEntries(requete.data.map((l) => [l.cle, l.actif])) : null),
    [requete.data],
  )
  useEffect(() => {
    if (!parCle) return
    try {
      localStorage.setItem(CLE_MEMOIRE, JSON.stringify(parCle))
    } catch {
      // A browser that refuses storage reads the switches at each visit.
    }
  }, [parCle])
  return parCle ?? memoire ?? {}
}
