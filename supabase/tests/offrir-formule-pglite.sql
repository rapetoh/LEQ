-- Offering a plan (migration 20261124100000_offrir_formule) on PGlite: only the admin offers or
-- removes, an offer and a store subscription live side by side, the best plan in force wins, an
-- offer ending in the past no longer counts, and Les abonnements counts the store only. Every
-- check raises on failure, so
--   node supabase/tests/rejouer-pglite.mjs supabase/tests/offrir-formule-pglite.sql
-- exits non-zero when one fails.
--   A = 11111111-…, B = 22222222-… (pays through the store), admin = 44444444-…

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@x.fr'),
  ('22222222-2222-2222-2222-222222222222', 'b@x.fr'),
  ('44444444-4444-4444-4444-444444444444', 'admin@x.fr');
update public.profils set role = 'admin' where id = '44444444-4444-4444-4444-444444444444';

create schema tests_offre;
grant usage on schema tests_offre to authenticated;
create function tests_offre.verifier(p_vrai boolean, p_message text) returns void
language plpgsql as $$
begin
  if p_vrai is not true then raise exception 'ECHEC offre: %', p_message; end if;
end; $$;
-- The error a statement raises, as « SQLSTATE message », or null when it runs.
create function tests_offre.erreur(p_sql text) returns text
language plpgsql as $$
begin
  execute p_sql;
  return null;
exception when others then
  return sqlstate || ' ' || sqlerrm;
end; $$;
grant execute on all functions in schema tests_offre to authenticated;

-- B pays for Complet through the store, until next month.
insert into public.abonnements (utilisateur_id, formule, source, actif_jusqu_a)
  values ('22222222-2222-2222-2222-222222222222', 'complet', 'revenuecat', now() + interval '20 days');

-- A person can neither offer nor remove, nor write the table ---------------------------------------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","app_metadata":{"role":"utilisateur"}}', false);
select tests_offre.verifier(
  tests_offre.erreur($$ select public.offrir_formule('11111111-1111-1111-1111-111111111111', 'complet', null) $$) like '42501%',
  'a person cannot offer themselves Complet');
select tests_offre.verifier(
  tests_offre.erreur($$ select public.retirer_formule_offerte('22222222-2222-2222-2222-222222222222') $$) like '42501%',
  'a person cannot remove an offer');
select tests_offre.verifier(
  tests_offre.erreur($$ insert into public.abonnements (utilisateur_id, formule, source) values ('11111111-1111-1111-1111-111111111111', 'complet', 'manuel') $$) like '42501%',
  'a person cannot write a subscription row');
select tests_offre.verifier(public.formule_de('11111111-1111-1111-1111-111111111111') = 'gratuit',
  'A is still on Gratuit');
reset role;

-- The admin offers --------------------------------------------------------------------------------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated","app_metadata":{"role":"admin"}}', false);
select tests_offre.verifier(
  tests_offre.erreur($$ select public.offrir_formule('11111111-1111-1111-1111-111111111111', 'diamant', null) $$) like '22023 formule_inconnue%',
  'an unknown tier is refused');
select tests_offre.verifier(
  tests_offre.erreur($$ select public.offrir_formule('11111111-1111-1111-1111-111111111111', 'gratuit', null) $$) like '22023 formule_gratuite%',
  'the free tier is not offered');
select tests_offre.verifier(
  tests_offre.erreur($$ select public.offrir_formule('11111111-1111-1111-1111-111111111111', 'complet', now() - interval '1 day') $$) like '22023 fin_passee%',
  'an offer ending in the past is refused');
select tests_offre.verifier(
  tests_offre.erreur($$ select public.offrir_formule('99999999-9999-9999-9999-999999999999', 'complet', null) $$) like '22023 personne_inconnue%',
  'an offer to nobody is refused');

select public.offrir_formule('11111111-1111-1111-1111-111111111111', 'complet', now() + interval '3 months');
select tests_offre.verifier(public.formule_de('11111111-1111-1111-1111-111111111111') = 'complet',
  'A has Complet once it is offered');
select tests_offre.verifier(
  (select actif_jusqu_a > now() + interval '89 days' from public.abonnements
    where utilisateur_id = '11111111-1111-1111-1111-111111111111' and source = 'manuel'),
  'until the end she chose');

