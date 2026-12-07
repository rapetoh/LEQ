// The path, seen from the phone: the step of the day with the rhythm, the map of acts,
// the folded act with past results, and the remediation acknowledgement.
import {
  ActeSchema,
  DefiSchema,
  EtapeDuJourSchema,
  EtapeSchema,
  ExerciceSchema,
  MesuresSchema,
  ResultatJeuSchema,
  RetourEcritSchema,
  SousNotesSchema,
  TranscriptionSchema,
  type Acte,
  type Defi,
  type Etape,
  type EtapeDuJour,
  type Exercice,
  type Mesures,
  type PointRemarquable,
  type ResultatJeu,
  type ResultatTentative,
  type RetourEcrit,
  type SousNotes,
  type StatutTentative,
  type Transcription,
} from '@leq/domaine'
import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { z } from 'zod'

import { noteMax } from './rythme'
import { supabase, useSession } from './supabase'

export const CLE_ETAPE_DU_JOUR = ['etape_du_jour'] as const
export const CLE_CARTE = ['carte_parcours'] as const

export async function chargerEtapeDuJour(): Promise<EtapeDuJour> {
  const { data, error } = await supabase.rpc('etape_du_jour')
  if (error) throw new Error(error.message)
  return EtapeDuJourSchema.parse(data)
}

export function useEtapeDuJour(): UseQueryResult<EtapeDuJour> {
  const { pret, session } = useSession()
  return useQuery({
    queryKey: CLE_ETAPE_DU_JOUR,
    queryFn: chargerEtapeDuJour,
    enabled: pret && session !== null,
    staleTime: 30_000,
  })
}

export interface ResultatEtape {
  note_totale: number | null
  /** Sum of the criteria maxima, so a score reads "25 sur 30". Null without a grid. */
  note_max: number | null
  mots_par_minute: number | null
  bequilles: number | null
  enregistre_le: string
  /** A game's stars, 0 to 3; null for a voice challenge. */
  etoiles: number | null
}

export interface EtapeCarte extends Etape {
  defi: Pick<Defi, 'id' | 'cle' | 'titre' | 'format' | 'points' | 'duree_max_s' | 'jeu'>
  /** The result of the attempt that validated this step, for the folded act (H4). */
  resultat: ResultatEtape | null
}

export interface ActeCarte extends Acte {
  /** Its place in the path, the number the person reads (« Acte III »). */
  numero: number
  etapes: EtapeCarte[]
}

const DefiCarteSchema = DefiSchema.pick({
  id: true,
  cle: true,
  titre: true,
  format: true,
  points: true,
  duree_max_s: true,
  jeu: true,
})
const LigneEtapeSchema = EtapeSchema.extend({ defis: DefiCarteSchema })

type Evaluation = {
  note_totale: number | string | null
  note_max?: number | string | null
  sous_notes?: unknown
}
type Analyse = {
  mesures: { debit?: { mots_par_minute?: number | null }; mots_bequilles?: { total?: number } }
}
type LigneResultat = {
  id: string
  enregistre_le: string
  evaluations: Evaluation | Evaluation[] | null
  analyses: Analyse | Analyse[] | null
  jeu: { resultat?: { etoiles?: number } } | null
}

/** supabase-js types a one-to-one relation as an array; both shapes are accepted. */
function un<T>(valeur: T | T[] | null): T | null {
  return Array.isArray(valeur) ? (valeur[0] ?? null) : valeur
}

async function chargerResultats(tentativeIds: string[]): Promise<Map<string, ResultatEtape>> {
  const resultats = new Map<string, ResultatEtape>()
  if (tentativeIds.length === 0) return resultats
  const { data } = await supabase
    .from('tentatives')
    .select(
      'id, enregistre_le, jeu, evaluations(note_totale, note_max, sous_notes), analyses(mesures)',
    )
    .in('id', tentativeIds)
  for (const ligne of (data ?? []) as unknown as LigneResultat[]) {
    const evaluation = un(ligne.evaluations)
    const note = evaluation?.note_totale
    const mesures = un(ligne.analyses)?.mesures
    resultats.set(ligne.id, {
      note_totale: note === null || note === undefined ? null : Number(note),
      note_max: noteMax(evaluation?.sous_notes, evaluation?.note_max),
      mots_par_minute: mesures?.debit?.mots_par_minute ?? null,
      bequilles: mesures?.mots_bequilles?.total ?? null,
      enregistre_le: ligne.enregistre_le,
      etoiles: ligne.jeu?.resultat?.etoiles ?? null,
    })
  }
  return resultats
}

