// The Arena and duels, seen from the phone (C1 to C8). Everything goes through the database
// functions of migration 0010: the rules are there, not here. The tab only exists when the
// `arene` flag is on, and "Mes duels" only when `duels` is on.
import {
  ClassementAreneSchema,
  DuelParJetonSchema,
  DuelSchema,
  DuelVueSchema,
  lireRefusArene,
  lireRefusQuartier,
  PaireAVoterSchema,
  PrisePubliqueSchema,
  SujetAreneSchema,
  type ClassementArene,
  type Duel,
  type DuelVue,
  type PaireAVoter,
  type PrisePublique,
  type RefusArene,
  type RefusQuartier,
  type SujetArene,
} from '@leq/domaine'

import { useQuery, type QueryClient, type UseQueryResult } from '@tanstack/react-query'
import { z } from 'zod'

import { t, type CleTexte } from '@/i18n/fr'

import { useDrapeaux } from './configuration'
import { supabase, useSession } from './supabase'
import { useMaVille } from './ville/donnees'

export type { PaireAVoter, RefusArene, SujetArene, Duel, DuelVue, ClassementArene, PrisePublique }

export const CLE_SUJET = ['sujet_arene'] as const
export const CLE_MA_PRISE = ['ma_prise_arene'] as const
export const CLE_CLASSEMENT = ['classement_arene'] as const
export const CLE_PAIRE = ['paire_a_voter'] as const
export const CLE_DUELS = ['duels'] as const
export const CLE_MES_DUELS = ['mes_duels'] as const
export const CLE_DERNIER_CLOS = ['dernier_sujet_arene_clos'] as const
export const CLE_PODIUM = ['podium_arene'] as const
export const CLE_PASSAGES_DUEL = ['passages_duel'] as const

export class ErreurArene extends Error {
  constructor(
    readonly refus: RefusArene | null,
    message: string,
  ) {
    super(message)
  }
}

const MESSAGES_REFUS: Readonly<Record<RefusArene, CleTexte>> = {
  compte_requis: 'arene.refusCompteRequis',
  compte_suspendu: 'arene.refusCompteSuspendu',
  tentative_introuvable: 'arene.refusInconnu',
  type_incompatible: 'arene.refusInconnu',
  analyse_incomplete: 'arene.refusAnalyseIncomplete',
  aucun_sujet: 'arene.refusAucunSujet',
  deja_publie: 'arene.refusDejaPublie',
  duel_introuvable: 'arene.refusInconnu',
  deja_vote: 'arene.refusDejaVote',
  vote_sur_soi: 'arene.refusVoteSurSoi',
  parle_d_abord: 'arene.refusParleDAbord',
  paire_invalide: 'arene.refusInconnu',
  prise_introuvable: 'arene.refusInconnu',
  duel_clos: 'arene.refusDuelClos',
  prenom_requis: 'arene.refusPrenomRequis',
  email_requis: 'arene.refusEmailRequis',
  duel_expire: 'arene.refusDuelExpire',
  duel_sur_soi: 'arene.refusDuelSurSoi',
  duel_complet: 'arene.refusDuelComplet',
  sujet_requis: 'duel.erreurCreation',
  sujet_ferme: 'arene.refusSujetFerme',
  duels_eteints: 'arene.refusDuelsEteints',
}

/**
 * The neighbourhood's refusals (`defier_joueur`, `bloquer_joueur`, `signaler_joueur`). The ones
 * no screen can provoke (oneself, a reason or a detail the phone never sends) read as unknown.
 */
const MESSAGES_REFUS_QUARTIER: Readonly<Record<RefusQuartier, CleTexte>> = {
  quartier_eteint: 'arene.refusQuartierEteint',
  joueur_introuvable: 'arene.refusJoueurIntrouvable',
  hors_du_quartier: 'arene.refusHorsDuQuartier',
  duel_en_cours: 'arene.refusDuelEnCours',
  trop_de_defis: 'arene.refusTropDeDefis',
  blocage_sur_soi: 'arene.refusInconnu',
  signalement_sur_soi: 'arene.refusInconnu',
  motif_inconnu: 'arene.refusInconnu',
  detail_trop_long: 'arene.refusInconnu',
  deja_signale: 'arene.refusInconnu',
}

/** The sentence to show for a refusal of the database, in the person's words. */
export function messageRefus(erreur: unknown): string {
  const quartier = erreur instanceof Error ? lireRefusQuartier(erreur.message) : null
  if (quartier) return t(MESSAGES_REFUS_QUARTIER[quartier])
  const refus = erreur instanceof ErreurArene ? erreur.refus : null
  return t(refus ? MESSAGES_REFUS[refus] : 'arene.refusInconnu')
}

