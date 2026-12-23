// Two doors onto the same synchronisation: RevenueCat's webhook (renewals, cancellations,
// refunds, at any hour) and the phone right after a purchase or a restore, so the formule is
// there before the person leaves the screen instead of whenever the webhook lands.
import { timingSafeEqual } from 'node:crypto'
import type { Hono } from 'hono'
import type { Executeur } from '../db.js'
import type { Logger } from '../log.js'
import type { LecteurDroits } from './revenuecat.js'
import { estUnePersonne, synchroniserAbonne } from './synchroniser.js'
import { lireEvenement, traiterEvenement } from './webhook.js'

export interface DependancesAbonnements {
  db: Executeur
  lecteur: LecteurDroits
  secretWebhook: string
  utilisateurDuJeton(jeton: string): Promise<string | null>
  log: Logger
}

function memeSecret(recu: string, attendu: string): boolean {
  const a = Buffer.from(recu)
  const b = Buffer.from(attendu)
  return a.length === b.length && timingSafeEqual(a, b)
}

/** One synchronisation per person every few seconds is plenty; a loop on the phone gets 429. */
class Cadence {
  private readonly dernier = new Map<string, number>()
  constructor(private readonly ecartMs: number) {}
  passe(uid: string): boolean {
    const maintenant = Date.now()
    const avant = this.dernier.get(uid) ?? 0
    if (maintenant - avant < this.ecartMs) return false
    this.dernier.set(uid, maintenant)
    if (this.dernier.size > 10_000) this.dernier.clear()
    return true
  }
}

export function routesAbonnements(app: Hono, d: DependancesAbonnements): void {
  const cadence = new Cadence(3_000)

  app.post('/revenuecat/webhook', async (c) => {
    const recu = c.req.header('authorization') ?? ''
    if (!memeSecret(recu, `Bearer ${d.secretWebhook}`))
      return c.json({ ok: false, erreur: 'interdit' }, 401)
    const evenement = lireEvenement(await c.req.json().catch(() => null))
    if (!evenement) return c.json({ ok: false, erreur: 'requete' }, 400)
    try {
      const bilan = await traiterEvenement(d.db, d.lecteur, evenement)
      d.log.info(
        { evenement: evenement.type, id: evenement.id, env: evenement.environment, ...bilan },
        'revenuecat',
      )
      return c.json({ ok: true })
    } catch (erreur) {
      // A 5xx makes RevenueCat retry later, which is what a database hiccup wants.
      d.log.error(
        { err: erreur, evenement: evenement.type, id: evenement.id },
        'revenuecat en echec',
      )
      return c.json({ ok: false, erreur: 'echec' }, 500)
    }
  })

  app.post('/abonnement/synchroniser', async (c) => {
    const jeton = (c.req.header('authorization') ?? '').replace(/^Bearer\s+/i, '')
    const uid = jeton === '' ? null : await d.utilisateurDuJeton(jeton)
    if (!uid) return c.json({ ok: false, erreur: 'interdit' }, 401)
    if (!cadence.passe(uid)) return c.json({ ok: false, erreur: 'trop_vite' }, 429)
    if (!(await estUnePersonne(d.db, uid))) return c.json({ ok: false, erreur: 'interdit' }, 403)
    try {
      const etat = await synchroniserAbonne(d.db, d.lecteur, uid)
      return c.json({
        ok: true,
        formule: etat.formule,
        jusqua: etat.jusqua ? etat.jusqua.toISOString() : null,
      })
    } catch (erreur) {
      d.log.error({ err: erreur }, 'synchronisation abonnement en echec')
      return c.json({ ok: false, erreur: 'echec' }, 502)
    }
  })
}