/** The whole path of the person: acts with their steps and défis. Builds the path if missing. */
export async function chargerCarte(): Promise<ActeCarte[]> {
  const parcours = await supabase.rpc('obtenir_parcours')
  if (parcours.error) throw new Error(parcours.error.message)
  const parcoursId = z.uuid().parse(parcours.data)

  const [actes, etapes] = await Promise.all([
    supabase.from('actes').select('*').eq('parcours_id', parcoursId).order('ordre'),
    supabase
      .from('etapes')
      .select('*, defis(id, cle, titre, format, points, duree_max_s, jeu)')
      .eq('parcours_id', parcoursId)
      .order('ordre_global'),
  ])
  if (actes.error) throw new Error(actes.error.message)
  if (etapes.error) throw new Error(etapes.error.message)

  const lignes = z.array(LigneEtapeSchema).parse(etapes.data)
  const resultats = await chargerResultats(
    lignes.flatMap((e) => (e.tentative_validante_id ? [e.tentative_validante_id] : [])),
  )

  return z
    .array(ActeSchema)
    .parse(actes.data)
    .map((acte, index) => ({
      ...acte,
      numero: index + 1,
      etapes: lignes
        .filter((e) => e.acte_id === acte.id)
        .map(({ defis, ...etape }) => ({
          ...etape,
          defi: defis,
          resultat: etape.tentative_validante_id
            ? (resultats.get(etape.tentative_validante_id) ?? null)
            : null,
        })),
    }))
}

/** The goals of the acts that are arcs, by act order (meeting of 12 September 2026, item 16). */
export const CLE_OBJECTIFS = ['objectifs_actes'] as const

export function useObjectifsActes(): UseQueryResult<Map<number, string>> {
  const { pret, session } = useSession()
  return useQuery({
    queryKey: CLE_OBJECTIFS,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('modeles_actes')
        .select('ordre, objectif')
        .not('objectif', 'is', null)
      if (error) throw new Error(error.message)
      const lignes = z
        .array(z.object({ ordre: z.int(), objectif: z.string().nullable() }))
        .parse(data ?? [])
      return new Map(
        lignes.flatMap((l) => (l.objectif && l.objectif.trim() ? [[l.ordre, l.objectif]] : [])),
      )
    },
    enabled: pret && session !== null,
    staleTime: 5 * 60_000,
  })
}

export function useCarte(): UseQueryResult<ActeCarte[]> {
  const { pret, session } = useSession()
  return useQuery({
    queryKey: CLE_CARTE,
    queryFn: chargerCarte,
    enabled: pret && session !== null,
    staleTime: 30_000,
  })
}

export async function marquerRattrapageVu(etapeId: string): Promise<void> {
  const { error } = await supabase.rpc('marquer_rattrapage_vu', { p_etape_id: etapeId })
  if (error) throw new Error(error.message)
}

export async function chargerExerciceParId(exerciceId: string): Promise<Exercice | null> {
  const { data, error } = await supabase
    .from('exercices')
    .select('*')
    .eq('id', exerciceId)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data ? ExerciceSchema.parse(data) : null
}

/**
 * Which of a compétence's exercises a step gets: the steps of that compétence earlier in the path
 * took one each, in order, so someone stuck on two défis of one compétence is not given the same
 * exercise twice while there are others.
 */
export function choisirExercice<T>(exercices: readonly T[], etapesAvant: number): T | null {
  if (exercices.length === 0) return null
  return exercices[etapesAvant % exercices.length] ?? null
}