function echouer(message: string): never {
  throw new ErreurArene(lireRefusArene(message), message)
}

/** The subject of the week, or null when the bank is empty. */
/**
 * The subject a function answered, or null. With no subject open, Postgres answers a row whose
 * every field is null rather than no row: parsing it threw, the query retried for seconds, and
 * the Arena showed its loading state all that time before saying there was no subject.
 */
export function premiereLigne(data: unknown): SujetArene | null {
  const ligne = (Array.isArray(data) ? (data[0] ?? null) : data) as { id?: unknown } | null
  return ligne && ligne.id ? SujetAreneSchema.parse(ligne) : null
}

export async function chargerSujet(): Promise<SujetArene | null> {
  const { data, error } = await supabase.rpc('sujet_arene_actif')
  if (error) echouer(error.message)
  return premiereLigne(data)
}

/**
 * The caller's own take on the active subject, if they have spoken. A take the person withdrew
 * themselves no longer counts: the card offers to record again, as « le retirer » promised.
 * The latest one wins when a withdrawn take sits beside a newer one.
 */
export async function chargerMaPrise(sujetId: string | null): Promise<PrisePublique | null> {
  if (!sujetId) return null
  const { data: session } = await supabase.auth.getSession()
  const uid = session.session?.user.id
  if (!uid) return null
  const { data, error } = await supabase
    .from('prises_publiques')
    .select('*')
    .eq('sujet_id', sujetId)
    .eq('utilisateur_id', uid)
    .or('retiree_par.is.null,retiree_par.neq.personne')
    .order('cree_le', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) echouer(error.message)
  return data ? PrisePubliqueSchema.parse(data) : null
}

/** The person withdraws their own passage while the subject is open. */
export async function retirerMaPrise(priseId: string): Promise<void> {
  const { error } = await supabase.rpc('retirer_ma_prise', { p_prise: priseId })
  if (error) echouer(error.message)
}

/** The ranking of the active week, or of the week whose identifier is given (C8). */
export async function chargerClassement(sujetId?: string | null): Promise<ClassementArene> {
  const { data, error } = await supabase.rpc('classement_arene', {
    p_sujet: sujetId ?? null,
  })
  if (error) echouer(error.message)
  return ClassementAreneSchema.parse(data)
}

/** One subject by its identifier: the podium of a closed week needs its wording. */
export async function chargerSujetParId(sujetId: string): Promise<SujetArene | null> {
  const { data, error } = await supabase
    .from('sujets_arene')
    .select('*')
    .eq('id', sujetId)
    .maybeSingle()
  if (error) echouer(error.message)
  return data ? SujetAreneSchema.parse(data) : null
}

/** The week that closed most recently, or null while none has. */
export async function chargerDernierSujetClos(): Promise<SujetArene | null> {
  const { data, error } = await supabase.rpc('dernier_sujet_arene_clos')
  if (error) echouer(error.message)
  return premiereLigne(data)
}

export async function chargerPaire(): Promise<PaireAVoter> {
  const { data, error } = await supabase.rpc('paire_a_voter')
  if (error) echouer(error.message)
  return PaireAVoterSchema.parse(data)
}

export async function voter(gagnante: string, perdante: string): Promise<void> {
  const { error } = await supabase.rpc('voter', { p_gagnante: gagnante, p_perdante: perdante })
  if (error) echouer(error.message)
}

/** Makes an analysed take public: the deliberate gesture of chapter 11. */
export async function publierPrise(tentativeId: string): Promise<string> {
  const { data, error } = await supabase.rpc('publier_prise', { p_tentative_id: tentativeId })
  if (error) echouer(error.message)
  return z.uuid().parse(data)
}

/** The caller's duels as the screens read them: the other side, who has spoken, what may be heard. */
export async function chargerMesDuels(): Promise<DuelVue[]> {
  const { data, error } = await supabase.rpc('mes_duels')
  if (error) echouer(error.message)
  return z.array(DuelVueSchema).parse(data ?? [])
}

export async function chargerDuels(): Promise<Duel[]> {
  const { data, error } = await supabase
    .from('duels')
    .select('*')
    .order('cree_le', { ascending: false })
  if (error) echouer(error.message)
  return z.array(DuelSchema).parse(data)
}

export async function creerDuel(sujet: string): Promise<Duel> {
  const { data, error } = await supabase.rpc('creer_duel', { p_sujet: sujet })
  if (error) echouer(error.message)
  const ligne = Array.isArray(data) ? data[0] : data
  return DuelSchema.parse(ligne)
}

