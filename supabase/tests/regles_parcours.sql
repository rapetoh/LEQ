-- pgTAP tests for the path rules (migration 20261010000000). One rolled-back transaction.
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
create function tests_leq.repondre(p_uid uuid, p_contexte text, p_blocage text, p_objectif text)
returns void language sql as $$
  insert into public.reponses_accueil (utilisateur_id, contexte, blocage, objectif)
  values (p_uid, p_contexte, p_blocage, p_objectif);
$$;
create function tests_leq.diagnostic(p_uid uuid, p_mesures jsonb)
returns void language plpgsql as $$
declare v_id uuid := gen_random_uuid();
begin
  insert into public.tentatives (id, utilisateur_id, type, enregistre_le, fuseau_horaire, decalage_minutes, statut)
  values (v_id, p_uid, 'diagnostic', now(), 'Europe/Paris', 120, 'retour_disponible');
  insert into public.analyses (tentative_id, mesures, transcription, fournisseur_transcription)
  values (v_id, p_mesures, '{}'::jsonb, 'test');
end; $$;
create function tests_leq.parcours_de(p_uid uuid)
returns table (ordre_acte integer, ordre integer, cle text) language sql as $$
  select a.ordre, e.ordre, d.cle
    from public.etapes e
    join public.actes a on a.id = e.acte_id
    join public.parcours p on p.id = e.parcours_id
    join public.defis d on d.id = e.defi_id
   where p.utilisateur_id = p_uid
   order by e.ordre_global;
$$;

-- The bank as the tests shape it: the last défi of acte I and the last défi of acte II are no
-- longer for everyone.
create temp table banque as
  select
    (select id from public.defis where ordre_acte = 1 and actif order by ordre desc limit 1) as option_1,
    (select id from public.defis where ordre_acte = 2 and actif order by ordre desc limit 1) as option_2,
    -- Games reach a path only once their flag is on (2026-10-11).
    (select count(*) from public.defis
      where actif and (format <> 'jeu' or public.drapeau_actif('jeux'))) as total;
grant select on banque to authenticated;
update public.defis set obligatoire = false where id in (select option_1 from banque union select option_2 from banque);

select tests_leq.creer_utilisateur('a1111111-1111-4111-8111-111111111111', 'a@test.leq');
select tests_leq.creer_utilisateur('b2222222-2222-4222-8222-222222222222', 'b@test.leq');
select tests_leq.creer_utilisateur('c3333333-3333-4333-8333-333333333333', 'c@test.leq');
select tests_leq.creer_utilisateur('d4444444-4444-4444-8444-444444444444', 'd@test.leq');
select tests_leq.creer_utilisateur('e5555555-5555-4555-8555-555555555555', 'admin@test.leq');
update public.profils set role = 'admin' where id = 'e5555555-5555-4555-8555-555555555555';

-- Rebecca writes two rules ---------------------------------------------------------------------
select tests_leq.connecter('e5555555-5555-4555-8555-555555555555', 'admin');
select lives_ok($$
  insert into public.regles_parcours (id, defi_id, source, question, valeur, effet)
  select 'f0000000-0000-4000-8000-000000000001', option_2, 'reponse', 'blocage', 'trac', 'avancer' from banque
$$, 'the admin writes an answer rule');
select lives_ok($$
  insert into public.regles_parcours (id, defi_id, source, mesure, comparaison, seuil, effet)
  select 'f0000000-0000-4000-8000-000000000002', option_1, 'mesure', 'debit.mots_par_minute', 'au_dessus', 160, 'inclure' from banque
$$, 'the admin writes a measure rule');
select throws_ok($$
  insert into public.regles_parcours (defi_id, source, question, valeur, mesure, effet)
  select option_1, 'reponse', 'blocage', 'trac', 'debit.stabilite', 'inclure' from banque
$$, '23514', null, 'an answer rule cannot carry a measure');
select throws_ok($$
  insert into public.regles_parcours (defi_id, source, question, valeur, effet)
  select option_1, 'reponse', 'blocage', 'stress', 'inclure' from banque
$$, '23514', null, 'a value that is not an answer to that question is refused');
select is((select count(*) from public.apercu_parcours('travail', 'trac', 'stress', null)),
  (select total - 1 from banque), 'the preview for « trac » holds every défi but the measure one');
reset role; select tests_leq.deconnecter();

-- A person cannot read or preview the rules ------------------------------------------------------
select tests_leq.connecter('b2222222-2222-4222-8222-222222222222', 'utilisateur');
select is((select count(*) from public.regles_parcours), 0::bigint, 'a person sees no rule');
select throws_ok($$ select * from public.apercu_parcours('travail', 'trac', 'stress', null) $$,
  '42501', null, 'a person cannot preview');
select throws_ok($$ select * from public.composer_parcours('{}'::jsonb, null) $$,
  '42501', null, 'a person cannot call the composition');
reset role; select tests_leq.deconnecter();

