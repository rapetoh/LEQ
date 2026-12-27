// Direct Postgres access (node-postgres). The worker connects with the direct
// connection string, never the pooler: it needs FOR UPDATE SKIP LOCKED and
// multi-statement transactions.
import {
  TYPES_JOB,
  type ModerationTranscription,
  type RetourEcrit,
  type TypeJob as TypeJobDomaine,
} from '@leq/domaine'
import pg from 'pg'
import type { Mesures, RegleCritere, Transcription } from './contrat.js'
import { versStockage } from './debat/debrief.js'
import type { Debrief } from './debat/fournisseurs.js'

const { Pool } = pg
export type { Pool, PoolClient } from 'pg'

/** Anything that can run a parameterised query: a Pool or a PoolClient inside a transaction. */
export interface Executeur {
  query<R extends pg.QueryResultRow = pg.QueryResultRow>(
    text: string,
    values?: unknown[],
  ): Promise<pg.QueryResult<R>>
}

export function creerPool(databaseUrl: string): pg.Pool {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    application_name: 'leq-serveur',
  })
  // An idle connection dropped by the database makes node-postgres emit 'error' on the pool, and
  // an EventEmitter with no 'error' listener throws. Without this line a failover on the database
  // side kills the process, which on the real-time side drops every live debate at once.
  pool.on('error', (erreur) => {
    console.error('pool: connexion inactive en erreur', erreur.message)
  })
  return pool
}

// ---------------------------------------------------------------------------
// Domain rows (names from docs/DATA-MODEL.md)
// ---------------------------------------------------------------------------

export const STATUTS_TENTATIVE = [
  'envoyee',
  'en_transcription',
  'en_mesure',
  'en_evaluation',
  'audio_supprime',
  'retour_disponible',
  'echec_technique',
  'abandon_technique',
] as const
export type StatutTentative = (typeof STATUTS_TENTATIVE)[number]

/** States in which the audio object is still needed by the pipeline. */
export const STATUTS_AVANT_SUPPRESSION: readonly StatutTentative[] = [
  'envoyee',
  'en_transcription',
  'en_mesure',
  'en_evaluation',
  'echec_technique',
]

export type TypeTentative = 'diagnostic' | 'etape' | 'arene' | 'duel'
export type ResultatTentative = 'etape_validee' | 'etape_echouee'

export interface Tentative {
  id: string
  utilisateur_id: string
  type: TypeTentative
  etape_id: string | null
  enregistre_le: Date
  fuseau_horaire: string
  decalage_minutes: number
  duree_s: number | null
  chemin_audio: string | null
  statut: StatutTentative
  resultat: ResultatTentative | null
  essais_techniques: number
  derniere_erreur: string | null
  audio_supprime_le: Date | null
  cree_le: Date
  modifie_le: Date
}

// The list of job types is the contract's, not a copy of it: a type added in @leq/domaine
// and forgotten here used to mean a job nobody ever claimed.
export { TYPES_JOB }
export type TypeJob = TypeJobDomaine

export type StatutJob = 'en_attente' | 'en_cours' | 'termine' | 'echoue'

export interface Job {
  id: number
  type: string
  charge: Record<string, unknown>
  statut: StatutJob
  essais: number
  essais_max: number
  disponible_a: Date
  verrouille_a: Date | null
  verrouille_par: string | null
  erreur: string | null
  cle_idempotence: string | null
  termine_le: Date | null
  cree_le: Date
}

export interface CritereGrille {
  id: string
  grille_id: string
  cle: string
  nom: string
  definition: string
  regle: RegleCritere
  ordre: number
  /** `mesure`: computed from the audio. `jugement`: scored by the model against the reference. */
  source: 'mesure' | 'jugement'
  /** The two worked examples that hold a judged axis in place from one take to the next. */
  exemple_cinq: string | null
  exemple_deux: string | null
}

export interface GrillePubliee {
  id: string
  version: number
  publiee_le: Date
  criteres: CritereGrille[]
}

export interface NouvelleAnalyse {
  tentative_id: string
  version_schema: number
  mesures: Mesures
  transcription: Transcription
  fournisseur_transcription: string
  /** The screening's verdict for a public take; null for a private one or when it did not run. */
  moderation: ModerationTranscription | null
}

export interface NouvelleEvaluation {
  tentative_id: string
  grille_id: string | null
  version_grille: number | null
  sous_notes: Record<string, { score: number; max: number }>
  note_totale: number | null
  /** What note_totale is out of (`note_max_prestation`); every screen prints the note over it. */
  note_max: number | null
  /** The two halves, kept so the note can be read rather than taken on faith. */
  note_mesure: number | null
  note_jugement: number | null
  /** What the model noticed and no criterion covers. Never in the note, always in the feedback. */
  hors_grille: { sujet: string; remarque: string }[]
  seuil_reussite: number | null
  /**
   * The written feedback (`evaluations.redaction`). Absent or null when none was written: a
   * retry that failed to write one never erases the one an earlier run wrote.
   */
  redaction?: RetourEcrit | null
  /**
   * A duel take only: the analysis' own score of the take, out of 100, without the grid. Absent
   * or null when none was given: a retry that failed to give one never erases an earlier one.
   */
  note_modele?: number | null
}

// ---------------------------------------------------------------------------
// Row mappers. pg returns bigint and numeric as strings, timestamptz as Date.
// ---------------------------------------------------------------------------

function nombreOuNull(v: unknown): number | null {
  if (v === null || v === undefined) return null
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : null
}

function nombre(v: unknown, champ: string): number {
  const n = nombreOuNull(v)
  if (n === null) throw new Error(`Column ${champ} is not a number: ${String(v)}`)
  return n
}

