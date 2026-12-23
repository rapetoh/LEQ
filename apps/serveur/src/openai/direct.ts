// Rétor's live voice (ADR-015): one speech-to-speech session per debate, on the Realtime API.
//
// The person's audio goes in as they speak. When the conductor closes their turn, the buffer is
// committed and the model answers out loud: his voice and the words he is saying come back
// together, in under a second from the end of the turn (measured 0.6 to 0.7 s on 2026-12-23,
// where the written path took 2.5 to 3.2 s to produce his text alone).
//
// The model never takes the floor by itself. Its own turn detection is off: a pause in an
// argument is not the end of a turn (2026-09-19), and only the conductor decides when Rétor
// speaks. When the person cuts him off, the answer is cancelled and truncated where the phone
// stopped playing it, so the model does not remember saying what nobody heard.
import WebSocket from 'ws'

import type { ConsommationDirect } from '../debat/consommation.js'
import {
  motsEntendus,
  type ContexteRetorDirect,
  type MorceauReplique,
  type QuiParle,
  type RepliqueDirecte,
  type RetorDirect,
  type SessionDirecte,
} from '../debat/fournisseurs.js'
import type { Logger } from '../log.js'
import { TONS } from './adversaire.js'
import { baseDe, REGLES_ECRITURE, typographier, type ConfigOpenAI } from './client.js'
import { vers24kHz } from './flux.js'

/**
 * The small model: it answered in 0.6 to 0.7 s where the large one took 1.5 s, for a third of
 * the price, and argued as well on the probes of 2026-12-23. A debate is lost in the waiting.
 */
export const MODELE_DIRECT = 'gpt-realtime-2.1-mini'

/**
 * The two voices. The provider recommends these two for quality; Rebecca hears them before they
 * ship (Roch, 2026-12-23). The name of a preset never leaves this file.
 */
const VOIX: Record<QuiParle, string> = { homme: 'cedar', femme: 'marin' }

/** 24 kHz PCM16 mono: 48 bytes a millisecond, the voice's own clock. */
const OCTETS_PAR_MS = 48

/** Under 100 ms of audio the provider refuses a commit: nothing was said. */
const OCTETS_MIN_COMMIT = 100 * OCTETS_PAR_MS

/**
 * A ceiling on one answer, voice and reasoning included. The forty words are asked for in the
 * instructions; this only stops a runaway, and is far above what forty words take (about 400).
 */
const JETONS_MAX_REPONSE = 1500

/**
 * How much the model thinks before it speaks. Left to itself it spent 150 to 230 tokens on it and
 * started talking 1.2 to 1.7 s after the floor passed; at « low », 30 to 75 tokens and 0.66 to
 * 0.94 s, with answers as pointed (measured on 2026-12-23, five turns each). A debate is a
 * conversation: the second of silence costs more than the depth it buys.
 */
const EFFORT_REFLEXION = 'low'

/** How long the session may take to open before an answer gives up on it. */
const OUVERTURE_MAX_MS = 8_000

export function consigneDirecte(
  contexte: Pick<ContexteRetorDirect, 'these' | 'ton' | 'qui'>,
): string {
  const genre = contexte.qui === 'femme' ? 'une femme' : 'un homme'
  return `Tu es Rétor, l'adversaire d'un débat oral d'entraînement dans l'application LEQ. Tu es ${genre}.
Tu défends la thèse suivante, jusqu'au bout : « ${contexte.these} »
La personne en face la contredit, à voix haute. À chaque tour, tu réponds à ce qu'elle vient de dire, précisément, en une ou deux phrases courtes. Jamais plus de quarante mots.
Ton ton : ${TONS[contexte.ton] ?? TONS['ferme']}
Ta voix : tu parles uniquement en français de France, avec un accent français neutre, au débit naturel d'une vraie conversation. Pas de ton de présentateur, pas d'emphase en fin de phrase, pas de lecture appliquée. Tu parles comme quelqu'un de sûr de lui en face de la personne.
Tu tutoies la personne.
Tu ne dis jamais que tu es une intelligence artificielle, tu ne félicites pas, tu ne résumes pas. Tu argumentes.
Tu ne commentes jamais la façon dont la personne parle, sa voix, son accent, ses hésitations, la longueur de ce qu'elle dit, ni le fait qu'elle réponde ou non. Ce n'est pas ton rôle et cela ne défend pas la thèse.
Si elle n'a encore rien avancé, ou si tu n'as pas compris ce qu'elle a dit, tu poses une seule question précise sur le sujet, courte, à laquelle elle peut répondre tout de suite.
Si une de tes réponses a été coupée, c'est que la personne a repris la parole : tu ne reprends pas ta phrase, tu réponds à ce qu'elle dit maintenant.

${REGLES_ECRITURE}`
}

