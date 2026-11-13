// Composition root of the worker: wires real dependencies into every job handler.
import type { Pool } from 'pg'
import { creerDecodeur } from '../audio/decoder.js'
import { ExtracteurProsodiePraat } from '../audio/prosodie.js'
import type { Config } from '../config.js'
import { creerLogger } from '../log.js'
import { evaluerRegle, LISTE_BEQUILLES_PAR_DEFAUT, mesurer } from '../contrat.js'
import * as db from '../db.js'
import type { TypeJob } from '../db.js'
import {
  BUCKET_AUDIO_PUBLIC,
  BUCKET_AUDIO_TENTATIVES,
  type Comptes,
  type Stockage,
} from '../stockage.js'
import { JugeOpenAI } from '../openai/juge.js'
import { ModerateurOpenAI } from '../openai/moderation.js'
import { RedacteurOpenAI } from '../openai/redacteur.js'
import { choisirTranscripteur } from '../transcription/index.js'
import { choisirAdversaire } from '../debat/index.js'
import { envoyerViaExpo, notifierRetourPret } from '../notifications/expoPush.js'
import { creerHandlerAnalyserTentative, type DepotAnalyse } from './analyserTentative.js'
import { creerHandlerBalayerAudio } from './balayerAudio.js'
import {
  creerHandlerEnvoyerResultatArene,
  creerHandlerFermerDuels,
  creerHandlerRoterSujetArene,
  creerHandlerSupprimerAudioPublic,
} from './arene.js'
import { creerHandlerDebrieferDebat } from './debrieferDebat.js'
import { creerHandlerEnvoyerAnnonce } from './envoyerAnnonce.js'
import { creerHandlerEvaluerJeu } from './evaluerJeu.js'
import { creerHandlerNotifierModeration } from './moderation.js'
import { creerHandlerNotifierDuel } from './notifierDuel.js'
import { creerEnvoyeurCourriel } from '../notifications/courriel.js'
import { creerHandlerPurgerAnonymes } from './purgerAnonymes.js'
import { creerHandlerSupprimerCompte } from './supprimerCompte.js'
import type { HandlerJob } from './types.js'

export type { ContexteJob, HandlerJob } from './types.js'

export interface DependancesHandlers {
  config: Config
  pool: Pool
  stockage: Stockage
  comptes: Comptes
}

export function creerDepotAnalyse(pool: Pool): DepotAnalyse {
  return {
    lireTentative: (id) => db.lireTentative(pool, id),
    mettreAJourStatut: (id, statut) => db.mettreAJourStatut(pool, id, statut),
    mettreAJourDuree: (id, dureeS) => db.mettreAJourDuree(pool, id, dureeS),
    lireGrillePubliee: () => db.lireGrillePubliee(pool),
    lirePoidsNote: () => db.lirePoidsNote(pool),
    lireMotsBequilles: () => db.lireListeMotsBequilles(pool, LISTE_BEQUILLES_PAR_DEFAUT),
    lireJeu: (id) => db.lireJeuDeTentative(pool, id),
    lireSujet: (id) => db.lireSujetDeTentative(pool, id),
    enregistrerAnalyseEtEvaluation: (analyse, evaluation, resultatJeu) =>
      db.enregistrerAnalyseEtEvaluation(pool, analyse, evaluation, resultatJeu ?? null),
    marquerAudioSupprime: (id) => db.marquerAudioSupprime(pool, id),
    enregistrerCheminPublic: (id, chemin) => db.enregistrerCheminPublic(pool, id, chemin),
    marquerEchecTechnique: (id, erreur) => db.marquerEchecTechnique(pool, id, erreur),
    marquerAbandonTechnique: (id, audioSupprime, erreur) =>
      db.marquerAbandonTechnique(pool, id, audioSupprime, erreur),
  }
}

export function creerHandlers(deps: DependancesHandlers): Record<TypeJob, HandlerJob> {
  const { config, pool, stockage, comptes } = deps
  const suppression = { ex: pool, stockage, comptes }
  return {
    analyser_tentative: creerHandlerAnalyserTentative({
      depot: creerDepotAnalyse(pool),
      stockage: {
        telecharger: (chemin) => stockage.telecharger(BUCKET_AUDIO_TENTATIVES, chemin),
        supprimer: (chemin) => stockage.supprimer(BUCKET_AUDIO_TENTATIVES, [chemin]),
        // Same path in the public bucket: the take is identified by its attempt everywhere.
        copierVersPublic: async (chemin, octets) => {
          await stockage.televerser(BUCKET_AUDIO_PUBLIC, chemin, octets, 'audio/mp4')
          return chemin
        },
      },
      notifier: (utilisateurId, tentativeId) =>
        notifierRetourPret(
          {
            ex: pool,
            envoyer: envoyerViaExpo,
            log: creerLogger(config.logLevel, { module: 'push' }),
          },
          utilisateurId,
          tentativeId,
        ),
      transcripteur: choisirTranscripteur(config.transcripteur, config.openai),
      decoder: creerDecodeur({ ffmpegPath: config.ffmpegPath, delaiMs: config.delaiOutilMs }),
      prosodie: new ExtracteurProsodiePraat({
        pythonPath: config.pythonPath,
        scriptPath: config.prosodieScript,
        delaiMs: config.delaiOutilMs,
      }),
      mesurer,
      evaluerRegle,
      // The judged axes. Absent while no key is wired: the measured half carries the note alone.
      ...(config.juge === 'openai' && config.openai ? { juge: new JugeOpenAI(config.openai) } : {}),
      // The screening of a public take's transcript. Same key; off without one.
      ...(config.moderateur === 'openai' && config.openai
        ? { moderateur: new ModerateurOpenAI(config.openai) }
        : {}),
      // The written feedback a person reads after the measures. Same key; off without one.
      ...(config.redacteur === 'openai' && config.openai
        ? { redacteur: new RedacteurOpenAI(config.openai) }
        : {}),
    }),
    supprimer_compte: creerHandlerSupprimerCompte(suppression),
    balayer_audio: creerHandlerBalayerAudio({ ex: pool, stockage }),
    purger_anonymes: creerHandlerPurgerAnonymes(suppression),
    envoyer_annonce: creerHandlerEnvoyerAnnonce({ ex: pool, envoyer: envoyerViaExpo }),
    roter_sujet_arene: creerHandlerRoterSujetArene({ ex: pool, stockage }),
    fermer_duels: creerHandlerFermerDuels({ ex: pool, stockage }),
    supprimer_audio_public: creerHandlerSupprimerAudioPublic({ ex: pool, stockage }),
    envoyer_resultat_arene: creerHandlerEnvoyerResultatArene({ ex: pool, envoyer: envoyerViaExpo }),
    notifier_moderation: creerHandlerNotifierModeration({ ex: pool, envoyer: envoyerViaExpo }),
    evaluer_jeu: creerHandlerEvaluerJeu({
      lireStatut: async (id) => (await db.lireTentative(pool, id))?.statut ?? null,
      lireJeu: (id) => db.lireJeuDeTentative(pool, id),
      enregistrer: (id, resultat) => db.enregistrerResultatJeu(pool, id, resultat),
      abandonner: (id, erreur) => db.marquerAbandonTechnique(pool, id, true, erreur),
    }),
    notifier_duel: creerHandlerNotifierDuel({
      ex: pool,
      envoyer: envoyerViaExpo,
      courriel: creerEnvoyeurCourriel(config),
      urlPublique: config.urlPublique,
    }),
    debriefer_debat: creerHandlerDebrieferDebat({
      ex: pool,
      adversaire: choisirAdversaire(config.adversaire, config.openai),
    }),
  }
}
