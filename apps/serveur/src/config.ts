// Environment parsing. Read once at startup; every other module receives a Config value.
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { z } from 'zod'
import type { ConfigRevenueCat } from './abonnements/revenuecat.js'
import type { ConfigElevenLabs } from './elevenlabs/voix.js'

export const PROCESSUS = ['worker', 'temps-reel'] as const
export type Processus = (typeof PROCESSUS)[number]

export const NIVEAUX_LOG = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'] as const
export type NiveauLog = (typeof NIVEAUX_LOG)[number]

// One OpenAI key covers every provider below: Whisper for a recorded take, the realtime session
// for the debate, a chat model for Rétor and for the judged axes, and a voice. Chosen on
// 12 September 2026 because Roch already holds the key; the bench can still compare later.
export const TRANSCRIPTEURS = ['stub', 'openai'] as const
export type NomTranscripteur = (typeof TRANSCRIPTEURS)[number]

// The face-à-face needs three providers, and the bench may not pick one company for all three:
// the best French streaming transcription and the best French voice are not obviously the same
// supplier. Each is named on its own so any of them can be swapped without touching the others.
export const TRANSCRIPTEURS_FLUX = ['stub', 'openai'] as const
export type NomTranscripteurFlux = (typeof TRANSCRIPTEURS_FLUX)[number]
export const ADVERSAIRES = ['stub', 'openai'] as const
export type NomAdversaire = (typeof ADVERSAIRES)[number]
/** Rétor's voice on the written path. `elevenlabs` since 2026-12-26 (ADR-014). */
export const VOIX = ['stub', 'openai', 'elevenlabs'] as const
/**
 * Rétor's live voice (ADR-015): a speech-to-speech model for apps that speak protocol 3. On by
 * default: it needs the same key as the rest. `aucun` puts every answer back on the written path.
 */
export const RETORS_DIRECTS = ['aucun', 'openai'] as const
export type NomRetorDirect = (typeof RETORS_DIRECTS)[number]
export const JUGES = ['aucun', 'openai'] as const
/** The screening of chapter 11 on public takes. On by default: it needs the same key as the rest. */
export const MODERATEURS = ['aucun', 'openai'] as const
/** The written feedback of a recorded take. On by default, like the screening: same key. */
export const REDACTEURS = ['aucun', 'openai'] as const
export type NomRedacteur = (typeof REDACTEURS)[number]
export type NomJuge = (typeof JUGES)[number]
export type NomModerateur = (typeof MODERATEURS)[number]
export type NomVoix = (typeof VOIX)[number]

// prosodie/extraire.py sits one level above src/ and above dist/, so the same
// relative path works for `tsx src/index.ts` and for `node dist/index.js`.
const cheminScriptParDefaut = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'prosodie',
  'extraire.py',
)

