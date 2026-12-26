import { afterEach, describe, expect, it, vi } from 'vitest'

import { parlerEnEntier, VoixElevenLabs, VOIX_FRANCAISES, voixFrancaise } from './voix.js'

const config = { cle: 'el-test', base: 'https://exemple.test/' }

interface Appel {
  url: string
  entetes: Record<string, string>
  corps: Record<string, unknown>
}

function interceptor(morceaux: Uint8Array[] = [new Uint8Array([1, 2, 3, 4])], statut = 200) {
  const appels: Appel[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, options: { body: string; headers: Record<string, string> }) => {
      appels.push({
        url,
        entetes: options.headers,
        corps: JSON.parse(options.body) as Record<string, unknown>,
      })
      if (statut !== 200) return new Response('quota', { status: statut })
      const flux = new ReadableStream<Uint8Array>({
        start(c) {
          for (const m of morceaux) c.enqueue(m)
          c.close()
        },
      })
      return new Response(flux, { status: 200 })
    }),
  )
  return appels
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('les voix françaises', () => {
  it('donne une voix à chaque nom que portent les personnages', () => {
    for (const nom of ['alloy', 'ash', 'ballad', 'coral', 'echo', 'fable', 'nova', 'onyx']) {
      expect(VOIX_FRANCAISES[nom]).toMatch(/^[A-Za-z0-9]{20}$/)
    }
    for (const nom of ['sage', 'shimmer', 'verse']) {
      expect(VOIX_FRANCAISES[nom]).toMatch(/^[A-Za-z0-9]{20}$/)
    }
    expect(new Set(Object.values(VOIX_FRANCAISES)).size).toBe(Object.keys(VOIX_FRANCAISES).length)
  })

  it("parle encore quand un nom n'est pas connu", () => {
    expect(voixFrancaise('inconnue')).toBe(VOIX_FRANCAISES.coral)
  })
})

describe('une réplique', () => {
  it('demande la voix, le modèle, le français et le format', async () => {
    const appels = interceptor()
    await parlerEnEntier(config, {
      voix: 'abc',
      texte: 'Bonjour.',
      modele: 'eleven_v4',
      format: 'mp3_44100_128',
      stabilite: 1,
    })
    expect(appels[0]?.url).toBe(
      'https://exemple.test/v1/text-to-speech/abc/stream?output_format=mp3_44100_128',
    )
    expect(appels[0]?.entetes['xi-api-key']).toBe('el-test')
    expect(appels[0]?.corps).toEqual({
      text: 'Bonjour.',
      model_id: 'eleven_v4',
      language_code: 'fr',
      voice_settings: { stability: 1, similarity_boost: 0.75 },
    })
  })

  it('dit le statut quand ElevenLabs refuse, sans renvoyer de silence', async () => {
    interceptor([], 401)
    await expect(
      parlerEnEntier(config, {
        voix: 'abc',
        texte: 'x',
        modele: 'eleven_v4',
        format: 'mp3_44100_64',
      }),
    ).rejects.toMatchObject({ statut: 401 })
  })
})

describe('la voix de Rétor sur le chemin écrit', () => {
  async function vider(flux: AsyncIterable<Uint8Array>): Promise<Uint8Array[]> {
    const out: Uint8Array[] = []
    for await (const m of flux) out.push(m)
    return out
  }

  it("parle d'une voix d'homme par défaut et de femme sur demande, en PCM rapide", async () => {
    const appels = interceptor()
    await vider(new VoixElevenLabs(config).dire('Bonjour.'))
    await vider(new VoixElevenLabs(config).dire('Bonjour.', undefined, 'femme'))
    expect(appels[0]?.url).toContain(`/text-to-speech/${VOIX_FRANCAISES.ash}/`)
    expect(appels[1]?.url).toContain(`/text-to-speech/${VOIX_FRANCAISES.sage}/`)
    expect(appels[0]?.url).toContain('output_format=pcm_24000')
    expect(appels[0]?.corps.model_id).toBe('eleven_v4_turbo')
  })

  it("ne coupe jamais un échantillon entre deux morceaux, et compte ce qu'il a dit", async () => {
    interceptor([new Uint8Array([1, 2, 3]), new Uint8Array([4, 5, 6, 7, 8]), new Uint8Array([9])])
    const consommations: unknown[] = []
    const sortie = await vider(
      new VoixElevenLabs(config).dire('Bonjour.', (c) => consommations.push(c)),
    )
    for (const m of sortie) expect(m.length % 2).toBe(0)
    expect(sortie.flatMap((m) => [...m])).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(consommations).toEqual([{ caracteres: 8, audio_s: 0, appels: 1 }])
  })
})
