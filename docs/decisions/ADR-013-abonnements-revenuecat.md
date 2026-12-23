# ADR-013: Complet is sold through RevenueCat, the server writes the formule

Status: Accepted
Date: 2026-12-23

## Context

Complet is the one tier sold in the app (meeting of 12 September 2026: tiers are rows of `formules`, so a third one is a setting). Every right the product checks already reads `formule_de()`, which reads `abonnements`. What was missing is the purchase: an App Store subscription, the receipt kept somewhere trustworthy, and a row in `abonnements` that ends when the subscription ends.

The plan (EXTERNAL-SERVICES) had RevenueCat write `abonnements` through a Supabase Edge Function, and ADR-004 said RevenueCat starts only after an account exists. Building it showed both were the weak part:

- An Edge Function would be a second server runtime for one route, deployed and logged apart from the Node service that already serves every other webhook-like path.
- Starting RevenueCat only after an account means a guest cannot see what Complet costs. Apple reviews the offer screen as a guest, and a person deciding whether to create an account has a right to read the price first.

## Decision

- **The store sells, RevenueCat keeps the receipt, the server writes the formule.** Two routes on the temps-reel process (`apps/serveur/src/abonnements`):
  - `POST /revenuecat/webhook`, authenticated by a shared secret in the `Authorization` header (`REVENUECAT_WEBHOOK_SECRET`, set in both RevenueCat and Fly). An event is only a signal: the server re-reads the person's active entitlements from RevenueCat's REST API (`REVENUECAT_SECRET_KEY`, read-only) and writes from that answer, so an event that arrives late, twice or out of order changes nothing.
  - `POST /abonnement/synchroniser`, called by the app with the person's Supabase token right after a purchase or a restore, so the formule is there before the person leaves the screen. Rate limited to one call every three seconds per person.
- **What gets written.** The `abonnements` row with `source = 'revenuecat'` gets the tier whose `produit_store` equals the entitlement's lookup key (`complet`), with `actif_jusqu_a` = the end of the paid period. Nothing active ends that row at `now()`. The `manuel` row Rebecca gives from the admin is never touched. Production money events also land in `paiements`, once per event id; sandbox purchases (TestFlight, App Review) grant the tier and write no money.
- **The app user id is the Supabase uid, and a guest browses anonymously.** RevenueCat is configured when the app starts: under the account's uid when there is one, anonymously for a guest. A guest sees the offer and its prices; the buy button asks for an account first, and the purchase is made under the uid. Sign-out returns RevenueCat to anonymous. This narrows ADR-004's « RevenueCat is initialised only after conversion »: nothing can be bought before conversion, but the offer can be read.
- **Prices live in App Store Connect**, the products (`leq_complet_mensuel`, `leq_complet_annuel`) are attached to the RevenueCat entitlement `complet`, and the offering `default` holds the two packages. A new price or product never touches the database or the code.
- **Development builds talk to RevenueCat's Test Store** (`EXPO_PUBLIC_REVENUECAT_TEST_KEY`), so a purchase on the simulator costs nothing and never reaches Apple. TestFlight and App Store builds use the App Store key.

## Consequences

- One runtime holds every server path; the webhook is tested with the rest of the service (`abonnements.test.ts`).
- A missed webhook costs nothing lasting: the next event, or the next sync from the app, rewrites the row from RevenueCat's truth.
- Without the three `REVENUECAT_*` variables the routes are not mounted and the server logs a warning; the app then reads the formule Rebecca gave and nothing else.
- Refunds: Apple's refund arrives as a `CANCELLATION` with `CUSTOMER_SUPPORT`; the entitlement disappears, the row ends, and the ledger records a negative amount.
- Rejected: an Edge Function (a second runtime for one route); trusting the webhook body (it can be replayed or reordered); RevenueCat only after an account (a guest could not see a price).