interface EvenementServeur {
  type: string
  delta?: string
  item?: { id?: string }
  item_id?: string
  response?: {
    id?: string
    status?: string
    status_details?: { reason?: string; error?: { message?: string } }
    usage?: {
      input_token_details?: {
        audio_tokens?: number
        text_tokens?: number
        cached_tokens_details?: { audio_tokens?: number; text_tokens?: number }
      }
      output_token_details?: { audio_tokens?: number; text_tokens?: number }
    }
  }
  error?: { message?: string; code?: string }
}

/** Errors that only say a cut arrived after the answer had ended: nothing to act on. */
const ERREURS_BENIGNES = new Set(['response_cancel_not_active'])

export class RetorDirectOpenAI implements RetorDirect {
  readonly nom = `openai:${MODELE_DIRECT}`

  constructor(
    private readonly config: ConfigOpenAI,
    private readonly log?: Logger,
  ) {}

  ouvrir(contexte: ContexteRetorDirect): SessionDirecte {
    return new SessionDirecteOpenAI(this.config, contexte, this.log)
  }
}

/** One answer being said. Its pieces are pushed by the socket and pulled by the conductor. */
class Replique implements RepliqueDirecte {
  private file: MorceauReplique[] = []
  private attente: (() => void) | null = null
  private finie = false
  private erreur: Error | null = null
  texte = ''
  audioMs = 0
  itemId: string | null = null
  coupeA: number | null = null

  constructor(private readonly surCoupe: (replique: Replique, entenduMs: number) => void) {}

  readonly morceaux: AsyncIterable<MorceauReplique> = {
    [Symbol.asyncIterator]: () => ({
      next: async (): Promise<IteratorResult<MorceauReplique>> => {
        for (;;) {
          if (this.coupeA !== null) return { done: true, value: undefined }
          const suivant = this.file.shift()
          if (suivant) return { done: false, value: suivant }
          if (this.erreur) throw this.erreur
          if (this.finie) return { done: true, value: undefined }
          await new Promise<void>((resoudre) => (this.attente = resoudre))
        }
      },
      return: async (): Promise<IteratorResult<MorceauReplique>> => {
        // The conductor stopped reading: whatever the model is still making is not wanted.
        if (!this.finie && this.coupeA === null) this.couper(0)
        return { done: true, value: undefined }
      },
    }),
  }

  pousser(morceau: MorceauReplique): void {
    if (this.finie || this.coupeA !== null) return
    this.file.push(morceau)
    this.reveiller()
  }

  terminer(erreur?: Error): void {
    if (this.finie) return
    this.finie = true
    if (erreur) this.erreur = erreur
    this.reveiller()
  }

  couper(entenduMs: number): void {
    if (this.coupeA !== null) return
    this.coupeA = Math.max(0, Math.min(Math.round(entenduMs), Math.round(this.audioMs)))
    this.surCoupe(this, this.coupeA)
    this.reveiller()
  }

  texteDit(): { texte: string; coupe: boolean } {
    const complet = typographier(this.texte)
    if (this.coupeA === null) return { texte: complet, coupe: false }
    if (this.finie && this.coupeA >= this.audioMs) return { texte: complet, coupe: false }
    return { texte: typographier(motsEntendus(this.texte, this.coupeA, this.audioMs)), coupe: true }
  }

  private reveiller(): void {
    const attente = this.attente
    this.attente = null
    attente?.()
  }
}

class SessionDirecteOpenAI implements SessionDirecte {
  private readonly socket: WebSocket
  private pret = false
  private ferme = false
  /** Frames sent before the session was configured, in order. */
  private enAttente: string[] = []
  private readonly reechantillonnage = { dernier: null as number | null }
  /** Bytes of 24 kHz audio appended since the last commit or clear. */
  private octetsTampon = 0
  private courante: Replique | null = null
  private resoudreOuverture: (() => void) | null = null
  private readonly ouverture: Promise<void>

