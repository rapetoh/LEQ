// La Ville seen from the phone: the city in one call (`ma_ville()`), an activity's scenarios, a
// scenario's content, the plays written to the ledger and read back, the person's character, and
// the server's help (the judge of phrases, a character's reply, a written line spoken, a real
// moment prepared, the written retour of a spoken scene).
// Every progress figure is read back from the database, never counted here (ADR-009).
import {
  ApparenceSchema,
  OuvertureSchema,
  ScenarioSchema,
  type ApparenceVille,
  type Cible,
  type Moment,
  type RegistreTon,
  type RetourPartie,
  type Scenario,
} from '@leq/domaine'
import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import { useQuery, type QueryClient, type UseQueryResult } from '@tanstack/react-query'
import { z } from 'zod'

import { invaliderProgres } from '../progres'
import { supabase, useSession } from '../supabase'

import { lirePartie, lireRetour, type CorpsRetour, type PartieVue } from './partie'
import { compterSceneParlee } from './voixHaute'

export const BASE_SERVEUR = process.env.EXPO_PUBLIC_SERVEUR_URL ?? 'https://leq-serveur.fly.dev'

const LieuVuSchema = z.object({
  cle: z.string(),
  nom: z.string(),
  description: z.string(),
  contexte: z.string(),
  carriere: z.string().nullable(),
  hote: z.string().nullable(),
  bloc: z.array(z.number()).nullable(),
  reglages: z.record(z.string(), z.unknown()).nullable(),
  ouverture: OuvertureSchema,
  ordre: z.number(),
  /** Null from a database that compared a missing onboarding context: closed. */
  ouvert: z
    .boolean()
    .nullable()
    .transform((v) => v === true),
})
export type LieuVu = z.infer<typeof LieuVuSchema>

const ActiviteVueSchema = z.object({
  id: z.string(),
  cle: z.string(),
  lieu: z.string(),
  titre: z.string(),
  description: z.string(),
  mecanique: z.string(),
  competences: z.array(z.string()),
  ordre: z.number(),
  scenarios: z.number(),
  /** Of those, the scenes with a step played aloud (`scenario_parle`), since 2026-12-24. */
  parlees: z.number().optional(),
  gagnes: z.number(),
})
export type ActiviteVue = z.infer<typeof ActiviteVueSchema>

const RangCarriereSchema = z.object({
  rang: z.number(),
  titre_f: z.string(),
  titre_m: z.string(),
  seuil: z.number(),
})
const CarriereVueSchema = z.object({
  cle: z.string(),
  nom: z.string(),
  lieu: z.string(),
  rangs: z.array(RangCarriereSchema),
  reputation: z.number(),
  rang: z.number(),
})
export type CarriereVue = z.infer<typeof CarriereVueSchema>

const AffaireDuJourSchema = z.object({
  scenario_id: z.string(),
  activite_id: z.string(),
  titre: z.string(),
  accroche: z.string().nullable(),
  lieu: z.string(),
  /** The scene has a step played aloud, read from the scene itself (2026-12-24). */
  parlee: z.boolean().optional(),
})

export const MaVilleSchema = z.object({
  lieux: z.array(LieuVuSchema),
  activites: z.array(ActiviteVueSchema),
  carrieres: z.array(CarriereVueSchema),
  relations: z.record(z.string(), z.number()),
  victoires: z.number(),
  affaire_du_jour: AffaireDuJourSchema.nullable(),
  /** The tier's spoken scenes a day (0 for no limit) and the ones ended today. */
  voix_haute: z.object({ par_jour: z.number(), jouees: z.number() }).optional(),
  /** Per skill, the distinct scenes won with it, each worth the best difficulty won (1 to 4). */
  competences: z
    .array(z.object({ competence: z.string(), points: z.number(), scenes: z.number() }))
    .default([]),
  /** The last scene played these three days, and the best difficulty won on it. */
  reprendre: z
    .object({
      scenario_id: z.string(),
      titre: z.string(),
      lieu: z.string(),
      activite_id: z.string(),
      activite: z.string(),
      rang: z.number(),
      issue: z.enum(['gagnee', 'perdue']),
      joue_le: z.string(),
      meilleur_rang: z.number().nullable(),
      parlee: z.boolean().optional(),
    })
    .nullable()
    .default(null),
})
export type MaVille = z.infer<typeof MaVilleSchema>

const ScenarioVuSchema = z.object({
  id: z.string(),
  cle: z.string(),
  titre: z.string(),
  accroche: z.string().nullable(),
  origine: z.string(),
  provisoire: z.boolean(),
  meilleur_rang: z.number().nullable(),
  joues: z.number(),
})
export type ScenarioVu = z.infer<typeof ScenarioVuSchema>

