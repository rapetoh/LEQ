-- pgTAP tests for the games (migration 20261011130000). One rolled-back transaction.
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
create function tests_leq.connecter(p_id uuid)
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', p_id, 'role', 'authenticated', 'aud', 'authenticated', 'email', '',
    'is_anonymous', false, 'app_metadata', jsonb_build_object('role', 'utilisateur'))::text, true);
  perform set_config('role', 'authenticated', true);
end; $$;
create function tests_leq.deconnecter() returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', '', true); end; $$;
create function tests_leq.cles(p_uid uuid)
returns text[] language sql as $$
  select array_agg(d.cle order by e.ordre_global)
    from public.etapes e
    join public.parcours p on p.id = e.parcours_id
    join public.defis d on d.id = e.defi_id
   where p.utilisateur_id = p_uid;
$$;
create function tests_leq.etape(p_uid uuid, p_cle text)
returns public.etapes language sql as $$
  select e.* from public.etapes e
    join public.parcours p on p.id = e.parcours_id
    join public.defis d on d.id = e.defi_id
   where p.utilisateur_id = p_uid and d.cle = p_cle;
$$;

select tests_leq.creer_utilisateur('a1111111-1111-4111-8111-111111111111', 'a@test.leq');
select tests_leq.creer_utilisateur('b2222222-2222-4222-8222-222222222222', 'b@test.leq');

-- the bank holds the six provisional games, in format jeu, with their game ---------------------
select is((select count(*) from public.defis where format = 'jeu' and cle like 'jeu_%'), 6::bigint,
  'six provisional games are in the bank');
select ok((select bool_and(jeu is not null and provisoire) from public.defis where format = 'jeu'),
  'each carries its game and is marked provisional');
select throws_ok($$ insert into public.defis (cle, ordre_acte, ordre, format, titre, consigne, duree_max_s,
                    points, competence, seuil_reussite) values ('jeu_vide', 1, 900, 'jeu', 'x', 'y', 60, 0, 'z', 0) $$,
  '23514', null, 'a game without its game is refused');
select is((select ordre from public.defis where cle = 'jeu_mots_qui_tombent')
          - (select ordre from public.defis where cle = 'premier_bonjour'), 1,
  'a game goes right after the défi it was placed after');

-- the flag keeps games out of paths until the build that plays them -----------------------------
update public.drapeaux set actif = false where cle = 'jeux';
select tests_leq.connecter('a1111111-1111-4111-8111-111111111111');
select lives_ok($$ select public.obtenir_parcours() $$, 'A gets a path');
reset role; select tests_leq.deconnecter();
select ok(not ('jeu_mots_qui_tombent' = any (tests_leq.cles('a1111111-1111-4111-8111-111111111111'))),
  'with the flag off, no game is on the path');

-- A walks the first step, then the flag goes on --------------------------------------------------
update public.etapes set statut = 'validee', validee_le = now()
 where id = (tests_leq.etape('a1111111-1111-4111-8111-111111111111', 'premier_bonjour')).id;
update public.etapes set statut = 'disponible'
 where id = (tests_leq.etape('a1111111-1111-4111-8111-111111111111', 'se_presenter')).id;
update public.drapeaux set actif = true where cle = 'jeux';
select tests_leq.connecter('a1111111-1111-4111-8111-111111111111');
create temp table jour_a as select public.etape_du_jour() as j;
grant select on jour_a to authenticated;
reset role; select tests_leq.deconnecter();

select ok('jeu_mots_qui_tombent' = any (tests_leq.cles('a1111111-1111-4111-8111-111111111111')),
  'once the flag is on, the games join a path already in progress');
select ok((tests_leq.etape('a1111111-1111-4111-8111-111111111111', 'jeu_mots_qui_tombent')).ordre_global
          < (tests_leq.etape('a1111111-1111-4111-8111-111111111111', 'se_presenter')).ordre_global,
  'a game whose place in the bank is behind the person takes that place');
