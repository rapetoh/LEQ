// RevenueCat, read only: what a person's store purchases entitle them to today. The server never
// trusts the phone or the webhook's body for that; it asks RevenueCat, whose answer is Apple's.
import { z } from 'zod'

export interface ConfigRevenueCat {
  /** Secret v2 key, read only: customers and the project's entitlements. */
  cle: string
  /** `projf71aa27b`: the project the key belongs to. */
  projet: string
  /** What RevenueCat sends in the Authorization header of every webhook. */
  secretWebhook: string
}

/** One entitlement a person holds today, by its lookup key; `expire` null means no end. */
export interface DroitActif {
  cle: string
  expire: Date | null
}

export interface LecteurDroits {
  droitsDe(uid: string): Promise<DroitActif[]>
}

const BASE = 'https://api.revenuecat.com/v2'
const DUREE_CACHE_MS = 10 * 60_000

const SchemaEntitlements = z.object({
  items: z.array(z.object({ id: z.string(), lookup_key: z.string() })),
})

const SchemaActifs = z.object({
  items: z.array(
    z.object({
      entitlement_id: z.string(),
      expires_at: z.number().nullable().optional(),
    }),
  ),
})

const SchemaClient = z.object({ active_entitlements: SchemaActifs })

export function lecteurRevenueCat(
  config: Pick<ConfigRevenueCat, 'cle' | 'projet'>,
  appeler: typeof fetch = fetch,
): LecteurDroits {
  let cache: { jusqua: number; cles: Map<string, string> } | null = null
  const lire = (chemin: string) =>
    appeler(`${BASE}/projects/${config.projet}${chemin}`, {
      headers: { Authorization: `Bearer ${config.cle}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    })

  // Entitlements are named by id in a customer's record; the formules know them by lookup key.
  async function clesDesDroits(): Promise<Map<string, string>> {
    if (cache && cache.jusqua > Date.now()) return cache.cles
    const r = await lire('/entitlements?limit=100')
    if (!r.ok) throw new Error(`revenuecat: entitlements ${r.status}`)
    const lus = SchemaEntitlements.parse(await r.json())
    cache = {
      jusqua: Date.now() + DUREE_CACHE_MS,
      cles: new Map(lus.items.map((e) => [e.id, e.lookup_key])),
    }
    return cache.cles
  }

  return {
    async droitsDe(uid) {
      const r = await lire(`/customers/${encodeURIComponent(uid)}`)
      // Someone who never bought anything is not a RevenueCat customer yet.
      if (r.status === 404) return []
      if (!r.ok) throw new Error(`revenuecat: client ${r.status}`)
      const client = SchemaClient.parse(await r.json())
      const cles = await clesDesDroits()
      return client.active_entitlements.items.map((d) => ({
        cle: cles.get(d.entitlement_id) ?? d.entitlement_id,
        expire: d.expires_at == null ? null : new Date(d.expires_at),
      }))
    },
  }
}