export const CLE_VILLE = ['ville'] as const

export async function chargerMaVille(): Promise<MaVille> {
  const { data, error } = await supabase.rpc('ma_ville')
  if (error) throw new Error(error.message)
  return MaVilleSchema.parse(data)
}

/** `actif` false: nothing is asked of the server (a screen that needs the city only with its flag). */
export function useMaVille(actif = true): UseQueryResult<MaVille> {
  const { pret, session } = useSession()
  return useQuery({
    queryKey: CLE_VILLE,
    queryFn: chargerMaVille,
    enabled: actif && pret && session !== null,
    staleTime: 15_000,
  })
}

export function useScenariosActivite(activiteId: string | null): UseQueryResult<ScenarioVu[]> {
  const { pret, session } = useSession()
  return useQuery({
    queryKey: ['ville', 'activite', activiteId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('scenarios_activite', { p_activite: activiteId })
      if (error) throw new Error(error.message)
      return z.array(ScenarioVuSchema).parse(data)
    },
    enabled: pret && session !== null && activiteId !== null,
    staleTime: 15_000,
  })
}

export interface ScenarioCharge {
  id: string
  titre: string
  activiteId: string
  contenu: Scenario
}

export function useScenario(id: string | null): UseQueryResult<ScenarioCharge> {
  const { pret, session } = useSession()
  return useQuery({
    queryKey: ['ville', 'scenario', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('scenarios')
        .select('id, titre, activite_id, contenu')
        .eq('id', id!)
        .single()
      if (error) throw new Error(error.message)
      return {
        id: data.id as string,
        titre: data.titre as string,
        activiteId: data.activite_id as string,
        contenu: ScenarioSchema.parse(data.contenu),
      }
    },
    enabled: pret && session !== null && id !== null,
    staleTime: 60_000,
  })
}

const PersonnageRowSchema = z.object({
  cle: z.string(),
  nom: z.string(),
  apparence: ApparenceSchema,
  voix: z.string(),
})
export type PersonnageVu = z.infer<typeof PersonnageRowSchema>

/** The characters of the city, by key: how they look on stage. */
export function usePersonnages(): UseQueryResult<Map<string, PersonnageVu>> {
  const { pret, session } = useSession()
  return useQuery({
    queryKey: ['ville', 'personnages'],
    queryFn: async () => {
      const { data, error } = await supabase.from('personnages').select('cle, nom, apparence, voix')
      if (error) throw new Error(error.message)
      return new Map(
        z
          .array(PersonnageRowSchema)
          .parse(data)
          .map((p) => [p.cle, p]),
      )
    },
    enabled: pret && session !== null,
    staleTime: 10 * 60_000,
  })
}

// ── The person's character ────────────────────────────────────────────────────────────────

const ProfilVilleSchema = z.object({
  personnage: ApparenceSchema.nullable(),
  accord: z.enum(['il', 'elle']).nullable(),
})
export type ProfilVille = z.infer<typeof ProfilVilleSchema>

export function useMonPersonnage(): UseQueryResult<ProfilVille> {
  const { pret, session } = useSession()
  return useQuery({
    queryKey: ['ville', 'moi'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profils')
        .select('personnage, accord')
        .eq('id', session!.user.id)
        .single()
      if (error) throw new Error(error.message)
      return ProfilVilleSchema.parse(data)
    },
    enabled: pret && session !== null,
  })
}

export async function enregistrerPersonnage(
  uid: string,
  personnage: ApparenceVille,
  accord: 'il' | 'elle',
): Promise<void> {
  const { error } = await supabase.from('profils').update({ personnage, accord }).eq('id', uid)
  if (error) throw new Error(error.message)
}

// ── The ledger ────────────────────────────────────────────────────────────────────────────

export interface NouvellePartie {
  scenarioId: string
  activiteId: string
  rang: 1 | 2 | 3 | 4
  issue: 'gagnee' | 'perdue' | 'interrompue'
  dureeS: number
  mesures: {
    duree_parole_s: number
    blancs: number
    mots_par_minute: number | null
    bequilles: number
  }
  moments: Moment[]
  resultat: Record<string, unknown>
  parlee: boolean
  fuseau: string
}

/**
 * Writes the play; answers its id and the points it earned (0 when the scenario was already won
 * at that rank).
 */