export async function lireDuelParJeton(jeton: string) {
  const { data, error } = await supabase.rpc('lire_duel_par_jeton', { p_jeton: jeton })
  if (error) echouer(error.message)
  return DuelParJetonSchema.parse(data)
}

export async function rejoindreDuel(jeton: string): Promise<string> {
  const { data, error } = await supabase.rpc('rejoindre_duel', { p_jeton: jeton })
  if (error) echouer(error.message)
  return z.uuid().parse(data)
}

function useRequete<T>(
  cle: readonly string[],
  charger: () => Promise<T>,
  actif = true,
): UseQueryResult<T> {
  const { pret, session } = useSession()
  return useQuery({
    queryKey: cle,
    queryFn: charger,
    enabled: pret && session !== null && actif,
    staleTime: 60_000,
  })
}

export const useSujet = (actif = true) => useRequete(CLE_SUJET, chargerSujet, actif)
export const useClassement = () => useRequete(CLE_CLASSEMENT, () => chargerClassement())
export const useDernierSujetClos = () => useRequete(CLE_DERNIER_CLOS, chargerDernierSujetClos)

/** C8: a closed week, its wording and its ranking read together. */
/**
 * The line under « Pas de sujet cette semaine. », on the tab and at the end of the votes. It
 * points to what can be done today instead: the défi of the day, or with La Ville the scene of
 * the day. Without one (every scene won), there is nothing to add and the title stands alone.
 */
export function useCorpsSansSujet(): string | null {
  const drapeaux = useDrapeaux()
  const ville = drapeaux.data?.ville === true
  const maVille = useMaVille(ville)
  if (!ville) return t('arene.aucunSujetCorps')
  return maVille.data?.affaire_du_jour ? t('arene.aucunSujetCorpsVille') : null
}

export function usePodium(sujetId: string) {
  return useRequete([...CLE_PODIUM, sujetId], async () => {
    const [sujet, classement] = await Promise.all([
      chargerSujetParId(sujetId),
      chargerClassement(sujetId),
    ])
    return { sujet, classement }
  })
}
export const useDuels = (actif = true) => useRequete(CLE_DUELS, chargerDuels, actif)
export const useMesDuels = (actif = true) => useRequete(CLE_MES_DUELS, chargerMesDuels, actif)
export function useMaPrise(sujetId: string | null) {
  return useRequete(
    [...CLE_MA_PRISE, sujetId ?? ''],
    () => chargerMaPrise(sujetId),
    sujetId !== null,
  )
}

/** The two takes of a duel: mine and theirs, with the path to listen to each. */
const PassageDuelSchema = z.object({
  id: z.string(),
  utilisateur_id: z.string(),
  chemin_audio: z.string().nullable(),
})
export type PassageDuel = z.infer<typeof PassageDuelSchema>

/**
 * C6 reads this before it decides what to offer. Its failure used to be dropped, so a network
 * error looked exactly like "you have not spoken yet": the screen offered to record a take that
 * already existed.
 */
export function usePassagesDuel(duelId: string | null) {
  return useRequete(
    [...CLE_PASSAGES_DUEL, duelId ?? ''],
    async () => {
      const { data, error } = await supabase
        .from('prises_publiques')
        .select('id, utilisateur_id, chemin_audio')
        .eq('duel_id', duelId ?? '')
      if (error) throw new ErreurArene(null, error.message)
      return PassageDuelSchema.array().parse(data ?? [])
    },
    duelId !== null,
  )
}

export function invaliderArene(client: QueryClient): void {
  for (const cle of [
    CLE_SUJET,
    CLE_MA_PRISE,
    CLE_CLASSEMENT,
    CLE_PAIRE,
    CLE_DUELS,
    CLE_MES_DUELS,
    CLE_DERNIER_CLOS,
    CLE_PODIUM,
    CLE_PASSAGES_DUEL,
  ]) {
    void client.invalidateQueries({ queryKey: cle })
  }
}

/** "Jour 3 sur 7" of the mockup: which day of the subject's week we are on. */
export function jourDuSujet(
  sujet: Pick<SujetArene, 'actif_le'>,
  jours = 7,
  maintenant = new Date(),
): number {
  if (!sujet.actif_le) return 1
  const debut = Date.parse(sujet.actif_le)
  if (!Number.isFinite(debut)) return 1
  const passes = Math.floor((maintenant.getTime() - debut) / 86_400_000)
  return Math.min(Math.max(passes + 1, 1), jours)
}