function date(v: unknown, champ: string): Date {
  if (v instanceof Date) return v
  const d = new Date(String(v))
  if (Number.isNaN(d.getTime())) throw new Error(`Column ${champ} is not a date: ${String(v)}`)
  return d
}

function dateOuNull(v: unknown, champ: string): Date | null {
  return v === null || v === undefined ? null : date(v, champ)
}

function jsonObjet(v: unknown): Record<string, unknown> {
  const valeur = typeof v === 'string' ? (JSON.parse(v) as unknown) : v
  return valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur)
    ? (valeur as Record<string, unknown>)
    : {}
}

export function versJob(row: pg.QueryResultRow): Job {
  return {
    id: nombre(row['id'], 'jobs.id'),
    type: String(row['type']),
    charge: jsonObjet(row['charge']),
    statut: row['statut'] as StatutJob,
    essais: nombre(row['essais'], 'jobs.essais'),
    essais_max: nombre(row['essais_max'], 'jobs.essais_max'),
    disponible_a: date(row['disponible_a'], 'jobs.disponible_a'),
    verrouille_a: dateOuNull(row['verrouille_a'], 'jobs.verrouille_a'),
    verrouille_par: (row['verrouille_par'] as string | null) ?? null,
    erreur: (row['erreur'] as string | null) ?? null,
    cle_idempotence: (row['cle_idempotence'] as string | null) ?? null,
    termine_le: dateOuNull(row['termine_le'], 'jobs.termine_le'),
    cree_le: date(row['cree_le'], 'jobs.cree_le'),
  }
}

export function versTentative(row: pg.QueryResultRow): Tentative {
  return {
    id: String(row['id']),
    utilisateur_id: String(row['utilisateur_id']),
    type: row['type'] as TypeTentative,
    etape_id: (row['etape_id'] as string | null) ?? null,
    enregistre_le: date(row['enregistre_le'], 'tentatives.enregistre_le'),
    fuseau_horaire: String(row['fuseau_horaire']),
    decalage_minutes: nombre(row['decalage_minutes'], 'tentatives.decalage_minutes'),
    duree_s: nombreOuNull(row['duree_s']),
    chemin_audio: (row['chemin_audio'] as string | null) ?? null,
    statut: row['statut'] as StatutTentative,
    resultat: (row['resultat'] as ResultatTentative | null) ?? null,
    essais_techniques: nombre(row['essais_techniques'], 'tentatives.essais_techniques'),
    derniere_erreur: (row['derniere_erreur'] as string | null) ?? null,
    audio_supprime_le: dateOuNull(row['audio_supprime_le'], 'tentatives.audio_supprime_le'),
    cree_le: date(row['cree_le'], 'tentatives.cree_le'),
    modifie_le: date(row['modifie_le'], 'tentatives.modifie_le'),
  }
}

export function versCritereGrille(row: pg.QueryResultRow): CritereGrille {
  return {
    id: String(row['id']),
    grille_id: String(row['grille_id']),
    cle: String(row['cle']),
    nom: String(row['nom']),
    definition: String(row['definition']),
    regle: (typeof row['regle'] === 'string'
      ? JSON.parse(row['regle'])
      : row['regle']) as RegleCritere,
    ordre: nombre(row['ordre'], 'criteres_grille.ordre'),
    source: row['source'] === 'jugement' ? 'jugement' : 'mesure',
    exemple_cinq: row['exemple_cinq'] === null ? null : String(row['exemple_cinq'] ?? '') || null,
    exemple_deux: row['exemple_deux'] === null ? null : String(row['exemple_deux'] ?? '') || null,
  }
}

// ---------------------------------------------------------------------------
// Queue: the SQL functions of the contract.
// ---------------------------------------------------------------------------

/** Claim one job of the given types; null when the queue is empty. */
export async function reclamerJob(
  ex: Executeur,
  workerId: string,
  types: readonly string[],
): Promise<Job | null> {
  const { rows } = await ex.query('select * from public.reclamer_job($1, $2)', [
    workerId,
    [...types],
  ])
  const row = rows[0]
  return row ? versJob(row) : null
}

export async function terminerJob(ex: Executeur, id: number): Promise<void> {
  await ex.query('select public.terminer_job($1)', [id])
}

/** Marks the job failed; the SQL function reschedules it with backoff or sets `echoue` after the last try. */
export async function echouerJob(ex: Executeur, id: number, erreur: string): Promise<void> {
  await ex.query('select public.echouer_job($1, $2)', [id, erreur])
}

/** True when a job with this idempotence key is still waiting or running. */
export async function existeJobActif(ex: Executeur, cleIdempotence: string): Promise<boolean> {
  const { rows } = await ex.query(
    `select 1 from public.jobs where cle_idempotence = $1 and statut in ('en_attente', 'en_cours') limit 1`,
    [cleIdempotence],
  )
  return rows.length > 0
}

// ---------------------------------------------------------------------------
// configuration
// ---------------------------------------------------------------------------

export async function lireConfigurationNombre(
  ex: Executeur,
  cle: string,
  defaut: number,
): Promise<number> {
  const { rows } = await ex.query('select valeur from public.configuration where cle = $1', [cle])
  const valeur = rows[0]?.['valeur']
  const n = nombreOuNull(typeof valeur === 'string' ? JSON.parse(valeur) : valeur)
  return n ?? defaut
}

/**
 * The filler-word list Rebecca edits (`configuration.mots_bequilles`, Phase 6). Anything
 * missing or malformed falls back to the list given by the caller (the contract's v1 list).
 */