-- A answered « trac »: option 2 is in, first of acte II ------------------------------------------
select tests_leq.repondre('a1111111-1111-4111-8111-111111111111', 'travail', 'trac', 'stress');
select tests_leq.connecter('a1111111-1111-4111-8111-111111111111', 'utilisateur');
select lives_ok($$ select public.obtenir_parcours() $$, 'A gets a path');
reset role; select tests_leq.deconnecter();
select is((select source from public.parcours where utilisateur_id = 'a1111111-1111-4111-8111-111111111111'),
  'genere', 'the path is generated');
select is((select count(*) from tests_leq.parcours_de('a1111111-1111-4111-8111-111111111111')),
  (select total - 1 from banque), 'A has every défi but the measure one');
select is((select cle from tests_leq.parcours_de('a1111111-1111-4111-8111-111111111111') where ordre_acte = 2 and ordre = 1),
  (select cle from public.defis where id = (select option_2 from banque)), 'the « trac » défi opens acte II');
select ok((select version_regles::jsonb -> 'regles' ? 'f0000000-0000-4000-8000-000000000001'
             from public.parcours where utilisateur_id = 'a1111111-1111-4111-8111-111111111111'),
  'the path records the rule that built it');

-- B answered « mots », no diagnostic: both options are out -----------------------------------------
select tests_leq.repondre('b2222222-2222-4222-8222-222222222222', 'etudes', 'mots', 'clarte');
select tests_leq.connecter('b2222222-2222-4222-8222-222222222222', 'utilisateur');
select lives_ok($$ select public.obtenir_parcours() $$, 'B gets a path');
reset role; select tests_leq.deconnecter();
select is((select count(*) from tests_leq.parcours_de('b2222222-2222-4222-8222-222222222222')),
  (select total - 2 from banque), 'B has neither optional défi');
select is((select count(*) from public.actes a join public.parcours p on p.id = a.parcours_id
            where p.utilisateur_id = 'b2222222-2222-4222-8222-222222222222'),
  (select count(*) from public.modeles_actes), 'B keeps every act');
select is((select count(*) from public.etapes e join public.parcours p on p.id = e.parcours_id
            where p.utilisateur_id = 'b2222222-2222-4222-8222-222222222222' and e.statut = 'disponible'),
  1::bigint, 'exactly one step is open');

-- The diagnostic arrives before B did anything: the path is rebuilt once, with it ----------------------
select tests_leq.diagnostic('b2222222-2222-4222-8222-222222222222', '{"debit": {"mots_par_minute": 182}}'::jsonb);
select tests_leq.connecter('b2222222-2222-4222-8222-222222222222', 'utilisateur');
select lives_ok($$ select public.obtenir_parcours() $$, 'B asks again');
reset role; select tests_leq.deconnecter();
select is((select count(*) from tests_leq.parcours_de('b2222222-2222-4222-8222-222222222222')),
  (select total - 1 from banque), 'a fast speaker gets the measure défi');
select is((select version_regles::jsonb ->> 'diagnostic' from public.parcours
            where utilisateur_id = 'b2222222-2222-4222-8222-222222222222'), 'true', 'built with the diagnostic');

-- C has started: the diagnostic never rewrites a path someone is walking -------------------------------
select tests_leq.repondre('c3333333-3333-4333-8333-333333333333', 'public', 'mots', 'rythme');
select tests_leq.connecter('c3333333-3333-4333-8333-333333333333', 'utilisateur');
select lives_ok($$ select public.obtenir_parcours() $$, 'the path is built');
reset role; select tests_leq.deconnecter();
create temp table parcours_c as select id from public.parcours where utilisateur_id = 'c3333333-3333-4333-8333-333333333333';
grant select on parcours_c to authenticated;
insert into public.tentatives (id, utilisateur_id, type, etape_id, enregistre_le, fuseau_horaire, decalage_minutes, statut)
  select gen_random_uuid(), 'c3333333-3333-4333-8333-333333333333', 'etape', e.id, now(), 'Europe/Paris', 120, 'envoyee'
    from public.etapes e where e.parcours_id = (select id from parcours_c) and e.ordre_global = 1;
select tests_leq.diagnostic('c3333333-3333-4333-8333-333333333333', '{"debit": {"mots_par_minute": 190}}'::jsonb);
select tests_leq.connecter('c3333333-3333-4333-8333-333333333333', 'utilisateur');
select is((select public.obtenir_parcours()), (select id from parcours_c), 'C keeps the path in progress');
reset role; select tests_leq.deconnecter();

-- An act the rules would empty keeps all of its défis -------------------------------------------------
update public.defis set obligatoire = false where ordre_acte = 2;
select tests_leq.repondre('d4444444-4444-4444-8444-444444444444', 'quotidien', 'regard', 'presence');
select tests_leq.connecter('d4444444-4444-4444-8444-444444444444', 'utilisateur');
select lives_ok($$ select public.obtenir_parcours() $$, 'the path is built');
reset role; select tests_leq.deconnecter();
select is((select count(*) from tests_leq.parcours_de('d4444444-4444-4444-8444-444444444444') where ordre_acte = 2),
  (select count(*) from public.defis where ordre_acte = 2 and actif
      and (format <> 'jeu' or public.drapeau_actif('jeux'))), 'acte II comes whole rather than empty');

select * from finish();
rollback;
