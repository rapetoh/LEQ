-- Complet is sold in the app (ADR-013). `produit_store` names the RevenueCat entitlement that
-- grants the formule; the server compares it with what RevenueCat says a person holds and writes
-- the `revenuecat` row of `abonnements`. Prices stay in App Store Connect.
update public.formules set produit_store = 'complet' where cle = 'complet' and produit_store is null;