export async function lireListeMotsBequilles(
  ex: Executeur,
  defaut: readonly string[],
): Promise<readonly string[]> {
  const { rows } = await ex.query(
    "select valeur from public.configuration where cle = 'mots_bequilles'",
  )
  const brut = rows[0]?.['valeur']
  const valeur: unknown = typeof brut === 'string' ? JSON.parse(brut) : brut
  if (!Array.isArray(valeur)) return defaut
  const mots = valeur
    .filter((m): m is string => typeof m === 'string')
    .map((m) => m.trim().toLowerCase())
    .filter((m) => m.length > 0)
  return mots.length > 0 ? mots : defaut
}

// ---------------------------------------------------------------------------
// arene et duels (Phase 7)
// ---------------------------------------------------------------------------

/** Closes the week that is over and activates the next subject. Answers the active subject id. */
export interface RotationArene {
  /** The week that just ended, null when none did. */
  ferme: string | null
  /** The week now running, null when the bank is empty. */
  actif: string | null
}

export async function roterSujetArene(ex: Executeur): Promise<RotationArene> {
  const { rows } = await ex.query('select public.roter_sujet_arene() as rotation')
  const rotation = (rows[0]?.['rotation'] ?? {}) as { ferme?: unknown; actif?: unknown }
  return {
    ferme: typeof rotation.ferme === 'string' ? rotation.ferme : null,
    actif: typeof rotation.actif === 'string' ? rotation.actif : null,
  }
}

/**
 * Claims the right to notify the result of a week. True exactly once per subject, so a job
 * retried after a crash mid-send never notifies the same week twice.
 */
/**
 * Weeks that closed and whose podium was never announced. The rotation only ever reports a week
 * as closed once, so without this a single failure between closing and queueing would lose that
 * week's notification for good.
 */
export async function listerSujetsSansResultat(ex: Executeur): Promise<string[]> {
  const { rows } = await ex.query(
    `select id from public.sujets_arene
      where ferme_le is not null and resultat_notifie_le is null
      order by ferme_le desc
      limit 20`,
  )
  return rows.map((r) => String(r['id']))
}

export async function reserverResultatArene(ex: Executeur, sujetId: string): Promise<boolean> {
  const { rows } = await ex.query('select public.reserver_resultat_arene($1) as pris', [sujetId])
  return rows[0]?.['pris'] === true
}

/**
 * Active push tokens of the people who published a take on that week, keep the social switch
 * on and are not suspended. A withdrawn take does not get a podium notification.
 */
export async function listerJetonsPourResultatArene(
  ex: Executeur,
  sujetId: string,
): Promise<JetonDestinataire[]> {
  const { rows } = await ex.query(
    `select j.id, j.jeton
       from public.jetons_push j
       join public.profils p on p.id = j.utilisateur_id
      where j.desactive_le is null
        and p.notif_social
        and p.suspendu_le is null
        and exists (
          select 1 from public.prises_publiques pp
           where pp.utilisateur_id = p.id
             and pp.sujet_id = $1
             and pp.statut = 'publiee'
        )
      order by j.cree_le`,
    [sujetId],
  )
  return rows.map((r) => ({ id: String(r['id']), jeton: String(r['jeton']) }))
}

/** A duel as the notification job needs it: its two sides, who they are, who has spoken. */
export interface DuelANotifier {
  id: string
  sujet: string
  jeton: string
  statut: string
  verdict: string | null
  inviteur_id: string
  invite_id: string | null
  inviteur_prenom: string | null
  invite_prenom: string | null
  invite_email: string | null
  invite_anonyme: boolean
  a_parle_inviteur: boolean
  a_parle_invite: boolean
}

export async function lireDuelANotifier(
  ex: Executeur,
  duelId: string,
): Promise<DuelANotifier | null> {
  // Each side is named as the other reads it in the app (`nom_adversaire`): a duel from a house of
  // La Ville joins strangers, whose first name follows the Arena's rule (2026-11-27).
  const { rows } = await ex.query(
    `select d.id, d.sujet, d.jeton, d.statut, d.verdict, d.inviteur_id, d.invite_id,
            public.nom_adversaire(d, d.invite_id) as inviteur_prenom,
            public.nom_adversaire(d, d.inviteur_id) as invite_prenom,
            d.invite_email,
            coalesce(u.is_anonymous, false) as invite_anonyme,
            exists (select 1 from public.prises_publiques p
                     where p.duel_id = d.id and p.utilisateur_id = d.inviteur_id) as a_parle_inviteur,
            exists (select 1 from public.prises_publiques p
                     where p.duel_id = d.id and p.utilisateur_id = d.invite_id) as a_parle_invite
       from public.duels d
       left join auth.users u on u.id = d.invite_id
      where d.id = $1`,
    [duelId],
  )
  const r = rows[0]
  if (!r) return null
  return {
    id: String(r['id']),
    sujet: String(r['sujet']),
    jeton: String(r['jeton']),
    statut: String(r['statut']),
    verdict: r['verdict'] === null || r['verdict'] === undefined ? null : String(r['verdict']),
    inviteur_id: String(r['inviteur_id']),
    invite_id:
      r['invite_id'] === null || r['invite_id'] === undefined ? null : String(r['invite_id']),
    inviteur_prenom: r['inviteur_prenom'] ? String(r['inviteur_prenom']) : null,
    invite_prenom: r['invite_prenom'] ? String(r['invite_prenom']) : null,
    invite_email: r['invite_email'] ? String(r['invite_email']) : null,
    invite_anonyme: r['invite_anonyme'] === true,
    a_parle_inviteur: r['a_parle_inviteur'] === true,
    a_parle_invite: r['a_parle_invite'] === true,
  }
}

