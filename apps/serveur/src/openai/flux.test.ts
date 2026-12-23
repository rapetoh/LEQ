import type { AddressInfo } from 'node:net'

import { afterEach, describe, expect, it } from 'vitest'
import { WebSocketServer, type WebSocket } from 'ws'

import { TranscripteurFluxOpenAI } from './flux.js'

// The live transcript of the person's turn, against a stand-in for the Realtime API.
//
// Found on 2026-12-23 by driving the real providers: the provider's voice detection commits a
// sentence at each pause and sends its words up to a second later. « J'ai fini » pressed in
// between closed the turn with nothing in it, and the server gave the floor back as if the
// person had said nothing.

type Evenement = Record<string, unknown> & { type: string }

let serveur: WebSocketServer | null = null

afterEach(() => {
  serveur?.close()
  serveur = null
})

async function demarrer() {
  const recus: Evenement[] = []
  let client: WebSocket | null = null
  serveur = new WebSocketServer({ port: 0 })
  serveur.on('connection', (socket) => {
    client = socket
    socket.on('message', (brut) => recus.push(JSON.parse(brut.toString()) as Evenement))
  })
  await new Promise<void>((resoudre) => serveur!.on('listening', resoudre))
  const port = (serveur.address() as AddressInfo).port
  const envoyer = (e: Evenement) => client?.send(JSON.stringify(e))
  return { recus, base: `http://127.0.0.1:${port}`, envoyer, client: () => client }
}

async function ouvrir(base: string) {
  const segments: string[] = []
  const flux = new TranscripteurFluxOpenAI({ cle: 'k', base }).ouvrir({
    langue: 'fr',
    surSegment: (s) => segments.push(s.texte),
  })
  // Two seconds of speech, sent before the socket is even open.
  flux.ecrire(new Uint8Array(64_000))
  return { flux, segments }
}

const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms))

describe('TranscripteurFluxOpenAI.terminer', () => {
  it('attend les mots d’une phrase déjà close quand le tour finit avant eux', async () => {
    const faux = await demarrer()
    const { flux } = await ouvrir(faux.base)
    await attendre(50)
    // The provider closes the sentence on a pause; its words are not back yet.
    faux.envoyer({ type: 'input_audio_buffer.committed', item_id: 'p1' })
    await attendre(20)
    const tour = flux.terminer()
    await attendre(150)
    faux.envoyer({
      type: 'conversation.item.input_audio_transcription.completed',
      item_id: 'p1',
      transcript: 'Je pense au contraire que le télétravail rend les équipes plus productives.',
    })
    await expect(tour).resolves.toMatchObject({
      texte: 'Je pense au contraire que le télétravail rend les équipes plus productives.',
    })
    // Nothing was left to commit: the provider would have refused an empty buffer.
    expect(faux.recus.some((e) => e.type === 'input_audio_buffer.commit')).toBe(false)
    flux.fermer()
  })

  it('attend toutes les phrases encore en cours, dans l’ordre', async () => {
    const faux = await demarrer()
    const { flux } = await ouvrir(faux.base)
    await attendre(50)
    faux.envoyer({ type: 'input_audio_buffer.committed', item_id: 'p1' })
    faux.envoyer({ type: 'input_audio_buffer.committed', item_id: 'p2' })
    await attendre(20)
    const tour = flux.terminer()
    faux.envoyer({
      type: 'conversation.item.input_audio_transcription.completed',
      item_id: 'p1',
      transcript: 'Pas du tout.',
    })
    await attendre(60)
    let fini = false
    void tour.then(() => (fini = true))
    await attendre(10)
    expect(fini).toBe(false)
    faux.envoyer({
      type: 'conversation.item.input_audio_transcription.completed',
      item_id: 'p2',
      transcript: 'Les bureaux se remplissent le mardi.',
    })
    await expect(tour).resolves.toMatchObject({
      texte: 'Pas du tout. Les bureaux se remplissent le mardi.',
    })
    flux.fermer()
  })

  it('commite ce qui reste et attend sa phrase quand la personne parlait encore', async () => {
    const faux = await demarrer()
    const { flux } = await ouvrir(faux.base)
    await attendre(50)
    const tour = flux.terminer()
    await attendre(30)
    expect(faux.recus.some((e) => e.type === 'input_audio_buffer.commit')).toBe(true)
    faux.envoyer({ type: 'input_audio_buffer.committed', item_id: 'p1' })
    await attendre(30)
    faux.envoyer({
      type: 'conversation.item.input_audio_transcription.completed',
      item_id: 'p1',
      transcript: 'Et pourtant.',
    })
    await expect(tour).resolves.toMatchObject({ texte: 'Et pourtant.' })
    flux.fermer()
  })

  it('ne retient pas le tour quand la phrase est perdue', async () => {
    const faux = await demarrer()
    const { flux } = await ouvrir(faux.base)
    await attendre(50)
    faux.envoyer({ type: 'input_audio_buffer.committed', item_id: 'p1' })
    await attendre(20)
    const tour = flux.terminer()
    faux.envoyer({ type: 'conversation.item.input_audio_transcription.failed', item_id: 'p1' })
    await expect(tour).resolves.toMatchObject({ texte: '' })
    flux.fermer()
  })

  it('rend le tour tout de suite quand tout est déjà transcrit', async () => {
    const faux = await demarrer()
    const { flux } = await ouvrir(faux.base)
    await attendre(50)
    faux.envoyer({ type: 'input_audio_buffer.committed', item_id: 'p1' })
    faux.envoyer({
      type: 'conversation.item.input_audio_transcription.completed',
      item_id: 'p1',
      transcript: 'Voilà.',
    })
    await attendre(30)
    const debut = Date.now()
    await expect(flux.terminer()).resolves.toMatchObject({ texte: 'Voilà.' })
    expect(Date.now() - debut).toBeLessThan(50)
    flux.fermer()
  })
})