  constructor(
    config: ConfigOpenAI,
    private readonly contexte: ContexteRetorDirect,
    private readonly log?: Logger,
  ) {
    const url = `${baseDe(config).replace(/^http/, 'ws')}/v1/realtime?model=${MODELE_DIRECT}`
    this.socket = new WebSocket(url, { headers: { Authorization: `Bearer ${config.cle}` } })
    this.ouverture = new Promise<void>((resoudre) => (this.resoudreOuverture = resoudre))
    this.socket.on('message', (brut) => this.recevoir(brut.toString()))
    this.socket.on('error', (erreur) => {
      this.log?.warn({ err: erreur }, 'retor en direct: socket en erreur')
    })
    this.socket.on('close', () => {
      this.ferme = true
      this.resoudreOuverture?.()
      this.courante?.terminer(new Error('retor en direct: session fermée'))
    })
  }

  get utilisable(): boolean {
    return !this.ferme
  }

  private envoyer(evenement: Record<string, unknown>): void {
    if (this.ferme) return
    const brut = JSON.stringify(evenement)
    if (!this.pret) {
      this.enAttente.push(brut)
      return
    }
    this.socket.send(brut)
  }

  private recevoir(brut: string): void {
    let e: EvenementServeur
    try {
      e = JSON.parse(brut) as EvenementServeur
    } catch {
      return
    }
    const r = this.courante
    switch (e.type) {
      case 'session.created':
        this.configurer()
        return
      case 'session.updated':
        if (this.pret) return
        this.pret = true
        for (const attente of this.enAttente) this.socket.send(attente)
        this.enAttente = []
        this.resoudreOuverture?.()
        return
      case 'response.output_item.added':
        if (r && e.item?.id && !r.itemId) r.itemId = e.item.id
        return
      case 'response.output_audio.delta': {
        if (!r || !e.delta) return
        const octets = new Uint8Array(Buffer.from(e.delta, 'base64'))
        r.audioMs += octets.byteLength / OCTETS_PAR_MS
        r.pousser({ type: 'audio', octets })
        return
      }
      case 'response.output_audio_transcript.delta':
        if (!r || !e.delta) return
        r.texte += e.delta
        r.pousser({ type: 'texte', texte: typographier(r.texte) })
        return
      case 'response.done': {
        this.rapporter(e.response?.usage)
        if (!r) return
        this.courante = null
        const statut = e.response?.status
        if (statut === 'failed') {
          const raison = e.response?.status_details?.error?.message ?? 'échec'
          r.terminer(new Error(`retor en direct: ${raison}`))
          return
        }
        r.terminer()
        return
      }
      case 'error': {
        const code = e.error?.code ?? ''
        if (ERREURS_BENIGNES.has(code)) return
        this.log?.warn({ code, message: e.error?.message }, 'retor en direct: erreur')
        // An error while an answer is awaited and nothing of it has come yet: that answer will
        // not come. Once his voice is flowing, an error about something else does not stop it.
        if (r && r.audioMs === 0) {
          this.courante = null
          r.terminer(new Error(`retor en direct: ${e.error?.message ?? code}`))
        }
        return
      }
    }
  }

  private configurer(): void {
    this.socket.send(
      JSON.stringify({
        type: 'session.update',
        session: {
          type: 'realtime',
          output_modalities: ['audio'],
          instructions: consigneDirecte(this.contexte),
          max_output_tokens: JETONS_MAX_REPONSE,
          reasoning: { effort: EFFORT_REFLEXION },
          audio: {
            input: {
              format: { type: 'audio/pcm', rate: 24000 },
              // The person's words are transcribed apart, by the stream the screen reads.
              transcription: null,
              // The floor is the conductor's: the model answers when it is asked to.
              turn_detection: null,
            },
            output: {
              format: { type: 'audio/pcm', rate: 24000 },
              voice: VOIX[this.contexte.qui] ?? VOIX.homme,
            },
          },
        },
      }),
    )
    // A resume, or turns answered on the written path: the model starts with the whole debate.
    for (const tour of this.contexte.tours) this.ajouterTour(tour, true)
  }

