import { Hono } from 'hono'
import { describe, expect, it, vi } from 'vitest'
import type { Executeur } from '../db.js'
import { lecteurRevenueCat, type DroitActif, type LecteurDroits } from './revenuecat.js'
import { routesAbonnements } from './routes.js'
import { synchroniserAbonne } from './synchroniser.js'
import { lireEvenement, traiterEvenement, typePaiement } from './webhook.js'

const UID = '11111111-1111-4111-8111-111111111111'
const AUTRE = '22222222-2222-4222-8222-222222222222'

/** A database that answers the few queries of this module and records the writes. */
function base(personnes: string[] = [UID]) {
  const ecrits: { sql: string; valeurs: unknown[] }[] = []
  const ex: Executeur = {
    query: vi.fn(async (brut: string, valeurs: unknown[] = []) => {
      const sql = brut.replace(/\s+/g, ' ')
      if (sql.includes('from public.profils'))
        return { rows: personnes.includes(String(valeurs[0])) ? [{ '?column?': 1 }] : [] }
      if (sql.includes('from public.formules where produit_store is not null'))
        return { rows: [{ cle: 'complet', produit_store: 'complet' }] }
      if (sql.includes('from public.formules where produit_store = any'))
        return { rows: (valeurs[0] as string[]).includes('complet') ? [{ cle: 'complet' }] : [] }
      ecrits.push({ sql, valeurs })
      return { rows: [] }
    }) as unknown as Executeur['query'],
  }
  return { ex, ecrits }
}

const lecteur = (droits: DroitActif[]): LecteurDroits => ({ droitsDe: vi.fn(async () => droits) })

describe('synchroniserAbonne', () => {
  it('writes the store row with the end of the period', async () => {
    const { ex, ecrits } = base()
    const fin = new Date('2027-01-30T10:00:00Z')
    const etat = await synchroniserAbonne(ex, lecteur([{ cle: 'complet', expire: fin }]), UID)
    expect(etat).toEqual({ formule: 'complet', jusqua: fin })
    expect(ecrits[0]?.sql).toContain("'revenuecat'")
    expect(ecrits[0]?.valeurs).toEqual([UID, 'complet', fin])
  })

  it('ends the row when nothing is active, and leaves Rebecca’s offers alone', async () => {
    const { ex, ecrits } = base()
    const etat = await synchroniserAbonne(ex, lecteur([]), UID)
    expect(etat).toEqual({ formule: null, jusqua: null })
    expect(ecrits[0]?.sql).toContain("source = 'revenuecat'")
    expect(ecrits[0]?.sql).toContain('actif_jusqu_a = now()')
    expect(ecrits.some((e) => e.sql.includes("'manuel'"))).toBe(false)
  })

  it('ignores an entitlement no formule is sold with', async () => {
    const { ex } = base()
    const etat = await synchroniserAbonne(ex, lecteur([{ cle: 'autre', expire: null }]), UID)
    expect(etat.formule).toBeNull()
  })
})

const evenement = (e: Record<string, unknown>) =>
  lireEvenement({
    event: {
      id: 'ev-1',
      type: 'INITIAL_PURCHASE',
      app_user_id: UID,
      environment: 'PRODUCTION',
      store: 'APP_STORE',
      product_id: 'leq_complet_annuel',
      entitlement_ids: ['complet'],
      period_type: 'NORMAL',
      price_in_purchased_currency: 59.99,
      currency: 'EUR',
      takehome_percentage: 0.85,
      purchased_at_ms: 1798000000000,
      ...e,
    },
  })!

