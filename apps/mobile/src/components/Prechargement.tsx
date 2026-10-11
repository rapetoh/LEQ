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
import { useBoutique, useResumeProgres, useVoix } from '@/services/progres'
import { useAnnonces, useAteliers } from '@/services/rebecca'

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
      {drapeaux.data?.arene ? <PrechargementArene /> : null}
      {drapeaux.data?.face_a_face ? <PrechargementFaceAFace /> : null}
    </>
  )
}