/** Active tokens of one person who keeps the social events switch on (chapter 12). */
export async function listerJetonsSociauxDe(
  ex: Executeur,
  utilisateurId: string,
): Promise<JetonDestinataire[]> {
  const { rows } = await ex.query(
    `select j.id, j.jeton
       from public.jetons_push j
       join public.profils p on p.id = j.utilisateur_id
      where j.utilisateur_id = $1 and j.desactive_le is null
        and p.notif_social and p.suspendu_le is null
      order by j.cree_le`,
    [utilisateurId],
  )
  return rows.map((r) => ({ id: String(r['id']), jeton: String(r['jeton']) }))
}

/** Who owns a public take, or null when it is gone. */
export async function lireProprietairePrisePublique(
  ex: Executeur,
  priseId: string,
): Promise<string | null> {
  const { rows } = await ex.query(
    'select utilisateur_id from public.prises_publiques where id = $1',
    [priseId],
  )
  const ligne = rows[0]
  return ligne ? String(ligne['utilisateur_id']) : null
}

/** Active tokens of one person. A transactional message: the switches of chapter 12 do not apply. */
export async function listerJetonsDe(
  ex: Executeur,
  utilisateurId: string,
): Promise<JetonDestinataire[]> {
  const { rows } = await ex.query(
    `select j.id, j.jeton
       from public.jetons_push j
      where j.utilisateur_id = $1 and j.desactive_le is null
      order by j.cree_le`,
    [utilisateurId],
  )
  return rows.map((r) => ({ id: String(r['id']), jeton: String(r['jeton']) }))
}

/**
 * Active tokens of every admin: the role lives in the access token, which the hook reads from
 * `auth.users.raw_app_meta_data`, so that is where an admin is recognised here too.
 */
export async function listerJetonsAdmins(ex: Executeur): Promise<JetonDestinataire[]> {
  const { rows } = await ex.query(
    `select j.id, j.jeton
       from public.jetons_push j
       join auth.users u on u.id = j.utilisateur_id
      where j.desactive_le is null
        and u.raw_app_meta_data ->> 'role' = 'admin'
      order by j.cree_le`,
  )
  return rows.map((r) => ({ id: String(r['id']), jeton: String(r['jeton']) }))
}

/** Queues a job. Used by a handler that discovers work another handler must do. */
export async function creerJob(
  ex: Executeur,
  type: TypeJob,
  charge: Record<string, unknown>,
  cleIdempotence: string,
): Promise<void> {
  // A job that exhausted its retries keeps its idempotence key, so asking for the same work
  // again used to be a silent no-op for ever: one provider outage of a few minutes meant that
  // debate never got its debrief, with hand-written SQL as the only repair. A key belonging to
  // a job that failed for good is put back to work; one belonging to a job that is waiting,
  // running or done is left exactly as it is.
  await ex.query(
    `insert into public.jobs (type, charge, cle_idempotence)
     values ($1, $2::jsonb, $3)
     on conflict (cle_idempotence) do update
       set statut = 'en_attente',
           charge = excluded.charge,
           essais = 0,
           erreur = null,
           disponible_a = now(),
           verrouille_a = null,
           verrouille_par = null
     where public.jobs.statut = 'echoue'`,
    [type, JSON.stringify(charge), cleIdempotence],
  )
}

/** Open duels where both have answered, or whose deadline has passed. */
export async function listerDuelsAFermer(ex: Executeur): Promise<string[]> {
  const { rows } = await ex.query(
    `select d.id
       from public.duels d
      where d.statut = 'ouvert'
        and (
          d.echeance <= now()
          or (select count(*) from public.prises_publiques p
               join public.evaluations e on e.tentative_id = p.tentative_id
              where p.duel_id = d.id) >= 2
        )
      order by d.echeance
      limit 200`,
  )
  return rows.map((r) => String(r['id']))
}

export async function fermerDuel(ex: Executeur, duelId: string): Promise<string | null> {
  const { rows } = await ex.query('select public.cloturer_duel($1) as verdict', [duelId])
  const verdict = rows[0]?.['verdict']
  return verdict === null || verdict === undefined ? null : String(verdict)
}

export interface PrisePubliqueASupprimer {
  id: string
  chemin_audio: string | null
}

/** Public takes marked for deletion whose audio is still there. */
export async function listerPrisesPubliquesASupprimer(
  ex: Executeur,
): Promise<PrisePubliqueASupprimer[]> {
  const { rows } = await ex.query(
    `select id, chemin_audio from public.prises_publiques
      where date_suppression is not null and date_suppression <= now()
        and audio_supprime_le is null
      order by date_suppression
      limit 500`,
  )
  return rows.map((r) => ({
    id: String(r['id']),
    chemin_audio: r['chemin_audio'] === null ? null : String(r['chemin_audio']),
  }))
}

export async function marquerAudioPublicSupprime(ex: Executeur, id: string): Promise<void> {
  await ex.query(
    'update public.prises_publiques set chemin_audio = null, audio_supprime_le = now() where id = $1',
    [id],
  )
}

// ---------------------------------------------------------------------------
// annonces (Phase 6)
// ---------------------------------------------------------------------------

export interface Annonce {
  id: string
  titre: string
  corps: string
  regions: string[] | null
  destinataires: number | null
  envoyes: number
  echecs: number
}

export async function lireAnnonce(ex: Executeur, id: string): Promise<Annonce | null> {
  const { rows } = await ex.query(
    // A withdrawn announcement reads as gone: its push is never sent.
    'select id, titre, corps, regions, destinataires, envoyes, echecs from public.annonces where id = $1 and retiree_le is null',
    [id],
  )
  const row = rows[0]
  if (!row) return null
  return {
    id: String(row['id']),
    titre: String(row['titre']),
    corps: String(row['corps']),
    regions: Array.isArray(row['regions']) ? (row['regions'] as string[]) : null,
    destinataires: nombreOuNull(row['destinataires']),
    envoyes: nombre(row['envoyes'], 'envoyes'),
    echecs: nombre(row['echecs'], 'echecs'),
  }
}

