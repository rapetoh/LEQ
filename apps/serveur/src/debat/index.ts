// Composition of the face-à-face: which provider answers, which one transcribes, which one
// speaks. Only the stubs exist until the bench picks the providers and the keys arrive; the
// switch is the single place where that changes (decision 13 of the plan).
import type { NomAdversaire, NomRetorDirect, NomTranscripteurFlux, NomVoix } from '../config.js'
import { VoixElevenLabs, type ConfigElevenLabs } from '../elevenlabs/voix.js'
import type { Logger } from '../log.js'
import { AdversaireOpenAI } from '../openai/adversaire.js'
import { RetorDirectOpenAI } from '../openai/direct.js'
import type { ConfigOpenAI } from '../openai/client.js'
import { TranscripteurFluxOpenAI } from '../openai/flux.js'
import { VoixOpenAI } from '../openai/voix.js'
import {
  AdversaireStub,
  TranscripteurFluxStub,
  VoixStub,
  type Adversaire,
  type RetorDirect,
  type TranscripteurFlux,
  type Voix,
} from './fournisseurs.js'

export * from './protocole.js'
export * from './session.js'
export * from './fournisseurs.js'
export { Conduite, type Canal, type DepotDebat, type DebatOuvert } from './conduite.js'

/** A named provider without its key is a configuration error, and it is said at start-up. */
function exigerCle(nom: string, openai: ConfigOpenAI | null): ConfigOpenAI {
  if (!openai) throw new Error(`${nom}=openai demande OPENAI_API_KEY`)
  return openai
}

export function choisirAdversaire(nom: NomAdversaire, openai: ConfigOpenAI | null): Adversaire {
  switch (nom) {
    case 'stub':
      return new AdversaireStub()
    case 'openai':
      return new AdversaireOpenAI(exigerCle('ADVERSAIRE', openai))
  }
}

export function choisirTranscripteurFlux(
  nom: NomTranscripteurFlux,
  openai: ConfigOpenAI | null,
  log?: Logger,
): TranscripteurFlux {
  switch (nom) {
    case 'stub':
      return new TranscripteurFluxStub()
    case 'openai':
      return new TranscripteurFluxOpenAI(exigerCle('TRANSCRIPTEUR_FLUX', openai), log)
  }
}

export function choisirVoix(
  nom: NomVoix,
  openai: ConfigOpenAI | null,
  elevenlabs: ConfigElevenLabs | null = null,
): Voix {
  switch (nom) {
    case 'stub':
      return new VoixStub()
    case 'openai':
      return new VoixOpenAI(exigerCle('VOIX', openai))
    case 'elevenlabs':
      if (!elevenlabs) throw new Error('VOIX=elevenlabs demande ELEVENLABS_API_KEY')
      return new VoixElevenLabs(elevenlabs)
  }
}

/**
 * Rétor's live voice, or none. Without a key it is none rather than an error: the written path
 * still answers every turn, and a developer's machine on stubs has no key to give it.
 */
export function choisirRetorDirect(
  nom: NomRetorDirect,
  openai: ConfigOpenAI | null,
  log?: Logger,
): RetorDirect | null {
  if (nom === 'aucun' || !openai) return null
  return new RetorDirectOpenAI(openai, log)
}