-- Offered again with no end: the same row, now without an end.
select public.offrir_formule('11111111-1111-1111-1111-111111111111', 'complet', null);
select tests_offre.verifier(
  (select count(*) = 1 and bool_and(actif_jusqu_a is null) from public.abonnements
    where utilisateur_id = '11111111-1111-1111-1111-111111111111'),
  'offering again updates the one offer');

-- B gets an offer beside the store subscription; removing it leaves the store plan.
select public.offrir_formule('22222222-2222-2222-2222-222222222222', 'complet', now() + interval '1 year');
select tests_offre.verifier(
  (select count(*) from public.abonnements where utilisateur_id = '22222222-2222-2222-2222-222222222222') = 2,
  'an offer and a store subscription live side by side');
select tests_offre.verifier((public.resume_abonnements() -> 'actifs' ->> 'total')::integer = 1,
  'Les abonnements counts the store subscription only, each person once');
select tests_offre.verifier(
  (select (e ->> 'actifs')::integer from jsonb_array_elements(public.resume_abonnements() -> 'actifs' -> 'par_formule') e
    where e ->> 'cle' = 'complet') = 1,
  'and the offers are not counted on Complet there');
select public.retirer_formule_offerte('22222222-2222-2222-2222-222222222222');
select tests_offre.verifier(
  (select string_agg(source, ',') from public.abonnements where utilisateur_id = '22222222-2222-2222-2222-222222222222') = 'revenuecat',
  'removing the offer keeps the store subscription');
select tests_offre.verifier(public.formule_de('22222222-2222-2222-2222-222222222222') = 'complet',
  'and B keeps Complet through it');
reset role;

-- The best plan in force wins: a store row on Gratuit does not hide an offer of Complet.
insert into public.abonnements (utilisateur_id, formule, source)
  values ('11111111-1111-1111-1111-111111111111', 'gratuit', 'revenuecat');
select tests_offre.verifier(public.formule_de('11111111-1111-1111-1111-111111111111') = 'complet',
  'the highest tier in force is the person''s plan');
delete from public.abonnements where utilisateur_id = '11111111-1111-1111-1111-111111111111' and source = 'revenuecat';

-- An offer ending in the past no longer counts, for the plan and for its rights. Written here as
-- the database owner: the function refuses a past end.
update public.abonnements set actif_jusqu_a = now() - interval '1 minute'
  where utilisateur_id = '11111111-1111-1111-1111-111111111111' and source = 'manuel';
select tests_offre.verifier(public.formule_de('11111111-1111-1111-1111-111111111111') = 'gratuit',
  'an offer that has ended no longer counts');
select tests_offre.verifier((public.droits_formule('11111111-1111-1111-1111-111111111111')).cle = 'gratuit',
  'and the rights the phone reads follow');

-- Removal --------------------------------------------------------------------------------------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated","app_metadata":{"role":"admin"}}', false);
select public.offrir_formule('11111111-1111-1111-1111-111111111111', 'complet', null);
select tests_offre.verifier(public.formule_de('11111111-1111-1111-1111-111111111111') = 'complet',
  'a new offer replaces the one that ended');
select public.retirer_formule_offerte('11111111-1111-1111-1111-111111111111');
select tests_offre.verifier(
  (select count(*) from public.abonnements where utilisateur_id = '11111111-1111-1111-1111-111111111111') = 0,
  'removing the offer deletes it');
select tests_offre.verifier(public.formule_de('11111111-1111-1111-1111-111111111111') = 'gratuit',
  'and A is back on Gratuit');
select tests_offre.verifier(
  tests_offre.erreur($$ select public.retirer_formule_offerte('11111111-1111-1111-1111-111111111111') $$) is null,
  'removing an offer that is not there changes nothing and does not fail');
reset role;

-- Who may call them ------------------------------------------------------------------------------
select tests_offre.verifier(
  not has_function_privilege('anon', 'public.offrir_formule(uuid, text, timestamptz)', 'execute')
  and has_function_privilege('authenticated', 'public.offrir_formule(uuid, text, timestamptz)', 'execute')
  and not has_function_privilege('anon', 'public.retirer_formule_offerte(uuid)', 'execute')
  and has_function_privilege('authenticated', 'public.retirer_formule_offerte(uuid)', 'execute'),
  'authenticated callers only, and the functions check the admin role');

select 'offrir_formule : toutes les verifications passent' as verif;