export interface JetonDestinataire {
  id: string
  jeton: string
}

/**
 * Active tokens of everyone an announcement goes to: switch `notif_annonces` on, account not
 * suspended. Every region: a person may travel, have family there, or plan to go (Roch,
 * 2026-10-10); a region filter sent his first announcement to nobody, since almost nobody sets a
 * region. The `regions` column of old announcements is no longer read.
 */
export async function listerJetonsPourAnnonce(ex: Executeur): Promise<JetonDestinataire[]> {
  const { rows } = await ex.query(
    `select j.id, j.jeton
       from public.jetons_push j
       join public.profils p on p.id = j.utilisateur_id
      where j.desactive_le is null
        and p.notif_annonces
        and p.suspendu_le is null
      order by j.cree_le`,
  )
  return rows.map((r) => ({ id: String(r['id']), jeton: String(r['jeton']) }))
}

/**
 * Claims the announcement before any push leaves: writes `destinataires` only when it is still
 * null. False means another run already claimed it, so a retry sends nothing twice.
 */
/**
 * Gives the claim back when a campaign delivered nothing at all, so the job can be retried.
 * Only for a total outage: a partial send stays claimed, because the people already reached
 * must not be told twice.
 */
export async function relacherAnnonce(ex: Executeur, id: string): Promise<void> {
  await ex.query(
    'update public.annonces set destinataires = null, envoyes = 0, echecs = 0 where id = $1',
    [id],
  )
}

export async function reserverAnnonce(
  ex: Executeur,
  id: string,
  destinataires: number,
): Promise<boolean> {
  const { rows } = await ex.query(
    'update public.annonces set destinataires = $2 where id = $1 and destinataires is null returning id',
    [id, destinataires],
  )
  return rows.length > 0
}

export async function ecrireResultatAnnonce(
  ex: Executeur,
  id: string,
  destinataires: number,
  envoyes: number,
  echecs: number,
): Promise<void> {
  await ex.query(
    'update public.annonces set destinataires = $2, envoyes = $3, echecs = $4 where id = $1',
    [id, destinataires, envoyes, echecs],
  )
}

// ---------------------------------------------------------------------------
// tentatives
// ---------------------------------------------------------------------------

export async function lireTentative(ex: Executeur, id: string): Promise<Tentative | null> {
  const { rows } = await ex.query('select * from public.tentatives where id = $1', [id])
  const row = rows[0]
  return row ? versTentative(row) : null
}

export async function listerTentativesParIds(
  ex: Executeur,
  ids: readonly string[],
): Promise<Tentative[]> {
  if (ids.length === 0) return []
  const { rows } = await ex.query('select * from public.tentatives where id = any($1::uuid[])', [
    [...ids],
  ])
  return rows.map(versTentative)
}

export async function mettreAJourStatut(
  ex: Executeur,
  id: string,
  statut: StatutTentative,
): Promise<void> {
  await ex.query('update public.tentatives set statut = $2 where id = $1', [id, statut])
}

/** The decoded length of the audio, written once the file is decoded (the phone's value is an estimate). */
export async function mettreAJourDuree(ex: Executeur, id: string, dureeS: number): Promise<void> {
  await ex.query('update public.tentatives set duree_s = $2 where id = $1', [
    id,
    Math.round(dureeS * 100) / 100,
  ])
}

export async function marquerEchecTechnique(
  ex: Executeur,
  id: string,
  erreur: string,
): Promise<void> {
  await ex.query(
    `update public.tentatives
        set statut = 'echec_technique',
            derniere_erreur = $2,
            essais_techniques = essais_techniques + 1
      where id = $1`,
    [id, erreur],
  )
}

/** Final failure. When the audio was removed (or never existed), clears the path and stamps the deletion. */
export async function marquerAbandonTechnique(
  ex: Executeur,
  id: string,
  audioSupprime: boolean,
  erreur?: string,
): Promise<void> {
  await ex.query(
    `update public.tentatives
        set statut = 'abandon_technique',
            derniere_erreur = coalesce($3, derniere_erreur),
            chemin_audio = case when $2 then null else chemin_audio end,
            audio_supprime_le = case when $2 then coalesce(audio_supprime_le, now()) else audio_supprime_le end
      where id = $1`,
    [id, audioSupprime, erreur ?? null],
  )
}

/** Where the public copy of an Arena or duel take lives, recorded before the private one goes. */
export async function enregistrerCheminPublic(
  ex: Executeur,
  id: string,
  chemin: string,
): Promise<void> {
  await ex.query('update public.tentatives set chemin_audio_public = $2 where id = $1', [
    id,
    chemin,
  ])
}

export async function marquerAudioSupprime(ex: Executeur, id: string): Promise<void> {
  await ex.query(
    `update public.tentatives
        set statut = 'audio_supprime',
            audio_supprime_le = now(),
            chemin_audio = null
      where id = $1`,
    [id],
  )
}

/** Used by the sweeper: the object is gone, the row keeps its state but loses the path. */
export async function marquerCheminAudioSupprime(ex: Executeur, id: string): Promise<void> {
  await ex.query(
    `update public.tentatives
        set chemin_audio = null,
            audio_supprime_le = coalesce(audio_supprime_le, now())
      where id = $1`,
    [id],
  )
}

// ---------------------------------------------------------------------------
// grilles
// ---------------------------------------------------------------------------

/** The latest published grid with its criteria in order, or null while Rebecca has not provided one. */
/**
 * The balance between the two halves of a note. Rebecca moves it from the admin, and the first
 * real scores are what will move it: two thirds measure and one third judgement is a starting
 * point, not a law.
 */
