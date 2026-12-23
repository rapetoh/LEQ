import type { FormuleDetail } from '@leq/domaine'
import { useQuery } from '@tanstack/react-query'
import { Platform } from 'react-native'
import Purchases, {
  INTRO_ELIGIBILITY_STATUS,
  PURCHASES_ERROR_CODE,
  type PurchasesPackage,
} from 'react-native-purchases'

import { formuleVendue, useFormules } from './formules'
import { supabase } from './supabase'

// Complet bought in the app (ADR-013). The store sells, RevenueCat keeps the receipt, and the
// server writes the formule from RevenueCat's answer, so every right the product checks keeps
// reading `formule_de()` and nothing here decides what a person may do.
//
// RevenueCat starts with the session. A guest browses anonymously, so the offer and its prices
// show before any account; buying asks for one first, and the purchase is then made under the
// person's Supabase id (ADR-013, which narrows ADR-004). A development build
// talks to RevenueCat's test store, so a purchase on the simulator costs nothing and never
// reaches Apple; a TestFlight or App Store build talks to the App Store.

const CLE = __DEV__
  ? (process.env.EXPO_PUBLIC_REVENUECAT_TEST_KEY ?? '')
  : (process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '')
const SERVEUR = process.env.EXPO_PUBLIC_SERVEUR_URL ?? 'https://leq-serveur.fly.dev'
/** The RevenueCat entitlement that grants Complet; `formules.produit_store` holds the same key. */
export const DROIT_COMPLET = 'complet'

export const CLE_OFFRE = ['achats', 'offre'] as const
export const CLE_ABONNEMENT_STORE = ['achats', 'abonnement'] as const

let configure = false
let identite: string | null = null

export function achatsDisponibles(): boolean {
  return CLE !== '' && Platform.OS === 'ios'
}

/**
 * Follows the session: the account's id when there is one, anonymous for a guest, and back to
 * anonymous on sign-out so the next account starts from nothing on this phone.
 */
export async function suivreSession(uid: string | null): Promise<void> {
  if (!achatsDisponibles()) return
  if (!configure) {
    Purchases.configure({ apiKey: CLE, ...(uid ? { appUserID: uid } : {}) })
    configure = true
    identite = uid
    return
  }
  if (uid === identite) return
  identite = uid
  if (uid) await Purchases.logIn(uid)
  // Signing out of an anonymous store customer is an error to RevenueCat, so only a real one is.
  else if (!(await Purchases.isAnonymous())) await Purchases.logOut()
}

/**
 * The tier on sale, when the person's tier is below it and this phone can buy it; null otherwise.
 * A door that stops at a limit offers it in place of the button it can no longer give.
 */
export function useFormuleAOffrir(actuelle: string | null | undefined): FormuleDetail | null {
  const formules = useFormules()
  const vendue = formuleVendue(formules.data)
  if (!achatsDisponibles() || !vendue || !actuelle) return null
  const la = formules.data?.find((f) => f.cle === actuelle)
  return la && la.ordre < vendue.ordre ? vendue : null
}

export type Formule = {
  paquet: PurchasesPackage
  /** The store's price, formatted by the store in the person's currency. */
  prix: string
  /** For the yearly plan, its price spread over twelve months. */
  parMois: string | null
  /** Days of free trial this person can still have on it, 0 when none. */
  joursEssai: number
}

export type Offre = { annuel: Formule | null; mensuel: Formule | null }

function joursDe(unite: string, nombre: number): number {
  if (unite === 'DAY') return nombre
  if (unite === 'WEEK') return nombre * 7
  if (unite === 'MONTH') return nombre * 30
  return 0
}

