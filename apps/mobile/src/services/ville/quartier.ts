// Le quartier (docs/VILLE.md, 2026-11-27): the people who play La Ville, each in a house at a
// permanent address. `voisins_ville()` answers who lives in the person's city; a house's sheet
// shows one of them and lets the person challenge, report or block them. Nothing exists of it
// unless the `ville` and `quartier` flags are both on, and nobody here is ever invented.
import {
  adresseDe,
  BlocageVuSchema,
  DuelSchema,
  lireRefusArene,
  lireRefusQuartier,
  lireVoisinsVille,
  LONGUEUR_MAX_DETAIL_SIGNALEMENT,
  type BlocageVu,
  type MotifSignalement,
  type VoisinVille,
} from '@leq/domaine'
import type { Voisin } from '@leq/ville/protocole'
import { useQuery, type QueryClient, type UseQueryResult } from '@tanstack/react-query'

import { t } from '@/i18n/fr'

import { ErreurArene, invaliderArene } from '../arene'
import { useDrapeaux } from '../configuration'
import { supabase, useSession } from '../supabase'

import { texteAdresse } from './adresse'
import { versApparence } from './apparence'

export { adresseDe, texteAdresse, type BlocageVu }

export const CLE_VOISINS = ['voisins_ville'] as const
export const CLE_BLOCAGES = ['mes_blocages'] as const

/** A house's key on the map: `voisin:` and the player's id (packages/ville, `Voisin.cle`). */
export const PREFIXE_VOISIN = 'voisin:'

export function cleVoisin(id: string): string {
  return `${PREFIXE_VOISIN}${id}`
}

/** The player's id behind a key of the map, or null for a place. */
export function idDeCleVoisin(cle: string | null): string | null {
  if (!cle || !cle.startsWith(PREFIXE_VOISIN)) return null
  return cle.slice(PREFIXE_VOISIN.length) || null
}

/** A house of the person's city, as `voisins_ville()` answers it (`@leq/domaine`). */
export type VoisinVu = VoisinVille

/**
 * The rows of `voisins_ville()`, each read on its own: one malformed row (a character saved by
 * an older build) leaves that house out instead of emptying the whole neighbourhood.
 */
export const lireVoisins = lireVoisinsVille

export async function chargerVoisins(): Promise<VoisinVu[]> {
  const { data, error } = await supabase.rpc('voisins_ville')
  if (error) throw new Error(error.message)
  return lireVoisins(data)
}

const AUCUN: VoisinVu[] = []

export interface Voisinage {
  /** Both flags on: the neighbourhood exists. */
  actif: boolean
  /** The houses, in their order (open duels first, then the most recent players). */
  voisins: VoisinVu[]
  requete: UseQueryResult<VoisinVu[]>
}

/**
 * The people of the person's city. With `ville` or `quartier` off nothing is asked and the list
 * is empty, even when an earlier answer is still in the cache: a flag turned off live takes the
 * houses out at once.
 */
export function useVoisins(): Voisinage {
  const drapeaux = useDrapeaux()
  const { pret, session } = useSession()
  const actif = drapeaux.data?.ville === true && drapeaux.data?.quartier === true
  const requete = useQuery({
    queryKey: CLE_VOISINS,
    queryFn: chargerVoisins,
    enabled: actif && pret && session !== null,
    staleTime: 60_000,
  })
  return { actif, voisins: actif ? (requete.data ?? AUCUN) : AUCUN, requete }
}

export const CLE_MA_MAISON = ['ma_maison'] as const

/**
 * What keeps the person's own house out of the neighbourhood (`ma_maison()`): no character yet,
 * the house hidden in Réglages, or no scene finished. Until it stands, nobody can be challenged
 * from a house (`hors_du_quartier`).
 */
export type ManqueMaison = 'personnage' | 'cachee' | 'partie'

export async function chargerMaMaison(): Promise<ManqueMaison | null> {
  const { data, error } = await supabase.rpc('ma_maison')
  if (error) throw new Error(error.message)
  return data === 'personnage' || data === 'cachee' || data === 'partie' ? data : null
}

/** The person's own house, under the neighbourhood's two flags; read again with the houses. */
export function useMaMaison(): UseQueryResult<ManqueMaison | null> {
  const drapeaux = useDrapeaux()
  const { pret, session } = useSession()
  const actif = drapeaux.data?.ville === true && drapeaux.data?.quartier === true
  return useQuery({
    queryKey: CLE_MA_MAISON,
    queryFn: chargerMaMaison,
    enabled: actif && pret && session !== null,
    staleTime: 60_000,
  })
}

/** The sign on the house: the first name, or the address when the player shows none. */
export function libelleVoisin(v: Pick<VoisinVu, 'prenom' | 'adresse'>): string {
  return v.prenom?.trim() || texteAdresse(v.adresse)
}

/**
 * The title of a duel with a known opponent: « Défier Camille », or « Défier le 14 rue des
 * Tilleuls » for a player who shows no first name. Without the player at hand (the neighbourhood
 * read again meanwhile), the name the house's sheet passed.
 */