export async function lirePoidsNote(ex: Executeur): Promise<{
  mesure: number
  jugement: number
  noteMax: number
}> {
  const { rows } = await ex.query(
    `select cle, valeur from public.configuration
      where cle in ('poids_mesure', 'poids_jugement', 'note_max_prestation')`,
  )
  const lu = new Map(rows.map((r) => [String(r['cle']), Number(r['valeur'])]))
  const positif = (cle: string, defaut: number) => {
    const valeur = lu.get(cle)
    return valeur !== undefined && Number.isFinite(valeur) && valeur > 0 ? valeur : defaut
  }
  return {
    mesure: positif('poids_mesure', 0.65),
    jugement: positif('poids_jugement', 0.35),
    noteMax: positif('note_max_prestation', 30),
  }
}

export async function lireGrillePubliee(ex: Executeur): Promise<GrillePubliee | null> {
  const grilles = await ex.query(
    `select id, version, publiee_le from public.grilles
      where publiee_le is not null
      order by version desc
      limit 1`,
  )
  const grille = grilles.rows[0]
  if (!grille) return null
  const id = String(grille['id'])
  const criteres = await ex.query(
    'select * from public.criteres_grille where grille_id = $1 order by ordre asc, cle asc',
    [id],
  )
  return {
    id,
    version: nombre(grille['version'], 'grilles.version'),
    publiee_le: date(grille['publiee_le'], 'grilles.publiee_le'),
    criteres: criteres.rows.map(versCritereGrille),
  }
}

// ---------------------------------------------------------------------------
// analyses + evaluations, one transaction
// ---------------------------------------------------------------------------

/**
 * Writes the analysis and the evaluation atomically, then applies the result to the
 * path (`appliquer_resultat`: validates or fails a step, unlocks the next one). Upserts,
 * so a retry of a job that crashed after the commit (for example on storage deletion)
 * rewrites the same content instead of failing on the primary key. Returns the step
 * result, or null when nothing applied (no grid yet, not a step attempt).
 */
/**
 * The game behind an attempt, when the attempt is a step of a défi of format `jeu`: the game as
 * the bank holds it and what the person sent (which subject was drawn, or the answers of a game
 * played by tapping). Null for every other attempt.
 */
export async function lireJeuDeTentative(
  ex: Executeur,
  tentativeId: string,
): Promise<{ jeu: unknown; reponses: unknown } | null> {
  const { rows } = await ex.query(
    `select d.jeu as jeu, t.jeu -> 'reponses' as reponses
       from public.tentatives t
       join public.etapes e on e.id = t.etape_id
       join public.defis d on d.id = e.defi_id
      where t.id = $1 and t.type = 'etape' and d.format = 'jeu'`,
    [tentativeId],
  )
  const ligne = rows[0]
  return ligne ? { jeu: ligne['jeu'], reponses: ligne['reponses'] } : null
}

/**
 * What a take answered, as the written feedback needs it: the défi of its step (title, consigne,
 * the focus its brief promised, the text read aloud, the game and the subject drawn), the subject
 * of its duel, or the Arena subject that was running when it was recorded. Every column is null
 * for a take that answers nothing (the first take).
 */
export async function lireSujetDeTentative(
  ex: Executeur,
  tentativeId: string,
): Promise<LigneSujetPrise | null> {
  const { rows } = await ex.query(
    `select d.titre, d.consigne, d.focus, d.format, d.texte_a_lire, d.jeu as jeu,
            t.jeu -> 'reponses' as reponses, du.sujet as sujet_duel,
            sa.texte as sujet_arene, sa.consigne as consigne_arene
       from public.tentatives t
       left join public.etapes e on e.id = t.etape_id
       left join public.defis d on d.id = e.defi_id
       left join public.duels du on du.id = t.duel_id
       left join lateral (
         select s.texte, s.consigne
           from public.sujets_arene s
          where t.type = 'arene' and s.actif_le is not null and s.actif_le <= t.enregistre_le
          order by s.actif_le desc
          limit 1
       ) sa on true
      where t.id = $1`,
    [tentativeId],
  )
  return (rows[0] as LigneSujetPrise | undefined) ?? null
}

export interface LigneSujetPrise {
  titre: string | null
  consigne: string | null
  focus: string | null
  format: string | null
  texte_a_lire: string | null
  jeu: unknown
  reponses: unknown
  sujet_duel: string | null
  sujet_arene: string | null
  consigne_arene: string | null
}

/**
 * Writes the score of a game played by tapping and applies it to the step, in one transaction:
 * the attempt never reads as finished without its step having moved.
 */
export async function enregistrerResultatJeu(
  pool: pg.Pool,
  tentativeId: string,
  resultat: unknown,
): Promise<ResultatTentative | null> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    await client.query(
      `update public.tentatives
          set jeu = jsonb_set(coalesce(jeu, '{}'::jsonb), '{resultat}', $2::jsonb),
              statut = 'retour_disponible'
        where id = $1`,
      [tentativeId, JSON.stringify(resultat)],
    )
    const lu = await client.query('select public.appliquer_resultat($1) as resultat', [tentativeId])
    await client.query('commit')
    return (lu.rows[0]?.['resultat'] as ResultatTentative | null) ?? null
  } catch (erreur) {
    await client.query('rollback').catch(() => undefined)
    throw erreur
  } finally {
    client.release()
  }
}

