// Entry point. HTTP always; the worker loop only when PROCESS=worker.
import path from 'node:path'

import { chargerConfig } from './config.js'
import * as db from './db.js'
import { creerPool, echouerJob, reclamerJob, terminerJob, TYPES_JOB } from './db.js'
import {
  Conduite,
  choisirAdversaire,
  choisirRetorDirect,
  choisirTranscripteurFlux,
  choisirVoix,
  type Canal,
} from './debat/index.js'
import { creerOperationsAssistant } from './assistant.js'
import { creerDecodeur } from './audio/decoder.js'
import { remodeleurPraat } from './audio/modeleur.js'
import { ExtracteurProsodiePraat } from './audio/prosodie.js'
import { mesureurTon } from './ville/registres.js'
import type { DependancesVille } from './ville/routes.js'
import { lecteurRevenueCat } from './abonnements/revenuecat.js'
import type { DependancesAbonnements } from './abonnements/routes.js'
import { attendreFermeturesDebats, demarrerHttp, type DependancesAssistant } from './http.js'
import { creerHandlers } from './jobs/index.js'
import { creerLogger } from './log.js'
import { TranscripteurOpenAI } from './openai/transcripteur.js'
import { roleDuJeton } from './regles/dicter.js'
import { creerClientSupabase, creerComptes, creerStockage } from './stockage.js'
import { Worker } from './worker.js'

const DELAI_ARRET_MS = 30_000