const SchemaEnv = z.object({
  DATABASE_URL: z
    .string()
    .min(1)
    .refine((v) => v.startsWith('postgres://') || v.startsWith('postgresql://'), {
      message: 'DATABASE_URL must be a postgres:// or postgresql:// URL',
    }),
  SUPABASE_URL: z.url(),
  SUPABASE_SECRET_KEY: z.string().min(1),
  PROCESS: z.enum(PROCESSUS),
  WORKER_ID: z.string().min(1),
  LOG_LEVEL: z.enum(NIVEAUX_LOG).default('info'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  TRANSCRIPTEUR: z.enum(TRANSCRIPTEURS).default('stub'),
  // The three providers of the face-à-face. Only the stubs exist until the bench decides and
  // the keys arrive; the loop runs end to end on them (Phase 8).
  TRANSCRIPTEUR_FLUX: z.enum(TRANSCRIPTEURS_FLUX).default('stub'),
  ADVERSAIRE: z.enum(ADVERSAIRES).default('stub'),
  VOIX: z.enum(VOIX).default('stub'),
  RETOR_DIRECT: z.enum(RETORS_DIRECTS).default('openai'),
  /** The judged axes of the note. `aucun` while no key is wired: the measured half then carries it. */
  JUGE: z.enum(JUGES).default('aucun'),
  MODERATEUR: z.enum(MODERATEURS).default('openai'),
  REDACTEUR: z.enum(REDACTEURS).default('openai'),
  OPENAI_API_KEY: z.string().min(1).optional(),
  OPENAI_BASE_URL: z.url().optional(),
  /** The French voices (ADR-014). With it every line La Ville says is ElevenLabs'. */
  ELEVENLABS_API_KEY: z.string().min(1).optional(),
  FFMPEG_PATH: z.string().min(1).default('ffmpeg'),
  // Built bundle of apps/web, served by the public process. Unset means no public pages,
  // which is what a local worker or a developer's machine wants.
  DOSSIER_WEB: z.string().min(1).optional(),
  /** Built bundle of apps/admin, served under /admin by the public process. */
  DOSSIER_ADMIN: z.string().min(1).optional(),
  PYTHON_PATH: z.string().min(1).default('python3'),
  PROSODIE_SCRIPT: z.string().min(1).default(cheminScriptParDefaut),
  INTERVALLE_INACTIF_MS: z.coerce.number().int().min(100).default(2000),
  DELAI_OUTIL_MS: z.coerce.number().int().min(1000).default(120_000),
  // The e-mail a duel sends to an invitee who answered by the link and has no app to push to.
  // The same Gmail app password as the sign-in codes; without it, no e-mail leaves and the job
  // says so in its log.
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASS: z.string().min(1).optional(),
  SMTP_SENDER: z.string().min(1).optional(),
  /** Where the public pages live: the duel link in an e-mail is built on it. Rebecca's domain,
   *  a CNAME to this app (2026-12-03); the Fly hostname still serves the same pages. */
  URL_PUBLIQUE: z.url().default('https://app.liebeneloquence.com'),
  // Store subscriptions (ADR-013). Without all three the purchase routes are not mounted and the
  // public process says so in its log: nobody can buy, nothing else changes.
  REVENUECAT_SECRET_KEY: z.string().min(1).optional(),
  REVENUECAT_PROJET: z.string().min(1).optional(),
  REVENUECAT_WEBHOOK_SECRET: z.string().min(16).optional(),
})

export interface Config {
  databaseUrl: string
  supabaseUrl: string
  supabaseSecretKey: string
  processus: Processus
  workerId: string
  logLevel: NiveauLog
  port: number
  transcripteur: NomTranscripteur
  transcripteurFlux: NomTranscripteurFlux
  adversaire: NomAdversaire
  voix: NomVoix
  retorDirect: NomRetorDirect
  juge: NomJuge
  moderateur: NomModerateur
  redacteur: NomRedacteur
  openai: { cle: string; base?: string } | null
  elevenlabs: ConfigElevenLabs | null
  ffmpegPath: string
  dossierWeb: string | undefined
  dossierAdmin: string | undefined
  pythonPath: string
  prosodieScript: string
  intervalleInactifMs: number
  delaiOutilMs: number
  courriel: {
    hote: string
    port: number
    utilisateur: string
    motDePasse: string
    expediteur: string
  } | null
  urlPublique: string
  revenuecat: ConfigRevenueCat | null
}

export class ErreurConfig extends Error {
  override name = 'ErreurConfig'
}

/**
 * Parse the environment into a typed Config. Empty strings count as unset.
 * PROCESS falls back to FLY_PROCESS_GROUP (set by Fly on every machine),
 * WORKER_ID to "<hostname>-<pid>".
 */
export function chargerConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const nettoye: Record<string, string> = {}
  for (const [cle, valeur] of Object.entries(env)) {
    if (valeur !== undefined && valeur !== '') nettoye[cle] = valeur
  }
  nettoye['PROCESS'] ??= nettoye['FLY_PROCESS_GROUP'] ?? ''
  nettoye['WORKER_ID'] ??= `${os.hostname()}-${process.pid}`

  const resultat = SchemaEnv.safeParse(nettoye)
  if (!resultat.success) {
    throw new ErreurConfig(`Invalid environment:\n${z.prettifyError(resultat.error)}`)
  }
  const e = resultat.data
  return {
    databaseUrl: e.DATABASE_URL,
    supabaseUrl: e.SUPABASE_URL,
    supabaseSecretKey: e.SUPABASE_SECRET_KEY,
    processus: e.PROCESS,
    workerId: e.WORKER_ID,
    logLevel: e.LOG_LEVEL,
    port: e.PORT,
    transcripteur: e.TRANSCRIPTEUR,
    transcripteurFlux: e.TRANSCRIPTEUR_FLUX,
    adversaire: e.ADVERSAIRE,
    voix: e.VOIX,
    retorDirect: e.RETOR_DIRECT,
    juge: e.JUGE,
    moderateur: e.MODERATEUR,
    redacteur: e.REDACTEUR,
    openai: e.OPENAI_API_KEY
      ? { cle: e.OPENAI_API_KEY, ...(e.OPENAI_BASE_URL ? { base: e.OPENAI_BASE_URL } : {}) }
      : null,
    elevenlabs: e.ELEVENLABS_API_KEY ? { cle: e.ELEVENLABS_API_KEY } : null,
    ffmpegPath: e.FFMPEG_PATH,
    dossierWeb: e.DOSSIER_WEB,
    dossierAdmin: e.DOSSIER_ADMIN,
    pythonPath: e.PYTHON_PATH,
    prosodieScript: e.PROSODIE_SCRIPT,
    intervalleInactifMs: e.INTERVALLE_INACTIF_MS,
    delaiOutilMs: e.DELAI_OUTIL_MS,
    courriel:
      e.SMTP_HOST && e.SMTP_USER && e.SMTP_PASS
        ? {
            hote: e.SMTP_HOST,
            port: e.SMTP_PORT,
            utilisateur: e.SMTP_USER,
            motDePasse: e.SMTP_PASS,
            expediteur: e.SMTP_SENDER ?? e.SMTP_USER,
          }
        : null,
    urlPublique: e.URL_PUBLIQUE,
    revenuecat:
      e.REVENUECAT_SECRET_KEY && e.REVENUECAT_PROJET && e.REVENUECAT_WEBHOOK_SECRET
        ? {
            cle: e.REVENUECAT_SECRET_KEY,
            projet: e.REVENUECAT_PROJET,
            secretWebhook: e.REVENUECAT_WEBHOOK_SECRET,
          }
        : null,
  }
}