export async function enregistrerAnalyseEtEvaluation(
  pool: pg.Pool,
  analyse: NouvelleAnalyse,
  evaluation: NouvelleEvaluation,
  resultatJeu: unknown = null,
): Promise<ResultatTentative | null> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    // A game played out loud: its score goes on the attempt before the step reads it.
    if (resultatJeu !== null) {
      await client.query(
        `update public.tentatives
            set jeu = jsonb_set(coalesce(jeu, '{}'::jsonb), '{resultat}', $2::jsonb)
          where id = $1`,
        [analyse.tentative_id, JSON.stringify(resultatJeu)],
      )
    }
    await client.query(
      `insert into public.analyses (tentative_id, version_schema, mesures, transcription, fournisseur_transcription, moderation)
       values ($1, $2, $3::jsonb, $4::jsonb, $5, $6::jsonb)
       on conflict (tentative_id) do update
         set version_schema = excluded.version_schema,
             mesures = excluded.mesures,
             transcription = excluded.transcription,
             fournisseur_transcription = excluded.fournisseur_transcription,
             moderation = excluded.moderation`,
      [
        analyse.tentative_id,
        analyse.version_schema,
        JSON.stringify(analyse.mesures),
        JSON.stringify(analyse.transcription),
        analyse.fournisseur_transcription,
        analyse.moderation === null ? null : JSON.stringify(analyse.moderation),
      ],
    )
    await client.query(
      `insert into public.evaluations (tentative_id, grille_id, version_grille, sous_notes,
                                       note_totale, note_mesure, note_jugement, hors_grille,
                                       seuil_reussite, redaction, note_max, note_modele)
       values ($1, $2, $3, $4::jsonb, $5, $7, $8, $9::jsonb, $6, $10::jsonb, $11, $12)
       on conflict (tentative_id) do update
         set grille_id = excluded.grille_id,
             version_grille = excluded.version_grille,
             sous_notes = excluded.sous_notes,
             note_totale = excluded.note_totale,
             note_mesure = excluded.note_mesure,
             note_jugement = excluded.note_jugement,
             hors_grille = excluded.hors_grille,
             seuil_reussite = excluded.seuil_reussite,
             note_max = excluded.note_max,
             redaction = coalesce(excluded.redaction, public.evaluations.redaction),
             note_modele = coalesce(excluded.note_modele, public.evaluations.note_modele)`,
      [
        evaluation.tentative_id,
        evaluation.grille_id,
        evaluation.version_grille,
        JSON.stringify(evaluation.sous_notes),
        evaluation.note_totale,
        evaluation.seuil_reussite,
        evaluation.note_mesure,
        evaluation.note_jugement,
        JSON.stringify(evaluation.hors_grille),
        evaluation.redaction ? JSON.stringify(evaluation.redaction) : null,
        evaluation.note_max,
        evaluation.note_modele ?? null,
      ],
    )
    const resultat = await client.query('select public.appliquer_resultat($1) as resultat', [
      analyse.tentative_id,
    ])
    await client.query('commit')
    return (resultat.rows[0]?.['resultat'] as ResultatTentative | null) ?? null
  } catch (erreur) {
    await client.query('rollback').catch(() => undefined)
    throw erreur
  } finally {
    client.release()
  }
}

// ---------------------------------------------------------------------------
// storage.objects and auth.users (read through the direct connection)
// ---------------------------------------------------------------------------

export interface ObjetStockage {
  name: string
  created_at: Date
}

/** Objects of a bucket, optionally older than `plusVieuxQueHeures` and/or under a prefix. */
export async function listerObjetsStockage(
  ex: Executeur,
  bucket: string,
  options: { plusVieuxQueHeures?: number; prefixe?: string } = {},
): Promise<ObjetStockage[]> {
  const conditions = ['bucket_id = $1']
  const valeurs: unknown[] = [bucket]
  if (options.plusVieuxQueHeures !== undefined) {
    valeurs.push(options.plusVieuxQueHeures)
    conditions.push(`created_at < now() - make_interval(hours => $${valeurs.length})`)
  }
  if (options.prefixe !== undefined) {
    valeurs.push(`${options.prefixe}%`)
    conditions.push(`name like $${valeurs.length}`)
  }
  const { rows } = await ex.query(
    `select name, created_at from storage.objects where ${conditions.join(' and ')} order by created_at asc`,
    valeurs,
  )
  return rows.map((row) => ({
    name: String(row['name']),
    created_at: date(row['created_at'], 'storage.objects.created_at'),
  }))
}

/** Anonymous auth users created more than `heures` hours ago. */
/**
 * Anonymous users with no activity for that many hours: nothing recorded, no sign-in. The
 * window used to run from creation, written when an account-less person could only do the
 * diagnostic; once the path opened to them, playing three days without signing up erased
 * everything on the fourth. It now runs from their last take (2026-09-17).
 */
export async function listerUtilisateursAnonymesExpires(
  ex: Executeur,
  heures: number,
): Promise<string[]> {
  const { rows } = await ex.query(
    `select u.id from auth.users u
      where u.is_anonymous = true
        and greatest(
              u.created_at,
              coalesce(u.last_sign_in_at, u.created_at),
              coalesce((select max(t.cree_le) from public.tentatives t where t.utilisateur_id = u.id), u.created_at)
            ) < now() - make_interval(hours => $1)
      order by u.created_at asc`,
    [heures],
  )
  return rows.map((row) => String(row['id']))
}

// --------------------------------------------------------------------------------------------
// The face-à-face (Phase 8)
// --------------------------------------------------------------------------------------------

export interface DebatOuvertLigne {
  id: string
  these_texte: string
  ton_adversaire: string
  /** The voice the person chose for Rétor: « homme » or « femme ». */
  voix_adversaire: string
  duree_max_s: number
  secondes_parlees: number
  statut: string
  /** Rebecca's silence, in milliseconds: how long before the floor passes to Rétor. */
  silence_fin_tour_ms?: number
}