async function principal(): Promise<void> {
  const config = chargerConfig()
  const log = creerLogger(config.logLevel, {
    processus: config.processus,
    worker_id: config.workerId,
  })

  const fermetures: Array<() => Promise<void>> = []
  let boucle: Promise<void> = Promise.resolve()
  let worker: Worker | undefined

  // The public process runs the face-à-face: one session per socket, over its own pool.
  let debat: { creerConduite(canal: Canal): Conduite } | undefined
  let assistant: DependancesAssistant | undefined
  let ville: DependancesVille | undefined
  let abonnements: DependancesAbonnements | undefined
  if (config.processus === 'temps-reel') {
    const pool = creerPool(config.databaseUrl)
    const supabase = creerClientSupabase(config.supabaseUrl, config.supabaseSecretKey)
    const journalDebat = creerLogger(config.logLevel, { module: 'debat' })
    const adversaire = choisirAdversaire(config.adversaire, config.openai)
    const retorDirect = choisirRetorDirect(config.retorDirect, config.openai, journalDebat)
    debat = {
      creerConduite: (canal) =>
        new Conduite(
          {
            depot: {
              utilisateurDuJeton: async (jeton) => {
                const { data, error } = await supabase.auth.getUser(jeton)
                return error ? null : (data.user?.id ?? null)
              },
              lireDebat: (id, uid) => db.lireDebatOuvert(pool, id, uid),
              lireTours: (id) => db.lireToursDebat(pool, id),
              prendreSession: (id) => db.prendreSessionDebat(pool, id),
              ecrireTour: (id, numero, locuteur, texte, dureeS, session) =>
                db.enregistrerTourDebat(pool, id, numero, locuteur, texte, dureeS, session),
              cloturer: (id, issue, session, consommation) =>
                db.cloturerDebat(pool, id, issue, session, consommation),
              reprendre: (id) => db.reprendreDebat(pool, id),
              demanderDebrief: (id) =>
                db.creerJob(pool, 'debriefer_debat', { debat_id: id }, `debrief:${id}`),
            },
            transcripteur: choisirTranscripteurFlux(
              config.transcripteurFlux,
              config.openai,
              journalDebat,
            ),
            adversaire,
            voix: choisirVoix(config.voix, config.openai, config.elevenlabs),
            retorDirect,
            log: journalDebat,
          },
          canal,
        ),
    }
    fermetures.push(() => pool.end())

    // Rebecca's assistant in the admin. Same key as the rest; without one, the route says so.
    if (config.openai) {
      const transcripteur = new TranscripteurOpenAI(config.openai)
      assistant = {
        estAdmin: async (jeton) => {
          // getUser checks the token with Supabase; the role is then read from that same token,
          // where the access-token hook puts it (the stored user does not carry it).
          const { error } = await supabase.auth.getUser(jeton)
          return !error && roleDuJeton(jeton) === 'admin'
        },
        transcrire: async (audio) =>
          (await transcripteur.transcrire({ ...audio, langue: 'fr' })).texte,
        operations: creerOperationsAssistant(pool, config.openai, config.elevenlabs),
      }
    }
    // La Ville: same key, same pool, the same check of the person's token as the face-à-face.
    if (config.openai) {
      const journalTon = creerLogger(config.logLevel, { module: 'ville-ton' })
      ville = {
        utilisateurDuJeton: async (jeton) => {
          const { data, error } = await supabase.auth.getUser(jeton)
          return error ? null : (data.user?.id ?? null)
        },
        db: pool,
        openai: config.openai,
        elevenlabs: config.elevenlabs,
        supabase,
        // « Le ton juste »: each take measured with the same tools as a person's takes.
        mesurerTon: mesureurTon(
          creerDecodeur({ ffmpegPath: config.ffmpegPath, delaiMs: 20_000 }),
          new ExtracteurProsodiePraat({
            pythonPath: config.pythonPath,
            scriptPath: config.prosodieScript,
            delaiMs: 20_000,
          }),
        ),
        // A take that missed its register is reshaped by Praat before a new one is paid for.
        remodelerTon: remodeleurPraat({
          ffmpegPath: config.ffmpegPath,
          pythonPath: config.pythonPath,
          scriptPath: path.join(path.dirname(config.prosodieScript), 'modeler.py'),
          delaiMs: 20_000,
        }),
        journalTon: (p) => journalTon.info(p, 'prise de ton'),
      }
    }
    // Store subscriptions: the same check of the person's token, RevenueCat read with a
    // read-only key.
    if (config.revenuecat) {
      abonnements = {
        db: pool,
        lecteur: lecteurRevenueCat(config.revenuecat),
        secretWebhook: config.revenuecat.secretWebhook,
        utilisateurDuJeton: async (jeton) => {
          const { data, error } = await supabase.auth.getUser(jeton)
          return error ? null : (data.user?.id ?? null)
        },
        log: creerLogger(config.logLevel, { module: 'abonnements' }),
      }
    } else {
      log.warn('abonnements eteints : cles RevenueCat absentes')
    }
    log.info(
      {
        transcripteur: config.transcripteurFlux,
        adversaire: config.adversaire,
        voix: config.voix,
      },
      'face-a-face pret',
    )
  }

  const http = demarrerHttp(config, log, debat, assistant, ville, abonnements)
  // Order matters on the way out: close the sockets, let every debate finish writing its
  // outcome, and only then end the pool. The other way round charged a session to everyone who
  // was mid-debate during a deploy.
  fermetures.unshift(http.fermer, attendreFermeturesDebats)

  if (config.processus === 'worker') {
    const pool = creerPool(config.databaseUrl)
    const supabase = creerClientSupabase(config.supabaseUrl, config.supabaseSecretKey)
    const handlers = creerHandlers({
      config,
      pool,
      stockage: creerStockage(supabase),
      comptes: creerComptes(supabase),
    })
    worker = new Worker({
      reclamer: (types) => reclamerJob(pool, config.workerId, types),
      terminer: (id) => terminerJob(pool, id),
      echouer: (id, erreur) => echouerJob(pool, id, erreur),
      handlers,
      log,
      intervalleInactifMs: config.intervalleInactifMs,
    })
    log.info({ types: TYPES_JOB }, 'types de jobs pris en charge')
    boucle = worker.demarrer()
    fermetures.push(() => pool.end())
  }

  let arretDemande = false
  const arreter = (signal: NodeJS.Signals): void => {
    if (arretDemande) return
    arretDemande = true
    log.info({ signal }, 'arret demande')
    const limite = setTimeout(() => {
      log.error('arret force apres le delai')
      process.exit(1)
    }, DELAI_ARRET_MS)
    limite.unref()

    worker?.arreter()
    void boucle
      .catch((erreur: unknown) =>
        log.error({ err: erreur }, 'la boucle du worker s est terminee en erreur'),
      )
      .then(async () => {
        for (const fermer of fermetures) {
          try {
            await fermer()
          } catch (erreur) {
            log.error({ err: erreur }, 'fermeture en erreur')
          }
        }
        log.info('arret termine')
        process.exit(0)
      })
  }
  process.once('SIGTERM', arreter)
  process.once('SIGINT', arreter)

  process.on('unhandledRejection', (raison) => {
    log.fatal({ err: raison }, 'promesse rejetee sans gestion')
    process.exit(1)
  })
}

principal().catch((erreur: unknown) => {
  console.error(erreur instanceof Error ? erreur.message : erreur)
  process.exit(1)
})