export async function enregistrerPartie(
  uid: string,
  p: NouvellePartie,
  client: QueryClient,
): Promise<{ id: string; points: number }> {
  const { data, error } = await supabase
    .from('parties')
    .insert({
      utilisateur_id: uid,
      scenario_id: p.scenarioId,
      activite_id: p.activiteId,
      rang: p.rang,
      issue: p.issue,
      duree_s: Math.round(p.dureeS * 100) / 100,
      mesures: p.mesures,
      moments: p.moments,
      resultat: p.resultat,
      parlee: p.parlee,
      joue_le: new Date().toISOString(),
      fuseau_horaire: p.fuseau,
    })
    .select('id')
    .single()
  if (error) throw new Error(error.message)
  let points = 0
  if (p.issue === 'gagnee') {
    const { data: mouvement } = await supabase
      .from('mouvements_points')
      .select('montant')
      .eq('motif', 'ville')
      .eq('reference', data.id as string)
      .maybeSingle()
    points = Number(mouvement?.montant ?? 0)
  }
  // A spoken play counts at once, so the next scene is refused before the city is read again.
  if (p.parlee) client.setQueryData<MaVille>(CLE_VILLE, compterSceneParlee)
  void client.invalidateQueries({ queryKey: CLE_VILLE })
  invaliderProgres(client)
  return { id: data.id as string, points }
}

/**
 * Adds the written retour to a play of the person's, once (`completer_partie`); answers false
 * when the play already has one.
 */
export async function completerPartie(
  id: string,
  retour: RetourPartie,
  client: QueryClient,
): Promise<boolean> {
  const { data, error } = await supabase.rpc('completer_partie', {
    p_partie: id,
    p_retour: retour,
  })
  if (error) throw new Error(error.message)
  void client.invalidateQueries({ queryKey: clePartie(id) })
  return data === true
}

export function clePartie(id: string) {
  return ['ville', 'partie', id] as const
}

/** A past play of the person's, with its scene, activity and place, read under RLS. */
export function usePartie(id: string | null): UseQueryResult<PartieVue | null> {
  const { pret, session } = useSession()
  return useQuery({
    queryKey: clePartie(id ?? ''),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('parties')
        .select(
          'id, scenario_id, rang, issue, duree_s, mesures, moments, resultat, parlee, joue_le, scenario:scenarios(titre, contenu), activite:activites(titre, cle_lieu:lieu, lieu:lieux(nom))',
        )
        .eq('id', id!)
        .maybeSingle()
      if (error) throw new Error(error.message)
      return data ? lirePartie(data) : null
    },
    enabled: pret && session !== null && id !== null,
    staleTime: 30_000,
  })
}

// ── The server ────────────────────────────────────────────────────────────────────────────

export class ErreurServeurVille extends Error {
  constructor(
    readonly statut: number,
    message: string,
  ) {
    super(message)
  }
}