/** The session, read as its owner: a debate belongs to one person and to nobody else. */
export async function lireDebatOuvert(
  ex: Executeur,
  debatId: string,
  utilisateurId: string,
): Promise<DebatOuvertLigne | null> {
  const { rows } = await ex.query(
    `select id, these_texte, ton_adversaire, voix_adversaire, duree_max_s, secondes_parlees, statut
       from public.debats
      where id = $1 and utilisateur_id = $2`,
    [debatId, utilisateurId],
  )
  const ligne = rows[0]
  if (!ligne) return null
  // How long a silence gives the floor to Rétor. Read with the session rather than at start-up:
  // Rebecca changes it in the admin, and the next debate uses the new value.
  const silenceMs = await lireConfigurationNombre(ex, 'silence_fin_tour_debat_ms', 2200)
  return {
    id: String(ligne['id']),
    these_texte: String(ligne['these_texte']),
    ton_adversaire: String(ligne['ton_adversaire']),
    voix_adversaire: String(ligne['voix_adversaire'] ?? 'homme'),
    duree_max_s: Number(ligne['duree_max_s']),
    secondes_parlees: Number(ligne['secondes_parlees']),
    statut: String(ligne['statut']),
    silence_fin_tour_ms: silenceMs,
  }
}

export interface TourDebatLigne {
  numero: number
  locuteur: 'utilisateur' | 'retor'
  texte: string
}

export async function lireToursDebat(ex: Executeur, debatId: string): Promise<TourDebatLigne[]> {
  const { rows } = await ex.query(
    'select numero, locuteur, texte from public.tours_debat where debat_id = $1 order by numero',
    [debatId],
  )
  return rows.map((r) => ({
    numero: Number(r['numero']),
    locuteur: r['locuteur'] === 'retor' ? 'retor' : 'utilisateur',
    texte: String(r['texte']),
  }))
}

export async function enregistrerTourDebat(
  ex: Executeur,
  debatId: string,
  numero: number,
  locuteur: 'utilisateur' | 'retor',
  texte: string,
  dureeS: number | null,
  session: string | null,
): Promise<void> {
  await ex.query('select public.enregistrer_tour($1, $2, $3, $4, $5, $6)', [
    debatId,
    numero,
    locuteur,
    texte,
    dureeS,
    session,
  ])
}

/**
 * Claims an open debate for this connection. Two sockets on one debate used to overwrite each
 * other's turns; now the newest one holds it and the other is refused.
 */
export async function prendreSessionDebat(ex: Executeur, debatId: string): Promise<string | null> {
  const { rows } = await ex.query('select public.prendre_session_debat($1) as session', [debatId])
  const session = rows[0]?.['session']
  return typeof session === 'string' ? session : null
}

/** Reopens a session our own cut closed, inside the resume window. Null when it cannot. */
export async function reprendreDebat(
  ex: Executeur,
  debatId: string,
): Promise<DebatOuvertLigne | null> {
  const { rows } = await ex.query(
    `select id, these_texte, ton_adversaire, voix_adversaire, duree_max_s, secondes_parlees, statut
       from public.reprendre_debat($1)`,
    [debatId],
  )
  const ligne = rows[0]
  if (!ligne) return null
  return {
    id: String(ligne['id']),
    these_texte: String(ligne['these_texte']),
    ton_adversaire: String(ligne['ton_adversaire']),
    voix_adversaire: String(ligne['voix_adversaire'] ?? 'homme'),
    duree_max_s: Number(ligne['duree_max_s']),
    secondes_parlees: Number(ligne['secondes_parlees']),
    statut: String(ligne['statut']),
    silence_fin_tour_ms: await lireConfigurationNombre(ex, 'silence_fin_tour_debat_ms', 2200),
  }
}

export async function cloturerDebat(
  ex: Executeur,
  debatId: string,
  issue: string,
  session: string | null,
  consommation: unknown = null,
): Promise<void> {
  await ex.query('select public.cloturer_debat($1, $2, $3, $4::jsonb)', [
    debatId,
    issue,
    session,
    consommation === null ? null : JSON.stringify(consommation),
  ])
}

/** The note's own share, added to what the session had already counted. */
export async function ajouterConsommationDebrief(
  ex: Executeur,
  debatId: string,
  debrief: unknown,
): Promise<void> {
  await ex.query(
    `update public.debats
        set consommation = coalesce(consommation, '{"version": 1}'::jsonb)
                           || jsonb_build_object('debrief', $2::jsonb)
      where id = $1`,
    [debatId, JSON.stringify(debrief)],
  )
}

/** The written transcript, for the debrief. Never the audio: there is none (chapter 2). */
export async function lireTranscriptionDebat(
  ex: Executeur,
  debatId: string,
): Promise<{ these: string; ton: string; tours: TourDebatLigne[] } | null> {
  const { rows } = await ex.query(
    'select these_texte, ton_adversaire from public.debats where id = $1',
    [debatId],
  )
  const ligne = rows[0]
  if (!ligne) return null
  return {
    these: String(ligne['these_texte']),
    ton: String(ligne['ton_adversaire']),
    tours: await lireToursDebat(ex, debatId),
  }
}

/** True when the debate already carries its note: a retry leaves it alone. */
export async function debriefDejaEcrit(ex: Executeur, debatId: string): Promise<boolean> {
  const { rows } = await ex.query(
    'select debrief is not null as fait from public.debats where id = $1',
    [debatId],
  )
  return rows[0]?.['fait'] === true
}

/** Writes the note whole, in the second shape of `DebriefSchema` (docs/DATA-MODEL.md). */
export async function enregistrerDebrief(
  ex: Executeur,
  debatId: string,
  debrief: Debrief,
): Promise<void> {
  await ex.query(`update public.debats set debrief = $2::jsonb where id = $1`, [
    debatId,
    JSON.stringify(versStockage(debrief)),
  ])
}
