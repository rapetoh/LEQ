// RevenueCat's webhook: a purchase, a renewal, a cancellation, an expiry, a refund. Each event
// only says "look again": the subscription is re-read from RevenueCat for every person it names,
// so an event that arrives late, twice or out of order changes nothing. Money events of the
// production store also land in the `paiements` ledger, once per event id.
import { z } from 'zod'
import type { Executeur } from '../db.js'
import type { LecteurDroits } from './revenuecat.js'
import { estUnePersonne, synchroniserAbonne } from './synchroniser.js'

const SchemaEvenement = z.object({
  event: z
    .object({
      id: z.string().min(1),
      type: z.string(),
      app_user_id: z.string().nullish(),
      original_app_user_id: z.string().nullish(),
      aliases: z.array(z.string()).nullish(),
      transferred_from: z.array(z.string()).nullish(),
      transferred_to: z.array(z.string()).nullish(),
      environment: z.string().nullish(),
      store: z.string().nullish(),
      product_id: z.string().nullish(),
      entitlement_ids: z.array(z.string()).nullish(),
      period_type: z.string().nullish(),
      price: z.number().nullish(),
      price_in_purchased_currency: z.number().nullish(),
      currency: z.string().nullish(),
      takehome_percentage: z.number().nullish(),
      purchased_at_ms: z.number().nullish(),
      event_timestamp_ms: z.number().nullish(),
      cancel_reason: z.string().nullish(),
    })
    .loose(),
})
export type EvenementRevenueCat = z.output<typeof SchemaEvenement>['event']

export function lireEvenement(corps: unknown): EvenementRevenueCat | null {
  const lu = SchemaEvenement.safeParse(corps)
  return lu.success ? lu.data.event : null
}

type TypePaiement = 'achat' | 'renouvellement' | 'remboursement' | 'essai'

/** The ledger's kind for an event, or null when no money moved. */
export function typePaiement(e: EvenementRevenueCat): TypePaiement | null {
  switch (e.type) {
    case 'INITIAL_PURCHASE':
      return e.period_type === 'TRIAL' ? 'essai' : 'achat'
    case 'NON_RENEWING_PURCHASE':
      return 'achat'
    case 'RENEWAL':
      return 'renouvellement'
    case 'CANCELLATION':
      // A refund arrives as a cancellation that Apple's support made.
      return e.cancel_reason === 'CUSTOMER_SUPPORT' ? 'remboursement' : null
    default:
      return null
  }
}

function magasin(store: string | null | undefined): 'apple' | 'google' | 'autre' {
  if (store === 'APP_STORE' || store === 'MAC_APP_STORE') return 'apple'
  if (store === 'PLAY_STORE') return 'google'
  return 'autre'
}

export interface BilanEvenement {
  personnes: number
  paiement: TypePaiement | null
}

export async function traiterEvenement(
  ex: Executeur,
  lecteur: LecteurDroits,
  e: EvenementRevenueCat,
): Promise<BilanEvenement> {
  const ids = new Set(
    [
      e.app_user_id,
      e.original_app_user_id,
      ...(e.aliases ?? []),
      ...(e.transferred_from ?? []),
      ...(e.transferred_to ?? []),
    ].filter((x): x is string => typeof x === 'string'),
  )
  let personnes = 0
  let titulaire: string | null = null
  for (const id of ids) {
    if (!(await estUnePersonne(ex, id))) continue
    await synchroniserAbonne(ex, lecteur, id)
    personnes += 1
    if (id === e.app_user_id || titulaire === null) titulaire = id
  }

  const type = typePaiement(e)
  // Sandbox purchases (TestFlight, App Review) grant the formule like real ones, and are not money.
  if (type === null || e.environment !== 'PRODUCTION') return { personnes, paiement: null }
  const montant = Math.abs(e.price_in_purchased_currency ?? 0)
  const net =
    e.takehome_percentage != null && e.price_in_purchased_currency != null
      ? Math.abs(e.price_in_purchased_currency) * e.takehome_percentage
      : null
  const signe = type === 'remboursement' ? -1 : 1
  const formule = await ex.query<{ cle: string }>(
    'select cle from public.formules where produit_store = any($1::text[]) order by ordre desc limit 1',
    [e.entitlement_ids ?? []],
  )
  await ex.query(
    `insert into public.paiements
       (utilisateur_id, formule, produit_store, magasin, type, montant, devise, montant_net,
        paye_le, source, evenement_id)
     values ($1, $2, $3, $4, $5, $6, $7, $8, to_timestamp($9 / 1000.0), 'revenuecat', $10)
     on conflict (evenement_id) do nothing`,
    [
      titulaire,
      formule.rows[0]?.cle ?? null,
      e.product_id ?? null,
      magasin(e.store),
      type,
      type === 'essai' ? 0 : signe * montant,
      e.currency ?? 'EUR',
      net === null ? null : (signe * Math.round(net * 100)) / 100,
      e.purchased_at_ms ?? e.event_timestamp_ms ?? Date.now(),
      e.id,
    ],
  )
  return { personnes, paiement: type }
}
