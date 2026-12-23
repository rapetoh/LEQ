import type { AddressInfo } from 'node:net'

import { afterEach, describe, expect, it } from 'vitest'
import { WebSocketServer, type WebSocket } from 'ws'

import { motsEntendus } from '../debat/fournisseurs.js'
import { consigneDirecte, RetorDirectOpenAI } from './direct.js'

// Rétor's live voice against a stand-in for the Realtime API: the events this file sends, and
// what it makes of the ones it gets back. The real provider was probed on 2026-12-23 (ADR-015).

type Evenement = Record<string, unknown> & { type: string }

let serveur: WebSocketServer | null = null

afterEach(() => {
  serveur?.close()
  serveur = null
})

/** A realtime server that answers every `response.create` with three chunks of one second. */
async function demarrer(options: { lent?: boolean } = {}) {
  const recus: Evenement[] = []
  let client: WebSocket | null = null
  serveur = new WebSocketServer({ port: 0 })
  serveur.on('connection', (socket) => {
    client = socket
    socket.send(JSON.stringify({ type: 'session.created' }))
    socket.on('message', (brut) => {
      const e = JSON.parse(brut.toString()) as Evenement
      recus.push(e)
      if (e.type === 'session.update') socket.send(JSON.stringify({ type: 'session.updated' }))
      if (e.type === 'response.create') void repondre(socket, options.lent === true)
    })
  })
  await new Promise<void>((resoudre) => serveur!.on('listening', resoudre))
  const port = (serveur.address() as AddressInfo).port
  return { recus, base: `http://127.0.0.1:${port}`, client: () => client }
}

async function repondre(socket: WebSocket, lent: boolean) {
  const envoyer = (e: Evenement) => socket.readyState === 1 && socket.send(JSON.stringify(e))
  envoyer({ type: 'response.output_item.added', item: { id: 'item_1' } })
  const mots = ['Tu', 'oublies', 'le', 'coût', 'des', 'transports.']
  for (let i = 0; i < 3; i += 1) {
    if (lent) await new Promise((r) => setTimeout(r, 30))
    envoyer({
      type: 'response.output_audio_transcript.delta',
      delta: `${mots.slice(i * 2, i * 2 + 2).join(' ')} `,
    })
    envoyer({
      type: 'response.output_audio.delta',
      delta: Buffer.alloc(48_000).toString('base64'),
    })
  }
  if (lent) await new Promise((r) => setTimeout(r, 30))
  envoyer({
    type: 'response.done',
    response: {
      status: 'completed',
      usage: {
        input_token_details: {
          audio_tokens: 80,
          text_tokens: 140,
          cached_tokens_details: { audio_tokens: 0, text_tokens: 0 },
        },
        output_token_details: { audio_tokens: 60, text_tokens: 20 },
      },
    },
  })
}

const CONTEXTE = { these: 'Le télétravail nuit aux équipes.', ton: 'ferme', qui: 'homme' as const }

