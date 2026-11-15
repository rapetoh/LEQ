import type { SupabaseClient } from '@supabase/supabase-js'
import { Hono } from 'hono'
import { describe, expect, it, vi } from 'vitest'

import type { Executeur } from '../db.js'
import { routesVille, VoixHaute } from './routes.js'

// The spoken scenes a tier gives a day. The count itself is the database's
// (`scenes_parlees_du_jour`, checked in supabase/tests/ville-pglite.sql); what is tested here is
// that a person past it is refused before any model is asked, and that the answer is kept.

function base(reste: boolean | null) {
  const requetes: string[] = []
  const db: Executeur = {
    query: vi.fn(async (texte: string) => {
      requetes.push(texte)
      if (texte.includes('scenes_parlees_du_jour'))
        return { rows: reste === null ? [] : [{ reste }] }
      return { rows: [] }
    }) as unknown as Executeur['query'],
  }
  return { db, requetes }
}

function application(reste: boolean) {
  const { db, requetes } = base(reste)
  const app = new Hono()
  routesVille(app, {
    utilisateurDuJeton: async (jeton) => (jeton === 'bon' ? 'uid-1' : null),
    db,
    openai: { cle: 'test' },
    supabase: {} as SupabaseClient,
  })
  return { app, requetes }
}

function poster(app: Hono, chemin: string, corps: unknown) {
  return app.request(chemin, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer bon' },
    body: JSON.stringify(corps),
  })
}

const SCENARIO_ID = '7d0a7a9e-1d2b-4c3d-8e9f-0a1b2c3d4e5f'

describe('spoken scenes a day', () => {
  it('refuses a phrase past the day, before the scenario is read', async () => {
    const { app, requetes } = application(false)
    const r = await poster(app, '/ville/phrase', {
      scenario_id: SCENARIO_ID,
      etape: 0,
      phrase: 'Je défends Mme Fontaine.',
    })
    expect(r.status).toBe(403)
    expect(await r.json()).toEqual({ ok: false, erreur: 'voix_haute' })
    expect(requetes.some((q) => q.includes('from public.scenarios'))).toBe(false)
  })

  it('refuses a reply past the day', async () => {
    const { app } = application(false)
    const r = await poster(app, '/ville/replique', {
      scenario_id: SCENARIO_ID,
      etape: 0,
      historique: [],
      phrase: 'Bonjour.',
    })
    expect(r.status).toBe(403)
  })

  it('lets a phrase through while the day has scenes left', async () => {
    const { app, requetes } = application(true)
    const r = await poster(app, '/ville/phrase', {
      scenario_id: SCENARIO_ID,
      etape: 0,
      phrase: 'Je défends Mme Fontaine.',
    })
    // The fake database has no scenario: the request went past the limit to the scenario.
    expect(r.status).toBe(404)
    expect(requetes.some((q) => q.includes('from public.scenarios'))).toBe(true)
  })

  it('asks the database once a minute per person, and lets through a tier it cannot read', async () => {
    const { db, requetes } = base(null)
    const voix = new VoixHaute(db)
    expect(await voix.reste('uid-1')).toBe(true)
    expect(await voix.reste('uid-1')).toBe(true)
    expect(await voix.reste('uid-2')).toBe(true)
    expect(requetes).toHaveLength(2)
  })
})