/** The remediation exercise for a step, among the active ones of its défi's compétence. */
export async function chargerExercice(
  etape: { parcours_id: string; ordre_global: number },
  competence: string,
): Promise<Exercice | null> {
  const [exercices, avant] = await Promise.all([
    supabase
      .from('exercices')
      .select('*')
      .eq('competence', competence)
      .eq('actif', true)
      .order('cree_le')
      .order('id'),
    supabase
      .from('etapes')
      .select('id, defis!inner(competence)')
      .eq('parcours_id', etape.parcours_id)
      .lt('ordre_global', etape.ordre_global)
      .eq('defis.competence', competence),
  ])
  if (exercices.error) throw new Error(exercices.error.message)
  if (avant.error) throw new Error(avant.error.message)
  return choisirExercice(
    z.array(ExerciceSchema).parse(exercices.data ?? []),
    avant.data?.length ?? 0,
  )
}

// The brief (B3) and the recording (B4) of one step ------------------------------------

export interface Brief {
  etape: Etape
  defi: Defi
  acte: Acte & { numero: number }
  /** Steps in the act, to say "défi 3 sur 5". */
  nb_etapes_acte: number
}

export const cleBrief = (etapeId: string) => ['brief', etapeId] as const

const LigneBriefSchema = EtapeSchema.extend({ defis: DefiSchema, actes: ActeSchema })

export async function chargerBrief(etapeId: string): Promise<Brief | null> {
  const { data, error } = await supabase
    .from('etapes')
    .select('*, defis(*), actes(*)')
    .eq('id', etapeId)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return null
  const { defis, actes, ...etape } = LigneBriefSchema.parse(data)
  const [total, avant] = await Promise.all([
    supabase
      .from('etapes')
      .select('id', { count: 'exact', head: true })
      .eq('acte_id', etape.acte_id),
    supabase
      .from('actes')
      .select('id', { count: 'exact', head: true })
      .eq('parcours_id', etape.parcours_id)
      .lt('ordre', actes.ordre),
  ])
  if (total.error) throw new Error(total.error.message)
  if (avant.error) throw new Error(avant.error.message)
  return {
    etape,
    defi: defis,
    acte: { ...actes, numero: (avant.count ?? 0) + 1 },
    nb_etapes_acte: total.count ?? 0,
  }
}

export function useBrief(etapeId: string | null): UseQueryResult<Brief | null> {
  const { pret, session } = useSession()
  return useQuery({
    queryKey: cleBrief(etapeId ?? ''),
    queryFn: () => chargerBrief(etapeId ?? ''),
    enabled: pret && session !== null && etapeId !== null,
    staleTime: 60_000,
  })
}

// The feedback of one take (B5, H2, H3) -----------------------------------------------

export interface Retour {
  id: string
  type: string
  /** The duel this take answers, when it is a duel take. */
  duel_id: string | null
  statut: StatutTentative
  resultat: ResultatTentative | null
  enregistre_le: string
  mesures: Mesures | null
  /** What was said, with the word times: the only thing kept of the voice besides the measures. */
  transcription: Transcription | null
  evaluation: {
    note_totale: number | null
    note_max: number | null
    seuil_reussite: number | null
    sous_notes: SousNotes
    points_forts: PointRemarquable[]
    axes_travail: PointRemarquable[]
    /** What the model noticed and no criterion covers: Bulle says it, it never enters the note. */
    hors_grille: { sujet: string; remarque: string }[]
    /** The written feedback, quoted from the take. Null on takes analysed before 2026-11-12. */
    redaction: RetourEcrit | null
  } | null
  /** Names of the criteria of the grid used, by key, for the H2 list. */
  criteres: Record<string, string>
  etape: (Etape & { defi: Defi; acte: Acte; nb_etapes_acte: number }) | null
  /** The score of a game played out loud, once the analysis has heard it. */
  jeu: ResultatJeu | null
}

export const cleRetour = (tentativeId: string) => ['retour', tentativeId] as const

type LigneRetour = {
  id: string
  jeu?: unknown
  type: string
  duel_id: string | null
  statut: StatutTentative
  resultat: ResultatTentative | null
  enregistre_le: string
  analyses: LigneAnalyse | LigneAnalyse[] | null
  evaluations: LigneEvaluation | LigneEvaluation[] | null
  etapes: unknown
}

type LigneAnalyse = { mesures: unknown; transcription?: unknown }
type LigneEvaluation = {
  grille_id: string | null
  note_totale: number | string | null
  note_max?: number | string | null
  seuil_reussite: number | string | null
  sous_notes: unknown
  points_forts: unknown
  axes_travail: unknown
  hors_grille: unknown
  redaction?: unknown
}