select is((tests_leq.etape('a1111111-1111-4111-8111-111111111111', 'jeu_mots_qui_tombent')).statut, 'validee',
  'a game behind the person counts as done (Roch, 2026-10-11)');
select is((tests_leq.etape('a1111111-1111-4111-8111-111111111111', 'jeu_mots_qui_tombent')).tentative_validante_id,
  null, 'done without an attempt');
select is((select count(*) from public.mouvements_points
            where utilisateur_id = 'a1111111-1111-4111-8111-111111111111'), 0::bigint,
  'and without points');
select is((tests_leq.etape('a1111111-1111-4111-8111-111111111111', 'premier_bonjour')).statut, 'validee',
  'the step already validated does not move');
select is((tests_leq.etape('a1111111-1111-4111-8111-111111111111', 'se_presenter')).statut, 'disponible',
  'the step the person is on stays the one they are on');
select is((tests_leq.etape('a1111111-1111-4111-8111-111111111111', 'jeu_pitch_en_desordre')).statut, 'verrouillee',
  'a game ahead of the person waits its turn');
select is((select count(distinct ordre_global) = count(*) and min(ordre_global) = 1 and max(ordre_global) = count(*)
             from public.etapes e join public.parcours p on p.id = e.parcours_id
            where p.utilisateur_id = 'a1111111-1111-4111-8111-111111111111'), true,
  'the global order is rebuilt without a gap');
select ok('jeu_pitch_en_desordre' = any (tests_leq.cles('a1111111-1111-4111-8111-111111111111')),
  'games of an act not yet reached join it too');
select is(array_length(tests_leq.cles('a1111111-1111-4111-8111-111111111111'), 1),
  (select count(*)::int from public.etapes e join public.parcours p on p.id = e.parcours_id
    where p.utilisateur_id = 'a1111111-1111-4111-8111-111111111111'), 'each défi once');
create temp table avant as select count(*) as n from public.etapes e join public.parcours p on p.id = e.parcours_id
 where p.utilisateur_id = 'a1111111-1111-4111-8111-111111111111';
select tests_leq.connecter('a1111111-1111-4111-8111-111111111111');
select lives_ok($$ select public.obtenir_parcours() $$, 'asking again');
reset role; select tests_leq.deconnecter();
select is((select count(*) from public.etapes e join public.parcours p on p.id = e.parcours_id
            where p.utilisateur_id = 'a1111111-1111-4111-8111-111111111111'),
  (select n from avant), 'adds nothing twice');

-- B starts after the flag: the games are in the act, in the bank's order ------------------------
select tests_leq.connecter('b2222222-2222-4222-8222-222222222222');
select lives_ok($$ select public.obtenir_parcours() $$, 'B gets a path');
reset role; select tests_leq.deconnecter();
select is(array_position(tests_leq.cles('b2222222-2222-4222-8222-222222222222'), 'jeu_mots_qui_tombent'),
  array_position(tests_leq.cles('b2222222-2222-4222-8222-222222222222'), 'premier_bonjour') + 1,
  'a new path takes the games where the bank put them');

-- a game played by tapping goes to the worker, not to the analysis --------------------------------
update public.etapes set statut = 'validee', validee_le = now() - interval '1 day'
 where parcours_id = (select id from public.parcours where utilisateur_id = 'b2222222-2222-4222-8222-222222222222')
   and statut = 'disponible';
update public.etapes set statut = 'disponible'
 where id = (tests_leq.etape('b2222222-2222-4222-8222-222222222222', 'jeu_mots_qui_tombent')).id;
create temp table jeu_b as select gen_random_uuid() as id,
  (tests_leq.etape('b2222222-2222-4222-8222-222222222222', 'jeu_mots_qui_tombent')).id as etape;
