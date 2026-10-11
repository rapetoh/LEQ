-- pgTAP tests for deleting an empty act (migration 20261011150000). One rolled-back transaction.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

create schema tests_leq;
create function tests_leq.creer_utilisateur(p_id uuid, p_email text)
returns void language plpgsql as $$
begin
  insert into auth.users (id, email, is_anonymous, raw_app_meta_data, raw_user_meta_data)
  values (p_id, p_email, false, '{}'::jsonb, '{}'::jsonb);
end; $$;
create function tests_leq.connecter(p_id uuid, p_role_app text)
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', p_id, 'role', 'authenticated', 'aud', 'authenticated', 'email', '',
    'is_anonymous', false, 'app_metadata', jsonb_build_object('role', p_role_app))::text, true);
  perform set_config('role', 'authenticated', true);
end; $$;
create function tests_leq.deconnecter() returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', '', true); end; $$;

-- Two acts far after the bank's, one with a défi and one empty.
insert into public.modeles_actes (ordre, titre) values (98, 'Avec un défi'), (99, 'Vide');
insert into public.defis (cle, ordre_acte, ordre, format, titre, consigne, duree_max_s, points, competence, seuil_reussite)
values ('test_acte_98', 98, 1, 'standard', 'X', 'x', 120, 10, 'Test', 10);

-- Two people whose paths hold a copy of act 99: empty for A, with a step for B (a défi moved
-- out of the act after B's path was built).
select tests_leq.creer_utilisateur('a1111111-1111-4111-8111-111111111111', 'a@test.leq');
select tests_leq.creer_utilisateur('b2222222-2222-4222-8222-222222222222', 'b@test.leq');
select tests_leq.creer_utilisateur('e5555555-5555-4555-8555-555555555555', 'admin@test.leq');
insert into public.parcours (id, utilisateur_id, source)
values ('aaaaaaaa-0000-4000-8000-000000000001', 'a1111111-1111-4111-8111-111111111111', 'genere'),
       ('bbbbbbbb-0000-4000-8000-000000000002', 'b2222222-2222-4222-8222-222222222222', 'genere');
insert into public.actes (id, parcours_id, ordre, titre, statut)
values ('aaaaaaaa-1111-4000-8000-000000000099', 'aaaaaaaa-0000-4000-8000-000000000001', 99, 'Vide', 'a_venir'),
       ('bbbbbbbb-1111-4000-8000-000000000099', 'bbbbbbbb-0000-4000-8000-000000000002', 99, 'Vide', 'a_venir');
insert into public.etapes (parcours_id, acte_id, ordre_global, ordre, defi_id, seuil_reussite, statut)
select 'bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-1111-4000-8000-000000000099', 1, 1, d.id, 10, 'verrouillee'
  from public.defis d where d.cle = 'test_acte_98';

-- Only the admin deletes.
select tests_leq.connecter('a1111111-1111-4111-8111-111111111111', 'utilisateur');
select throws_ok('select public.supprimer_modele_acte(99)', '42501', null, 'a person cannot delete an act');
reset role; select tests_leq.deconnecter();

select tests_leq.connecter('e5555555-5555-4555-8555-555555555555', 'admin');
select throws_ok('select public.supprimer_modele_acte(98)', '23503', 'acte_non_vide',
  'an act that still holds a défi is not deleted');
select throws_ok('select public.supprimer_modele_acte(97)', 'P0002', null, 'an unknown act says so');
select lives_ok('select public.supprimer_modele_acte(99)', 'the admin deletes an empty act');
reset role; select tests_leq.deconnecter();

select is((select count(*)::int from public.modeles_actes where ordre = 99), 0, 'the act leaves the bank');
select is((select count(*)::int from public.modeles_actes where ordre = 98), 1, 'the other act stays');
select is((select count(*)::int from public.actes where id = 'aaaaaaaa-1111-4000-8000-000000000099'), 0,
  'an empty copy in a path goes with it');
select is((select count(*)::int from public.actes where id = 'bbbbbbbb-1111-4000-8000-000000000099'), 1,
  'a copy that holds steps stays in the path');

select * from finish();
rollback;
