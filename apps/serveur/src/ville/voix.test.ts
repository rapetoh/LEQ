import { afterEach, describe, expect, it, vi } from 'vitest'

import { VOIX_FRANCAISES } from '../elevenlabs/voix.js'
import { cheminVoix, synthetiser } from './voix.js'

const openai = { cle: 'sk', base: 'https://openai.test' }
const elevenlabs = { cle: 'el', base: 'https://eleven.test' }

function interceptor() {
  const appels: { url: string; corps: Record<string, unknown> }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, options: { body: string }) => {
      const corps = JSON.parse(options.body) as Record<string, unknown>
      appels.push({ url, corps })
      if (url.includes('/chat/completions')) {
        return new Response(
          JSON.stringify({ choices: [{ message: { content: '{"avant":"[tired]","apres":""}' } }] }),
          { status: 200 },
        )
      }
      return new Response(new Uint8Array([1, 2]), { status: 200 })
    }),
  )
  return appels
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('le nom d’une réplique gardée', () => {
  it('change avec le fournisseur, pour ne jamais rejouer une ancienne voix', () => {
    expect(cheminVoix('coral', 'Bonjour.', undefined, undefined, true)).not.toBe(
      cheminVoix('coral', 'Bonjour.'),
    )
    expect(cheminVoix('coral', 'Bonjour.', 'Voix lasse', 'plat', true)).not.toBe(
      cheminVoix('coral', 'Bonjour.', 'Voix lasse', 'plat'),
    )
  })

  it('suit la voix française : deux noms inconnus partagent le même fichier', () => {
    expect(cheminVoix('inconnue', 'Bonjour.', undefined, undefined, true)).toBe(
      cheminVoix('coral', 'Bonjour.', undefined, undefined, true),
    )
    expect(cheminVoix('onyx', 'Bonjour.', undefined, undefined, true)).not.toBe(
      cheminVoix('coral', 'Bonjour.', undefined, undefined, true),
    )
  })
})

describe('une réplique dite', () => {
  it('passe par ElevenLabs quand sa clé est là, le modèle complet pour ce qui est gardé', async () => {
    const appels = interceptor()
    await synthetiser({ openai, elevenlabs }, 'onyx', 'Bonjour.')
    expect(appels).toHaveLength(1)
    expect(appels[0]?.url).toContain(`eleven.test/v1/text-to-speech/${VOIX_FRANCAISES.onyx}/`)
    expect(appels[0]?.corps).toMatchObject({ text: 'Bonjour.', model_id: 'eleven_v4' })
  })

  it('prend le modèle rapide pour ce qui est dit tout de suite', async () => {
    const appels = interceptor()
    await synthetiser({ openai, elevenlabs }, 'onyx', 'Bonjour.', undefined, {}, true)
    expect(appels[0]?.url).toContain('output_format=mp3_44100_64')
    expect(appels[0]?.corps.model_id).toBe('eleven_v4_turbo')
  })

  it('dirige un ton par ses balises et son registre', async () => {
    const appels = interceptor()
    await synthetiser({ openai, elevenlabs }, 'sage', 'Encore toi.', 'Voix lasse', {
      registre: 'plat',
    })
    const voix = appels.find((a) => a.url.includes('text-to-speech'))
    expect(String(voix?.corps.text)).toMatch(/^\[completely flat.*\] \[tired\] Encore toi\.$/)
    expect(voix?.corps.voice_settings).toMatchObject({ stability: 1 })
  })

  it('reste sur OpenAI sans clé ElevenLabs', async () => {
    const appels = interceptor()
    await synthetiser({ openai }, 'onyx', 'Bonjour.')
    expect(appels[0]?.url).toBe('https://openai.test/v1/audio/speech')
  })
})
