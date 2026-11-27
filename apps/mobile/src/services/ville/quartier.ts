// Le quartier (docs/VILLE.md, 2026-11-27): the people who play La Ville, each in a house at a
// permanent address. `voisins_ville()` answers who lives in the person's city; a house's sheet
// shows one of them and lets the person challenge, report or block them. Nothing exists of it
// unless the `ville` and `quartier` flags are both on, and nobody here is ever invented.
import {
  adresseDe,
  ApparenceSchema,
  DETAIL_SIGNALEMENT_MAX,
  DuelSchema,
  lireRefusArene,
  type AdresseQuartier,
  type MotifSignalement,
} from '@leq/domaine'
import type { Voisin } from '@leq/ville/protocole'
import { useQuery, type QueryClient, type UseQueryResult } from '@tanstack/react-query'
import { z } from 'zod'

import { t } from '@/i18n/fr'

import { ErreurArene, invaliderArene } from '../arene'
import { useDrapeaux } from '../configuration'
import { supabase, useSession } from '../supabase'

import { versApparence } from './apparence'

export { adresseDe, type AdresseQuartier }

export const CLE_VOISINS = ['voisins_ville'] as const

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

const VoisinVuSchema = z.object({
  id: z.string(),
  /** Null unless the player publishes under their first name. */
  prenom: z.string().nullable(),
  adresse: z.number().int().positive(),
  apparence: ApparenceSchema,
  accord: z.enum(['il', 'elle']).nullable(),
  /** Their best career, as its key and the rank reached; null before any. */
  carriere: z.object({ cle: z.string(), rang: z.number() }).nullable(),
  victoires: z.number(),
  /** The three strongest skills. */
  competences: z.array(z.object({ competence: z.string(), points: z.number() })).default([]),
  /** The last three scenes won. */
  recentes: z
    .array(
      z.object({
        scenario_id: z.string(),
        titre: z.string(),
        lieu: z.string(),
        rang: z.number(),
        joue_le: z.string(),
      }),
    )
    .default([]),
  /** The duel open between the person and this player, if there is one. */
  duel_en_cours: z.string().nullable(),
})
export type VoisinVu = z.infer<typeof VoisinVuSchema>

/**
 * The rows of `voisins_ville()`, each read on its own: one malformed row (a character saved by
 * an older build) leaves that house out instead of emptying the whole neighbourhood.
 */
export function lireVoisins(data: unknown): VoisinVu[] {
  if (!Array.isArray(data)) return []
  const lus: VoisinVu[] = []
  for (const ligne of data) {
    const lu = VoisinVuSchema.safeParse(ligne)
    if (lu.success) lus.push(lu.data)
  }
  return lus
}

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

/** « 14 rue des Tilleuls ». */
export function texteAdresse(adresse: number): string {
  const { numero, rue } = adresseDe(adresse)
  return t('ville.quartier.adresse', { numero: String(numero), rue })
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

/** The neighbourhood as the map builds it: the lots nearest home go to the first houses. */
export function voisinsPourCarte(voisins: readonly VoisinVu[]): Voisin[] {
  return voisins.map((v, rang) => ({
    cle: cleVoisin(v.id),
    libelle: libelleVoisin(v),
    apparence: versApparence(v.apparence),
    rang,
  }))
}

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
 * Blocks that player: each leaves the other's city. Their house leaves the map at once, before
 * the neighbourhood is read again.
 */
export async function bloquerJoueur(joueur: string, client: QueryClient): Promise<void> {
  const { error } = await supabase.rpc('bloquer_joueur', { p_joueur: joueur })
  if (error) throw new Error(error.message)
  client.setQueryData<VoisinVu[]>(CLE_VOISINS, (voisins) => voisins?.filter((v) => v.id !== joueur))
  invaliderVoisins(client)
  invaliderArene(client)
}

/**
 * Reports that player to the admin's « Signalements ». A report already open from the person on
 * the same player counts as sent: the database keeps one per author and target.
 */
export async function signalerJoueur(signalement: {
  joueur: string
  motif: MotifSignalement
  detail?: string | null
}): Promise<void> {
  const detail = signalement.detail?.trim().slice(0, DETAIL_SIGNALEMENT_MAX) || null
  const { error } = await supabase.rpc('signaler_joueur', {
    p_joueur: signalement.joueur,
    p_motif: signalement.motif,
    p_detail: detail,
  })
  if (!error) return
  if (error.code === '23505' || /deja_signale/.test(error.message)) return
  throw new Error(error.message)
}