/** One request to the server; its status and its JSON body, read even when refused. */
async function envoyer<T>(
  chemin: string,
  corps: unknown,
  jeton: string,
  delaiMs: number,
): Promise<{ statut: number; ok: boolean; lu: { ok?: boolean; erreur?: string } & T }> {
  const controleur = new AbortController()
  const minuteur = setTimeout(() => controleur.abort(), delaiMs)
  try {
    const r = await fetch(`${BASE_SERVEUR}${chemin}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
      body: JSON.stringify(corps),
      signal: controleur.signal,
    })
    const lu = (await r.json().catch(() => ({}))) as { ok?: boolean; erreur?: string } & T
    return { statut: r.status, ok: r.ok && lu.ok !== false, lu }
  } finally {
    clearTimeout(minuteur)
  }
}

/**
 * A new access token after the server refused the current one; « finie » when the account
 * refuses to renew it too (the person was signed out from elsewhere, 2026-12-23): the phone then
 * signs out as well, and opens a guest session (FournisseurSession). Null when the renewal could
 * not be asked (no network): the request is worth trying again later.
 */
async function renouvelerSession(): Promise<string | 'finie' | null> {
  const { data, error } = await supabase.auth.refreshSession()
  if (data.session) return data.session.access_token
  if (error && !isAuthRetryableFetchError(error)) {
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined)
    return 'finie'
  }
  return null
}

/**
 * Posts to the server under the person's session. A 401 means the session is over: the server
 * refused the token and the account refused to renew it. Any other refusal keeps its status.
 */
async function poster<T>(chemin: string, corps: unknown, delaiMs = 15_000): Promise<T> {
  const { data } = await supabase.auth.getSession()
  const jeton = data.session?.access_token
  if (!jeton) throw new ErreurServeurVille(401, 'session')
  let r = await envoyer<T>(chemin, corps, jeton, delaiMs)
  if (r.statut === 401) {
    const nouveau = await renouvelerSession()
    if (nouveau === 'finie') throw new ErreurServeurVille(401, 'session')
    if (nouveau === null) throw new ErreurServeurVille(503, 'session_non_renouvelee')
    r = await envoyer<T>(chemin, corps, nouveau, delaiMs)
    // A token the account just renewed and the server still refuses: the fault is on our side,
    // and the request is tried again later like any network failure.
    if (r.statut === 401) throw new ErreurServeurVille(503, 'session_refusee')
  }
  if (!r.ok) throw new ErreurServeurVille(r.statut, r.lu.erreur ?? `HTTP ${r.statut}`)
  return r.lu
}

/** Which targets a finished phrase carries, read by the judge of phrases. */
export async function jugerPhrase(entree: {
  scenarioId: string
  etape: number
  question?: number
  cartes?: Cible[]
  contexte: string[]
  phrase: string
}): Promise<string[]> {
  const r = await poster<{ cites: string[] }>('/ville/phrase', {
    scenario_id: entree.scenarioId,
    etape: entree.etape,
    ...(entree.question !== undefined ? { question: entree.question } : {}),
    ...(entree.cartes ? { cartes: entree.cartes } : {}),
    contexte: entree.contexte,
    phrase: entree.phrase,
  })
  return r.cites
}

export interface TourConversation {
  qui: 'personne' | 'personnage'
  texte: string
}

export interface RepliquePersonnage {
  texte: string
  expression: 'neutre' | 'joie' | 'doute' | 'ennui' | 'colere'
  atteint: boolean
  avancee: number
  raison: string
  /** The line spoken, mp3 in base64, or null when the voice failed. */
  audio: string | null
}

/** A character's reply, text only: the screen shows it at once, its voice follows (`voixDirecte`). */
export function repliquer(entree: {
  scenarioId: string
  etape: number
  historique: TourConversation[]
  phrase: string
  dernier: boolean
}): Promise<RepliquePersonnage> {
  return poster(
    '/ville/replique',
    {
      scenario_id: entree.scenarioId,
      etape: entree.etape,
      historique: entree.historique,
      phrase: entree.phrase,
      dernier: entree.dernier,
      audio: false,
    },
    30_000,
  )
}

export interface TourAdversaire {
  texte: string
  aRepondu: boolean
  point: string
  audio: string | null
}

export function tourDebat(entree: {
  scenarioId: string
  etape: number
  historique: TourConversation[]
  phrase: string
}): Promise<TourAdversaire> {
  return poster(
    '/ville/replique',
    {
      scenario_id: entree.scenarioId,
      etape: entree.etape,
      historique: entree.historique,
      phrase: entree.phrase,
      dernier: false,
      audio: false,
    },
    30_000,
  )
}

export async function verdictDebat(entree: {
  scenarioId: string
  etape: number
  historique: TourConversation[]
  phrase: string
}) {
  const r = await poster<{
    verdict: { vainqueur: 'personne' | 'adversaire' | 'egalite'; raison: string }
  }>(
    '/ville/replique',
    {
      scenario_id: entree.scenarioId,
      etape: entree.etape,
      historique: entree.historique,
      phrase: entree.phrase,
      dernier: true,
    },
    30_000,
  )
  return r.verdict
}

/** A reply spoken now, mp3 in base64, or null when the voice failed (the text stays on screen). */
export async function voixDirecte(personnage: string, texte: string): Promise<string | null> {
  try {
    const r = await poster<{ audio: string }>('/ville/dire', { personnage, texte }, 20_000)
    return r.audio
  } catch {
    return null
  }
}

/** The address of a character's written line, spoken (made the first time anyone needs it). */
export async function voixDeLigne(
  personnage: string,
  texte: string,
  ton?: string,
  /** The register the take is measured against (« Le ton juste »). */
  registre?: RegistreTon,
): Promise<string> {
  const r = await poster<{ url: string }>(
    '/ville/voix',
    { personnage, texte, ...(ton ? { ton } : {}), ...(ton && registre ? { registre } : {}) },
    30_000,
  )
  return r.url
}

/**
 * The written retour of a spoken scene, a few seconds after its end; throws when the server or
 * the model fails, or when nothing came back worth showing.
 */
export async function demanderRetour(corps: CorpsRetour): Promise<RetourPartie> {
  const r = await poster<{ retour: unknown }>('/ville/retour', corps, 25_000)
  const retour = lireRetour(r.retour)
  if (!retour) throw new ErreurServeurVille(502, 'vide')
  return retour
}

export async function preparerRendezVous(
  description: string,
): Promise<{ scenarioId: string; titre: string }> {
  const r = await poster<{ scenario_id: string; titre: string }>(
    '/ville/rendez-vous',
    { description },
    90_000,
  )
  return { scenarioId: r.scenario_id, titre: r.titre }
}