grant select on jeu_b to authenticated;
select tests_leq.connecter('b2222222-2222-4222-8222-222222222222');
select lives_ok($$
  insert into public.tentatives (id, utilisateur_id, type, etape_id, enregistre_le, fuseau_horaire,
                                 decalage_minutes, statut, jeu)
  values ((select id from jeu_b), 'b2222222-2222-4222-8222-222222222222', 'etape',
          (select etape from jeu_b),
          now(), 'Europe/Paris', 120, 'envoyee',
          '{"reponses": {"mecanique": "mots_tombants", "attrapes": 11, "pieges_touches": 1, "manques": 1}}')
$$, 'the person records what they played, with no audio');
reset role; select tests_leq.deconnecter();
select is((select type from public.jobs where cle_idempotence = 'jeu:' || (select id from jeu_b)), 'evaluer_jeu',
  'it queues the scoring of the game');
select is((select count(*) from public.jobs where cle_idempotence = 'analyser:' || (select id from jeu_b)), 0::bigint,
  'and no analysis of a recording that does not exist');

-- the day's step carries the game, and tapping is not counted against the tries -----------------
select tests_leq.connecter('b2222222-2222-4222-8222-222222222222');
create temp table jour_b as select public.etape_du_jour() as j;
grant select on jour_b to authenticated;
reset role; select tests_leq.deconnecter();
select is((select j #>> '{defi,jeu,mecanique}' from jour_b), 'mots_tombants', 'the day''s défi carries its game');
select is((select (j #>> '{rythme,essais_aujourdhui}')::int from jour_b), 0, 'a game played by tapping is not a try');

-- the game, not the grid, validates the step ------------------------------------------------------
select is(public.appliquer_resultat((select id from jeu_b)), 'non_evaluee',
  'before the worker scores it, the game is not counted as lost');
update public.tentatives set resultat = null,
       jeu = jeu || '{"resultat": {"reussi": true, "etoiles": 2, "score": 11, "max": 12, "vies_restantes": 2, "details": {}}}'
 where id = (select id from jeu_b);
select is(public.appliquer_resultat((select id from jeu_b)), 'etape_validee', 'a won game validates its step');
select is((tests_leq.etape('b2222222-2222-4222-8222-222222222222', 'jeu_mots_qui_tombent')).statut, 'validee',
  'the step is validated');
select is((select montant from public.mouvements_points where reference = (select id from jeu_b)::text), 15,
  'and its points are paid');

create temp table perdu as select (tests_leq.etape('b2222222-2222-4222-8222-222222222222', 'se_presenter')).id as etape;
update public.defis set format = 'jeu', jeu = (select jeu from public.defis where cle = 'jeu_mots_qui_relient')
 where cle = 'se_presenter';
insert into public.tentatives (id, utilisateur_id, type, etape_id, enregistre_le, fuseau_horaire, decalage_minutes, statut, jeu)
values ('c0000000-0000-4000-8000-000000000001', 'b2222222-2222-4222-8222-222222222222', 'etape',
        (select etape from perdu), now(), 'Europe/Paris', 120, 'retour_disponible',
        '{"reponses": {"mecanique": "phrase_a_trou", "choix": [1, 1, 1, 1, 1, 1]},
          "resultat": {"reussi": false, "etoiles": 0, "score": 0, "max": 6, "vies_restantes": null, "details": {}}}');
update public.etapes set nombre_echecs = 1 where id = (select etape from perdu);
select is(public.appliquer_resultat('c0000000-0000-4000-8000-000000000001'), 'etape_echouee', 'a lost game fails the step');
select is((select rattrapage_propose from public.etapes where id = (select etape from perdu)), false,
  'and proposes no exercise: a game is played again');

-- the flag is a real flag ------------------------------------------------------------------------
update public.drapeaux set actif = false where cle = 'jeux';
select ok(not exists (select 1 from public.composer_parcours('{}'::jsonb, null) c
                        join public.defis d on d.id = c.defi_id where d.format = 'jeu'),
  'off again, the composition gives no game');

select * from finish();
rollback;
