import { useQuery } from '@tanstack/react-query'

import { chargerConfiguration, cleRequeteConfiguration } from '../../services/configuration'

/** How many days a week of the Arena lasts, as the card counts them (« Jour 1 sur 7 »). */
export function useJoursSemaine(): number {
  const configuration = useQuery({
    queryKey: cleRequeteConfiguration,
    queryFn: chargerConfiguration,
  })
  const valeur = configuration.data?.find((e) => e.cle === 'duree_sujet_arene_jours')?.valeur
  return typeof valeur === 'number' && valeur >= 1 ? valeur : 7
}