export function titreDefi(
  adversaire: Pick<VoisinVu, 'prenom' | 'adresse'> | null,
  nom: string | null,
): string {
  const prenom = adversaire?.prenom?.trim()
  if (prenom) return t('duel.defierTitre', { nom: prenom })
  if (adversaire) return t('duel.defierAdresse', { adresse: texteAdresse(adversaire.adresse) })
  return nom ? t('duel.defierTitre', { nom }) : t('duel.nouveauTitre')
}

/**
 * The neighbourhood as the map builds it. A house keeps its lot only while its rank stays the
 * same, and `voisins_ville()` reorders whenever someone plays (open duels, then the latest
 * play): so the rank follows the address, which never moves, and a house stays where it stands
 * while its owner stays in the list. Rank 0 gets the lot nearest home.
 */
export function voisinsPourCarte(voisins: readonly VoisinVu[]): Voisin[] {
  return [...voisins]
    .sort((a, b) => a.adresse - b.adresse)
    .map((v, rang) => ({
      cle: cleVoisin(v.id),
      libelle: libelleVoisin(v),
      apparence: versApparence(v.apparence),
      rang,
    }))
}

/** A refusal of the database, kept with its code so `messageRefus` can say it. */
function refuser(message: string): never {
  throw new ErreurArene(lireRefusArene(message), message)
}

function invaliderVoisins(client: QueryClient): void {
  void client.invalidateQueries({ queryKey: CLE_VOISINS })
}

/**
 * A duel with that player as the opponent from the start (`defier_joueur`): no link to send,
 * they are pushed and answer in the app. Answers the new duel's id.
 */
export async function defierJoueur(
  joueur: string,
  sujet: string,
  client: QueryClient,
): Promise<string> {
  const { data, error } = await supabase.rpc('defier_joueur', { p_joueur: joueur, p_sujet: sujet })
  if (error) refuser(error.message)
  const ligne = Array.isArray(data) ? data[0] : data
  const { id } = DuelSchema.pick({ id: true }).parse(ligne)
  invaliderArene(client)
  invaliderVoisins(client)
  return id
}

/**
 * Blocks that player: each leaves the other's city, and a duel open between them ends. Their
 * house leaves the map at once, before the neighbourhood is read again.
 */
export async function bloquerJoueur(joueur: string, client: QueryClient): Promise<void> {
  const { error } = await supabase.rpc('bloquer_joueur', { p_joueur: joueur })
  if (error) throw new Error(error.message)
  client.setQueryData<VoisinVu[]>(CLE_VOISINS, (voisins) => voisins?.filter((v) => v.id !== joueur))
  invaliderVoisins(client)
  invaliderArene(client)
  void client.invalidateQueries({ queryKey: CLE_BLOCAGES })
}

/** The people the person blocked, newest first, named as their house names them. */
export async function chargerBlocages(): Promise<BlocageVu[]> {
  const { data, error } = await supabase.rpc('mes_blocages')
  if (error) throw new Error(error.message)
  if (!Array.isArray(data)) return []
  return data.flatMap((ligne: unknown) => {
    const lu = BlocageVuSchema.safeParse(ligne)
    return lu.success ? [lu.data] : []
  })
}

/** The person's blocks, under the same two flags as the neighbourhood (Réglages). */
export function useBlocages(): UseQueryResult<BlocageVu[]> & { actif: boolean } {
  const drapeaux = useDrapeaux()
  const { pret, session } = useSession()
  const actif = drapeaux.data?.ville === true && drapeaux.data?.quartier === true
  const requete = useQuery({
    queryKey: CLE_BLOCAGES,
    queryFn: chargerBlocages,
    enabled: actif && pret && session !== null,
    staleTime: 60_000,
  })
  return Object.assign(requete, { actif })
}

/** Lifts a block: each may find the other's house in their city again. */
export async function debloquerJoueur(joueur: string, client: QueryClient): Promise<void> {
  const { error } = await supabase.rpc('debloquer_joueur', { p_joueur: joueur })
  if (error) throw new Error(error.message)
  client.setQueryData<BlocageVu[]>(CLE_BLOCAGES, (blocages) =>
    blocages?.filter((b) => b.id !== joueur),
  )
  void client.invalidateQueries({ queryKey: CLE_BLOCAGES })
  invaliderVoisins(client)
}

/**
 * Reports that player to the admin's « Signalements ». A report already open from the person on
 * the same player counts as sent (`deja_signale`): the database keeps one per author and target.
 */
export async function signalerJoueur(signalement: {
  joueur: string
  motif: MotifSignalement
  detail?: string | null
}): Promise<void> {
  const detail = signalement.detail?.trim().slice(0, LONGUEUR_MAX_DETAIL_SIGNALEMENT) || null
  const { error } = await supabase.rpc('signaler_joueur', {
    p_joueur: signalement.joueur,
    p_motif: signalement.motif,
    p_detail: detail,
  })
  if (!error) return
  if (lireRefusQuartier(error.message) === 'deja_signale') return
  throw new Error(error.message)
}