function nombreOuNull(valeur: number | string | null | undefined): number | null {
  if (valeur === null || valeur === undefined) return null
  const n = Number(valeur)
  return Number.isFinite(n) ? n : null
}

const PointsSchema = z.array(
  z.object({ critere: z.string(), mesure: z.string(), valeur: z.number() }),
)
const HorsGrilleSchema = z.array(z.object({ sujet: z.string(), remarque: z.string().min(1) }))

export async function chargerRetour(tentativeId: string): Promise<Retour | null> {
  const { data, error } = await supabase
    .from('tentatives')
    .select(
      'id, type, duel_id, statut, resultat, enregistre_le, jeu, analyses(mesures, transcription), evaluations(grille_id, note_totale, note_max, seuil_reussite, sous_notes, points_forts, axes_travail, hors_grille, redaction), etapes!tentatives_etape_id_fkey(*, defis(*), actes(*))',
    )
    .eq('id', tentativeId)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return null
  const ligne = data as unknown as LigneRetour

  const analyse = un(ligne.analyses)
  const mesuresLues = MesuresSchema.safeParse(analyse?.mesures)
  const transcriptionLue = TranscriptionSchema.safeParse(analyse?.transcription)
  const evaluation = un(ligne.evaluations)
  // A feedback this build cannot read is left out rather than half shown.
  const redaction = RetourEcritSchema.safeParse(evaluation?.redaction)
  const sousNotes = SousNotesSchema.safeParse(evaluation?.sous_notes)
  const etapeLue = LigneBriefSchema.safeParse(un(ligne.etapes as never))

  let etape: Retour['etape'] = null
  if (etapeLue.success) {
    const { defis, actes, ...reste } = etapeLue.data
    const total = await supabase
      .from('etapes')
      .select('id', { count: 'exact', head: true })
      .eq('acte_id', reste.acte_id)
    etape = { ...reste, defi: defis, acte: actes, nb_etapes_acte: total.count ?? 0 }
  }

  let criteres: Record<string, string> = {}
  if (evaluation?.grille_id) {
    const { data: lignes } = await supabase
      .from('criteres_grille')
      .select('cle, nom')
      .eq('grille_id', evaluation.grille_id)
      .order('ordre')
    criteres = Object.fromEntries(
      ((lignes ?? []) as { cle: string; nom: string }[]).map((c) => [c.cle, c.nom]),
    )
  }

  return {
    id: ligne.id,
    type: ligne.type,
    duel_id: ligne.duel_id ?? null,
    statut: ligne.statut,
    resultat: ligne.resultat,
    enregistre_le: ligne.enregistre_le,
    mesures: mesuresLues.success ? mesuresLues.data : null,
    transcription: transcriptionLue.success ? transcriptionLue.data : null,
    evaluation: evaluation
      ? {
          note_totale: nombreOuNull(evaluation.note_totale),
          note_max: noteMax(evaluation.sous_notes, evaluation.note_max),
          seuil_reussite: nombreOuNull(evaluation.seuil_reussite),
          sous_notes: sousNotes.success ? sousNotes.data : {},
          points_forts: PointsSchema.catch([]).parse(evaluation.points_forts),
          axes_travail: PointsSchema.catch([]).parse(evaluation.axes_travail),
          hors_grille: HorsGrilleSchema.catch([]).parse(evaluation.hors_grille),
          redaction: redaction.success ? redaction.data : null,
        }
      : null,
    criteres,
    etape,
    jeu: (() => {
      const lu = ResultatJeuSchema.safeParse((ligne.jeu as { resultat?: unknown } | null)?.resultat)
      return lu.success ? lu.data : null
    })(),
  }
}

export function useRetour(tentativeId: string | null): UseQueryResult<Retour | null> {
  const { pret, session } = useSession()
  return useQuery({
    queryKey: cleRetour(tentativeId ?? ''),
    queryFn: () => chargerRetour(tentativeId ?? ''),
    enabled: pret && session !== null && tentativeId !== null,
    staleTime: 0,
  })
}
