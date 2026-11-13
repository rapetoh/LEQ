import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Image } from 'react-native'

import { useDrapeaux, useReglagesEnDirect } from '@/services/configuration'
import {
  useClassement,
  useDernierSujetClos,
  useMaPrise,
  useMesDuels,
  useSujet,
} from '@/services/arene'
import { useDebatAReprendre, useMesDebats, useQuotaDebats } from '@/services/debat'
import { useCarte } from '@/services/parcours'
import { useFormules } from '@/services/formules'
import { useFamillesJournal, useJournalRecent } from '@/services/journal'
import { useAvatarUrl } from '@/services/photo'
import { amorcerProfil, useDerniereMesure, useProfil } from '@/services/profil'
import { useBoutique, usePoints, useResumeProgres, useSerie, useVoix } from '@/services/progres'
import { useAnnonces, useAteliers } from '@/services/rebecca'
import { useSession } from '@/services/supabase'
import { useMaVille, useMonPersonnage } from '@/services/ville/donnees'

// Every tab's data, asked for the moment the tabs mount: a tab then opens already filled instead
// of drawing its skeleton. It renders nothing; its hooks fill the shared cache the screens read.

function PrechargementArene() {
  const sujet = useSujet()
  useMaPrise(sujet.data?.id ?? null)
  useClassement()
  useDernierSujetClos()
  return null
}

function PrechargementFaceAFace() {
  useQuotaDebats()
  useDebatAReprendre()
  useMesDebats()
  return null
}

/**
 * Moi and Progrès: the person's own name and picture first (the one kept on the phone, then the
 * real one), the picture itself fetched before the tab is opened, the last measures, the numbers
 * of the tiles, the latest performances.
 */
function PrechargementPersonne() {
  const client = useQueryClient()
  const { session } = useSession()
  const uid = session?.user.id ?? null
  useEffect(() => {
    if (uid) void amorcerProfil(client, uid)
  }, [client, uid])
  useProfil()
  const avatar = useAvatarUrl()
  useEffect(() => {
    if (avatar) void Image.prefetch(avatar).catch(() => undefined)
  }, [avatar])
  useDerniereMesure()
  useSerie()
  usePoints()
  useFormules()
  useJournalRecent()
  useFamillesJournal()
  return null
}

function PrechargementVille() {
  useMaVille()
  useMonPersonnage()
  return null
}

export function Prechargement() {
  useReglagesEnDirect()
  const drapeaux = useDrapeaux()
  useCarte()
  useResumeProgres()
  useVoix()
  useBoutique()
  useAteliers()
  useAnnonces()
  useMesDuels(drapeaux.data?.duels === true)
  return (
    <>
      <PrechargementPersonne />
      {drapeaux.data?.arene ? <PrechargementArene /> : null}
      {drapeaux.data?.face_a_face ? <PrechargementFaceAFace /> : null}
      {drapeaux.data?.ville ? <PrechargementVille /> : null}
    </>
  )
}