describe('la voix en direct de Rétor', () => {
  it("se règle sans détection de tour : c'est le serveur qui donne la parole", async () => {
    const { recus, base } = await demarrer()
    const session = new RetorDirectOpenAI({ cle: 'k', base }).ouvrir({ ...CONTEXTE, tours: [] })
    session.ecouter(new Uint8Array(3200))
    const replique = session.repondre()
    for await (const _ of replique.morceaux) {
      // drained
    }
    const reglage = recus.find((e) => e.type === 'session.update') as unknown as {
      session: {
        reasoning: { effort: string }
        audio: { input: { turn_detection: unknown }; output: { voice: string } }
      }
    }
    expect(reglage.session.audio.input.turn_detection).toBeNull()
    expect(reglage.session.audio.output.voice).toBe('cedar')
    // Thinking long before speaking is a second of silence in a conversation.
    expect(reglage.session.reasoning.effort).toBe('low')
    session.fermer()
  })

  it("répond avec sa voix et ses mots, et rapporte ce qu'il a consommé", async () => {
    const { recus, base } = await demarrer()
    const parties: unknown[] = []
    const session = new RetorDirectOpenAI({ cle: 'k', base }).ouvrir({
      ...CONTEXTE,
      tours: [],
      surConsommation: (partie) => parties.push(partie),
    })
    // 300 ms of the person at 16 kHz: committed, then answered.
    for (let i = 0; i < 3; i += 1) session.ecouter(new Uint8Array(3200))
    const replique = session.repondre()
    let audio = 0
    const textes: string[] = []
    for await (const morceau of replique.morceaux) {
      if (morceau.type === 'audio') audio += morceau.octets.byteLength
      else textes.push(morceau.texte)
    }
    expect(audio).toBe(144_000)
    expect(textes.at(-1)).toBe('Tu oublies le coût des transports.')
    expect(replique.texteDit()).toEqual({
      texte: 'Tu oublies le coût des transports.',
      coupe: false,
    })
    const types = recus.map((e) => e.type)
    expect(types.indexOf('input_audio_buffer.commit')).toBeLessThan(
      types.indexOf('response.create'),
    )
    expect(parties).toEqual([expect.objectContaining({ jetons_audio_sortie: 60, reponses: 1 })])
    session.fermer()
  })

  it("s'arrête où il a été coupé et oublie la fin, côté modèle comme côté texte", async () => {
    const { recus, base } = await demarrer({ lent: true })
    const session = new RetorDirectOpenAI({ cle: 'k', base }).ouvrir({ ...CONTEXTE, tours: [] })
    for (let i = 0; i < 3; i += 1) session.ecouter(new Uint8Array(3200))
    const replique = session.repondre()
    let morceauxAudio = 0
    for await (const morceau of replique.morceaux) {
      if (morceau.type !== 'audio') continue
      morceauxAudio += 1
      // Two seconds produced, one and a half heard.
      if (morceauxAudio === 2) replique.couper(1500)
    }
    await new Promise((r) => setTimeout(r, 50))
    expect(recus.some((e) => e.type === 'response.cancel')).toBe(true)
    expect(recus.find((e) => e.type === 'conversation.item.truncate')).toMatchObject({
      item_id: 'item_1',
      audio_end_ms: 1500,
    })
    expect(replique.texteDit()).toEqual({ texte: 'Tu oublies le…', coupe: true })
    session.fermer()
  })

  it("efface ce qu'il n'a pas encore dit quand il est coupé avant d'avoir été entendu", async () => {
    const { recus, base } = await demarrer({ lent: true })
    const session = new RetorDirectOpenAI({ cle: 'k', base }).ouvrir({ ...CONTEXTE, tours: [] })
    for (let i = 0; i < 3; i += 1) session.ecouter(new Uint8Array(3200))
    const replique = session.repondre()
    for await (const morceau of replique.morceaux) {
      if (morceau.type === 'audio') replique.couper(0)
    }
    await new Promise((r) => setTimeout(r, 50))
    expect(recus.find((e) => e.type === 'conversation.item.delete')).toMatchObject({
      item_id: 'item_1',
    })
    expect(replique.texteDit()).toEqual({ texte: '', coupe: true })
    session.fermer()
  })

  it('ne valide rien quand la personne n’a presque rien dit', async () => {
    const { recus, base } = await demarrer()
    const session = new RetorDirectOpenAI({ cle: 'k', base }).ouvrir({ ...CONTEXTE, tours: [] })
    session.ecouter(new Uint8Array(320))
    const replique = session.repondre()
    for await (const _ of replique.morceaux) {
      // drained
    }
    const types = recus.map((e) => e.type)
    expect(types).not.toContain('input_audio_buffer.commit')
    expect(types).toContain('input_audio_buffer.clear')
    session.fermer()
  })

  it('commence avec tout le débat quand il reprend', async () => {
    const { recus, base } = await demarrer()
    const session = new RetorDirectOpenAI({ cle: 'k', base }).ouvrir({
      ...CONTEXTE,
      tours: [
        { locuteur: 'utilisateur', texte: 'On gagne du temps.' },
        { locuteur: 'retor', texte: 'Pas en réunion.' },
      ],
    })
    const replique = session.repondre()
    for await (const _ of replique.morceaux) {
      // drained
    }
    const items = recus.filter((e) => e.type === 'conversation.item.create') as unknown as Array<{
      item: { role: string }
    }>
    expect(items.map((e) => e.item.role)).toEqual(['user', 'assistant'])
    session.fermer()
  })

  it('échoue au lieu de se taire quand la session tombe', async () => {
    const { base, client } = await demarrer({ lent: true })
    const session = new RetorDirectOpenAI({ cle: 'k', base }).ouvrir({ ...CONTEXTE, tours: [] })
    for (let i = 0; i < 3; i += 1) session.ecouter(new Uint8Array(3200))
    await new Promise((r) => setTimeout(r, 50))
    const replique = session.repondre()
    client()?.terminate()
    await expect(
      (async () => {
        for await (const _ of replique.morceaux) {
          // drained
        }
      })(),
    ).rejects.toThrow()
    expect(session.utilisable).toBe(false)
  })
})

describe('ce que la personne a entendu', () => {
  it('garde la part des mots qui correspond à la part de voix entendue', () => {
    expect(motsEntendus('un deux trois quatre', 2000, 4000)).toBe('un deux…')
    expect(motsEntendus('un deux trois quatre', 4000, 4000)).toBe('un deux trois quatre')
    expect(motsEntendus('un deux trois quatre', 500, 4000)).toBe('')
    expect(motsEntendus('Bon, alors voilà.', 2000, 3000)).toBe('Bon, alors…')
  })
})

describe('sa consigne', () => {
  it('le fait parler en français de France, sans commenter la voix de la personne', () => {
    const consigne = consigneDirecte(CONTEXTE)
    expect(consigne).toContain('français de France')
    expect(consigne).toContain('« Le télétravail nuit aux équipes. »')
    expect(consigne).toContain('Jamais plus de quarante mots')
  })
})