  private ajouterTour(tour: { locuteur: 'utilisateur' | 'retor'; texte: string }, direct = false) {
    const evenement = {
      type: 'conversation.item.create',
      item:
        tour.locuteur === 'retor'
          ? {
              type: 'message',
              role: 'assistant',
              content: [{ type: 'output_text', text: tour.texte }],
            }
          : { type: 'message', role: 'user', content: [{ type: 'input_text', text: tour.texte }] },
    }
    if (direct) this.socket.send(JSON.stringify(evenement))
    else this.envoyer(evenement)
  }

  private rapporter(usage: NonNullable<EvenementServeur['response']>['usage']): void {
    if (!usage || !this.contexte.surConsommation) return
    const entree = usage.input_token_details ?? {}
    const caches = entree.cached_tokens_details ?? {}
    const sortie = usage.output_token_details ?? {}
    const partie: ConsommationDirect = {
      modele: MODELE_DIRECT,
      jetons_audio_entree: entree.audio_tokens ?? 0,
      jetons_audio_caches: caches.audio_tokens ?? 0,
      jetons_texte_entree: entree.text_tokens ?? 0,
      jetons_texte_caches: caches.text_tokens ?? 0,
      jetons_audio_sortie: sortie.audio_tokens ?? 0,
      jetons_texte_sortie: sortie.text_tokens ?? 0,
      reponses: 1,
    }
    this.contexte.surConsommation(partie)
  }

  ecouter(octets: Uint8Array): void {
    if (this.ferme || octets.byteLength === 0) return
    const audio = vers24kHz(octets, this.reechantillonnage)
    this.octetsTampon += audio.byteLength
    this.envoyer({ type: 'input_audio_buffer.append', audio: audio.toString('base64') })
  }

  oublier(): void {
    if (this.octetsTampon === 0) return
    this.octetsTampon = 0
    this.reechantillonnage.dernier = null
    this.envoyer({ type: 'input_audio_buffer.clear' })
  }

  repondre(): RepliqueDirecte {
    const replique = new Replique((r, entenduMs) => this.couper(r, entenduMs))
    if (this.ferme) {
      replique.terminer(new Error('retor en direct: session fermée'))
      return replique
    }
    // An answer still running (cut off, its `response.done` not yet back) is done with.
    this.courante?.terminer()
    this.courante = replique
    if (this.octetsTampon >= OCTETS_MIN_COMMIT) this.envoyer({ type: 'input_audio_buffer.commit' })
    else this.oublier()
    this.octetsTampon = 0
    this.reechantillonnage.dernier = null
    this.envoyer({ type: 'response.create' })
    // A session that never opens is an answer that never comes: the conductor falls back.
    if (!this.pret) {
      const minuteur = setTimeout(() => {
        if (this.pret || replique !== this.courante) return
        this.courante = null
        replique.terminer(new Error('retor en direct: ouverture trop lente'))
      }, OUVERTURE_MAX_MS)
      minuteur.unref?.()
      void this.ouverture.then(() => clearTimeout(minuteur))
    }
    return replique
  }

  private couper(replique: Replique, entenduMs: number): void {
    if (replique === this.courante) {
      this.envoyer({ type: 'response.cancel' })
      this.courante = null
      replique.terminer()
    }
    // The model keeps in memory only what was heard. Nothing heard, nothing to keep: the
    // provider refuses a truncation at zero on some items, so the item is deleted instead.
    if (!replique.itemId) return
    if (entenduMs <= 0) {
      this.envoyer({ type: 'conversation.item.delete', item_id: replique.itemId })
      return
    }
    this.envoyer({
      type: 'conversation.item.truncate',
      item_id: replique.itemId,
      content_index: 0,
      audio_end_ms: entenduMs,
    })
  }

  memoriser(tour: { locuteur: 'utilisateur' | 'retor'; texte: string }): void {
    if (tour.texte.trim() === '') return
    this.ajouterTour(tour)
  }

  fermer(): void {
    if (this.ferme) return
    this.ferme = true
    this.courante?.terminer()
    this.courante = null
    try {
      this.socket.close(1000, 'fin')
    } catch {
      // Already closing.
    }
  }
}