describe('traiterEvenement', () => {
  it('re-reads the subscription and records a production purchase once', async () => {
    const { ex, ecrits } = base()
    const bilan = await traiterEvenement(
      ex,
      lecteur([{ cle: 'complet', expire: null }]),
      evenement({}),
    )
    expect(bilan).toEqual({ personnes: 1, paiement: 'achat' })
    const ligne = ecrits.find((e) => e.sql.includes('insert into public.paiements'))
    expect(ligne?.sql).toContain('on conflict (evenement_id) do nothing')
    expect(ligne?.valeurs.slice(0, 8)).toEqual([
      UID,
      'complet',
      'leq_complet_annuel',
      'apple',
      'achat',
      59.99,
      'EUR',
      50.99,
    ])
  })

  it('grants a sandbox purchase without writing money', async () => {
    const { ex, ecrits } = base()
    const bilan = await traiterEvenement(
      ex,
      lecteur([{ cle: 'complet', expire: null }]),
      evenement({ environment: 'SANDBOX' }),
    )
    expect(bilan).toEqual({ personnes: 1, paiement: null })
    expect(ecrits.some((e) => e.sql.includes('paiements'))).toBe(false)
    expect(ecrits.some((e) => e.sql.includes('insert into public.abonnements'))).toBe(true)
  })

  it('writes a refund as a negative amount', async () => {
    const { ex, ecrits } = base()
    await traiterEvenement(
      ex,
      lecteur([]),
      evenement({ id: 'ev-2', type: 'CANCELLATION', cancel_reason: 'CUSTOMER_SUPPORT' }),
    )
    const ligne = ecrits.find((e) => e.sql.includes('insert into public.paiements'))
    expect(ligne?.valeurs[4]).toBe('remboursement')
    expect(ligne?.valeurs[5]).toBe(-59.99)
  })

  it('follows a transfer to both people and skips ids that are not accounts', async () => {
    const { ex } = base([UID, AUTRE])
    const l = lecteur([])
    const bilan = await traiterEvenement(
      ex,
      l,
      evenement({
        type: 'TRANSFER',
        app_user_id: null,
        transferred_from: [UID, '$RCAnonymousID:abc'],
        transferred_to: [AUTRE],
      }),
    )
    expect(bilan.personnes).toBe(2)
    expect(
      vi
        .mocked(l.droitsDe)
        .mock.calls.map((c) => c[0])
        .sort(),
    ).toEqual([UID, AUTRE].sort())
  })

  it('names the ledger kind of each event', () => {
    expect(typePaiement(evenement({ period_type: 'TRIAL' }))).toBe('essai')
    expect(typePaiement(evenement({ type: 'RENEWAL' }))).toBe('renouvellement')
    expect(typePaiement(evenement({ type: 'CANCELLATION', cancel_reason: 'UNSUBSCRIBE' }))).toBe(
      null,
    )
    expect(typePaiement(evenement({ type: 'EXPIRATION' }))).toBe(null)
  })
})

describe('the routes', () => {
  function app(personnes: string[] = [UID]) {
    const { ex } = base(personnes)
    const l = lecteur([{ cle: 'complet', expire: new Date('2027-02-01T00:00:00Z') }])
    const a = new Hono()
    routesAbonnements(a, {
      db: ex,
      lecteur: l,
      secretWebhook: 'un-secret-de-test-assez-long',
      utilisateurDuJeton: async (j) => (j === 'jeton-valide' ? UID : null),
      log: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } as never,
    })
    return { a, l }
  }

  it('refuses a webhook without the secret', async () => {
    const { a } = app()
    const r = await a.request('/revenuecat/webhook', {
      method: 'POST',
      headers: { authorization: 'Bearer faux', 'content-type': 'application/json' },
      body: JSON.stringify({ event: { id: 'x', type: 'TEST' } }),
    })
    expect(r.status).toBe(401)
  })

  it('accepts RevenueCat’s test event', async () => {
    const { a } = app()
    const r = await a.request('/revenuecat/webhook', {
      method: 'POST',
      headers: {
        authorization: 'Bearer un-secret-de-test-assez-long',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ event: { id: 'x', type: 'TEST', app_user_id: 'inconnu' } }),
    })
    expect(r.status).toBe(200)
  })

  it('synchronises the signed-in person and answers the formule', async () => {
    const { a } = app()
    const r = await a.request('/abonnement/synchroniser', {
      method: 'POST',
      headers: { authorization: 'Bearer jeton-valide' },
    })
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({
      ok: true,
      formule: 'complet',
      jusqua: '2027-02-01T00:00:00.000Z',
    })
    const encore = await a.request('/abonnement/synchroniser', {
      method: 'POST',
      headers: { authorization: 'Bearer jeton-valide' },
    })
    expect(encore.status).toBe(429)
  })

  it('refuses a stranger', async () => {
    const { a } = app()
    const r = await a.request('/abonnement/synchroniser', { method: 'POST' })
    expect(r.status).toBe(401)
  })
})

describe('lecteurRevenueCat', () => {
  it('names a customer’s entitlements by their lookup key', async () => {
    const appeler = vi.fn(async (url: string | URL | Request) => {
      const u = String(url)
      if (u.endsWith('/entitlements?limit=100'))
        return Response.json({ items: [{ id: 'entl1', lookup_key: 'complet' }] })
      return Response.json({
        active_entitlements: { items: [{ entitlement_id: 'entl1', expires_at: 1801000000000 }] },
      })
    }) as unknown as typeof fetch
    const l = lecteurRevenueCat({ cle: 'sk', projet: 'projX' }, appeler)
    expect(await l.droitsDe(UID)).toEqual([{ cle: 'complet', expire: new Date(1801000000000) }])
  })

  it('reads someone who never bought as holding nothing', async () => {
    const appeler = vi.fn(
      async () => new Response('{}', { status: 404 }),
    ) as unknown as typeof fetch
    expect(await lecteurRevenueCat({ cle: 'sk', projet: 'p' }, appeler).droitsDe(UID)).toEqual([])
  })
})