async function chargerOffre(): Promise<Offre> {
  const offres = await Purchases.getOfferings()
  const courante = offres.current
  const paquets = [courante?.annual ?? null, courante?.monthly ?? null]
  const ids = paquets
    .filter((p): p is PurchasesPackage => p !== null)
    .map((p) => p.product.identifier)
  // A trial is offered only to someone who has never had one on this subscription group.
  const eligibilite = ids.length
    ? await Purchases.checkTrialOrIntroductoryPriceEligibility(ids).catch(() => ({}))
    : {}
  const lire = (p: PurchasesPackage | null): Formule | null => {
    if (!p) return null
    const intro = p.product.introPrice
    const eligible =
      (eligibilite as Record<string, { status: INTRO_ELIGIBILITY_STATUS }>)[p.product.identifier]
        ?.status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE
    return {
      paquet: p,
      prix: p.product.priceString,
      parMois: p.packageType === 'ANNUAL' ? (p.product.pricePerMonthString ?? null) : null,
      joursEssai:
        intro && intro.price === 0 && eligible
          ? joursDe(intro.periodUnit, intro.periodNumberOfUnits)
          : 0,
    }
  }
  return { annuel: lire(paquets[0] ?? null), mensuel: lire(paquets[1] ?? null) }
}

export function useOffre(actif: boolean) {
  return useQuery({
    queryKey: CLE_OFFRE,
    queryFn: chargerOffre,
    enabled: actif && achatsDisponibles() && configure,
    staleTime: 10 * 60_000,
    retry: 1,
  })
}

export type AbonnementStore = {
  /** Null when the subscription has no end (a lifetime grant). */
  jusqua: Date | null
  renouvele: boolean
}

/** The store subscription behind Complet, if this account has one; null otherwise. */
export function useAbonnementStore(actif: boolean) {
  return useQuery({
    queryKey: CLE_ABONNEMENT_STORE,
    queryFn: async (): Promise<AbonnementStore | null> => {
      const info = await Purchases.getCustomerInfo()
      const droit = info.entitlements.active[DROIT_COMPLET]
      if (!droit) return null
      return {
        jusqua: droit.expirationDate ? new Date(droit.expirationDate) : null,
        renouvele: droit.willRenew,
      }
    },
    enabled: actif && achatsDisponibles() && identite !== null,
    staleTime: 60_000,
  })
}

/**
 * Asks the server to read the subscription again and write the formule, so it is there before
 * the person leaves the screen. RevenueCat's webhook does the same a little later, so a failure
 * here costs a few seconds and nothing else.
 */
export async function synchroniserAbonnement(): Promise<void> {
  const { data } = await supabase.auth.getSession()
  const jeton = data.session?.access_token
  if (!jeton) return
  for (const attente of [0, 2_500]) {
    if (attente) await new Promise((r) => setTimeout(r, attente))
    const r = await fetch(`${SERVEUR}/abonnement/synchroniser`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${jeton}` },
    }).catch(() => null)
    if (r?.ok) return
  }
}

export type IssueAchat = 'achete' | 'annule' | 'en_attente'

/**
 * A purchase is made under the account's id and nothing else: if the store customer is not the
 * signed-in person (a log-in that failed on a bad network), it is put right before paying.
 */
async function assurerIdentite(): Promise<void> {
  const { data } = await supabase.auth.getSession()
  const uid = data.session && !data.session.user.is_anonymous ? data.session.user.id : null
  if (!uid) throw new Error('achat sans compte')
  if ((await Purchases.getAppUserID()) !== uid) await Purchases.logIn(uid)
  identite = uid
}

export async function acheter(formule: Formule): Promise<IssueAchat> {
  await assurerIdentite()
  try {
    await Purchases.purchasePackage(formule.paquet)
  } catch (erreur) {
    const e = erreur as { userCancelled?: boolean; code?: string }
    if (e.userCancelled) return 'annule'
    if (e.code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return 'en_attente'
    throw erreur
  }
  await synchroniserAbonnement()
  return 'achete'
}

/** True when the Apple account had a subscription to bring back. */
export async function restaurer(): Promise<boolean> {
  await assurerIdentite()
  const info = await Purchases.restorePurchases()
  await synchroniserAbonnement()
  return info.entitlements.active[DROIT_COMPLET] !== undefined
}

export async function gererAbonnement(): Promise<void> {
  await Purchases.showManageSubscriptions()
}
