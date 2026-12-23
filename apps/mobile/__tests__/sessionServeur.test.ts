import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js'

import { jugerPhrase } from '@/services/ville/donnees'
import { supabase } from '@/services/supabase'

// A session the server refuses (2026-12-23): the person signed out on another phone, which ended
// this phone's session too. The phone asks once for a new token; when the account refuses it,
// the phone signs out and the scene hears « session », never « no network ».

jest.mock('@/services/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(async () => ({ data: { session: { access_token: 'ancien' } } })),
      refreshSession: jest.fn(),
      signOut: jest.fn(async () => ({ error: null })),
    },
  },
  useSession: jest.fn(),
}))

const auth = supabase.auth as unknown as Record<'refreshSession' | 'signOut', jest.Mock>
const reponses: { status: number; corps: unknown }[] = []
const jetons: string[] = []

const PHRASE = { scenarioId: 's', etape: 0, contexte: [], phrase: 'aucune signature' }

beforeEach(() => {
  jest.clearAllMocks()
  reponses.length = 0
  jetons.length = 0
  globalThis.fetch = jest.fn(async (_url: unknown, init?: RequestInit) => {
    jetons.push(String((init?.headers as Record<string, string>).Authorization))
    const r = reponses.shift()!
    return { ok: r.status < 400, status: r.status, json: async () => r.corps } as Response
  }) as typeof fetch
})

describe('a session the server refuses', () => {
  it('is renewed once, and the request goes again with the new token', async () => {
    reponses.push({ status: 401, corps: { ok: false, erreur: 'interdit' } })
    reponses.push({ status: 200, corps: { ok: true, cites: ['signature'] } })
    auth.refreshSession.mockResolvedValue({
      data: { session: { access_token: 'neuf' } },
      error: null,
    })

    await expect(jugerPhrase(PHRASE)).resolves.toEqual(['signature'])
    expect(jetons).toEqual(['Bearer ancien', 'Bearer neuf'])
    expect(auth.signOut).not.toHaveBeenCalled()
  })

  it('signs this phone out when the account refuses to renew it', async () => {
    reponses.push({ status: 401, corps: { ok: false, erreur: 'interdit' } })
    auth.refreshSession.mockResolvedValue({
      data: { session: null },
      error: new AuthApiError(
        'Invalid Refresh Token: Refresh Token Not Found',
        400,
        'refresh_token_not_found',
      ),
    })

    await expect(jugerPhrase(PHRASE)).rejects.toMatchObject({ statut: 401 })
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
  })

  it('keeps the session when the renewal could not be asked, and waits for the network', async () => {
    reponses.push({ status: 401, corps: { ok: false, erreur: 'interdit' } })
    auth.refreshSession.mockResolvedValue({
      data: { session: null },
      error: new AuthRetryableFetchError('Failed to fetch', 0),
    })

    await expect(jugerPhrase(PHRASE)).rejects.toMatchObject({ statut: 503 })
    expect(auth.signOut).not.toHaveBeenCalled()
  })

  it('keeps the session when the server refuses a token just renewed', async () => {
    reponses.push({ status: 401, corps: { ok: false, erreur: 'interdit' } })
    reponses.push({ status: 401, corps: { ok: false, erreur: 'interdit' } })
    auth.refreshSession.mockResolvedValue({
      data: { session: { access_token: 'neuf' } },
      error: null,
    })

    await expect(jugerPhrase(PHRASE)).rejects.toMatchObject({ statut: 503 })
    expect(auth.signOut).not.toHaveBeenCalled()
  })

  it('keeps any other refusal as it is', async () => {
    reponses.push({ status: 403, corps: { ok: false, erreur: 'voix_haute' } })

    await expect(jugerPhrase(PHRASE)).rejects.toMatchObject({ statut: 403, message: 'voix_haute' })
    expect(auth.refreshSession).not.toHaveBeenCalled()
  })
})
