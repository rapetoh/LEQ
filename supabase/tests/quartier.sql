-- pgTAP tests for migrations 20261127100000_le_quartier, 20261127110000_quartier_ouvert_aux_invites,
-- 20261127120000_la_copie_avec_le_quartier, 20261127130000_defis_quartier_en_attente and 20261223140000_ma_maison: the other
-- players of La Ville. Who is listed and who never is, the address, a duel from a house end to
-- end, blocks, reports, a guest (an anonymous session that plays) among them, the cap on
-- challenges waiting, and what the copy of a person's data gives of it.
-- One rolled-back transaction. Runs on the hosted project (executer-distant.mjs) and without
-- Docker (rejouer-pglite.mjs). Real players may exist next to the fixtures: every assertion is
-- about the fixtures' own ids.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

create schema tests_leq;
create function tests_leq.creer_utilisateur(p_id uuid, p_email text, p_anonyme boolean)
returns void language plpgsql as $$
begin
  insert into auth.users (id, email, is_anonymous, raw_app_meta_data, raw_user_meta_data)
  values (p_id, p_email, p_anonyme, '{}'::jsonb, '{}'::jsonb);
end; $$;
create function tests_leq.connecter(p_id uuid, p_anonyme boolean, p_role_app text)
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', p_id, 'role', 'authenticated', 'aud', 'authenticated', 'email', '',
    'is_anonymous', p_anonyme, 'app_metadata', jsonb_build_object('role', p_role_app))::text, true);
  perform set_config('role', 'authenticated', true);
end; $$;
create function tests_leq.deconnecter() returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', '', true); end; $$;
-- A scene of the city played by p_uid, now. `coq` is the bank's first case at the tribunal.
create function tests_leq.jouer(p_uid uuid, p_scenario text, p_rang integer, p_issue text)
returns void language plpgsql as $$
begin
  insert into public.parties (utilisateur_id, scenario_id, activite_id, rang, issue, duree_s, joue_le, fuseau_horaire)
  select p_uid, s.id, s.activite_id, p_rang, p_issue, 60, now(), 'Europe/Paris'
    from public.scenarios s where s.cle = p_scenario;
end; $$;
-- An analysed duel take, as the worker leaves it (the public copy kept for the contest).
create function tests_leq.analyser(p_tentative uuid, p_note numeric)
returns void language plpgsql as $$
begin
  update public.tentatives
     set statut = 'retour_disponible', chemin_audio = null, audio_supprime_le = now(),
         chemin_audio_public = utilisateur_id::text || '/' || id::text || '.m4a'
   where id = p_tentative;
  insert into public.evaluations (tentative_id, note_totale) values (p_tentative, p_note);
end; $$;
-- The houses of the signed-in caller, by id.
create function tests_leq.voisins() returns setof uuid language sql as $$
  select (v ->> 'id')::uuid from jsonb_array_elements(public.voisins_ville()) v $$;
create function tests_leq.voisin(p_id uuid) returns jsonb language sql as $$
  select v from jsonb_array_elements(public.voisins_ville()) v where (v ->> 'id')::uuid = p_id $$;
create function tests_leq.duel_vu(p_id uuid) returns jsonb language sql as $$
  select l from jsonb_array_elements(public.mes_duels()) l where (l ->> 'id')::uuid = p_id $$;
-- The three readers above run as the signed-in person, through the functions the phone calls.
grant usage on schema tests_leq to authenticated;
grant execute on function tests_leq.voisins(), tests_leq.voisin(uuid), tests_leq.duel_vu(uuid) to authenticated;

-- A shows her name, B hides his, C will hide his house, D is suspended, E plays as a guest, F only
-- ever left a scene, G has no character, M is an admin.
select tests_leq.creer_utilisateur('a0000000-0000-4000-8000-00000000000a', 'a@quartier.leq', false);
select tests_leq.creer_utilisateur('b0000000-0000-4000-8000-00000000000b', 'b@quartier.leq', false);
select tests_leq.creer_utilisateur('c0000000-0000-4000-8000-00000000000c', 'c@quartier.leq', false);
select tests_leq.creer_utilisateur('d0000000-0000-4000-8000-00000000000d', 'd@quartier.leq', false);
select tests_leq.creer_utilisateur('e0000000-0000-4000-8000-00000000000e', 'e@quartier.leq', true);
select tests_leq.creer_utilisateur('f0000000-0000-4000-8000-00000000000f', 'f@quartier.leq', false);
select tests_leq.creer_utilisateur('90000000-0000-4000-8000-000000000009', 'g@quartier.leq', false);
select tests_leq.creer_utilisateur('80000000-0000-4000-8000-000000000008', 'm@quartier.leq', false);
update public.profils set role = 'admin' where id = '80000000-0000-4000-8000-000000000008';
update public.profils set prenom = 'Alice', publier_sous_prenom = true where id = 'a0000000-0000-4000-8000-00000000000a';
update public.profils set prenom = 'Bruno', publier_sous_prenom = false where id = 'b0000000-0000-4000-8000-00000000000b';
update public.profils set prenom = 'Chloé', publier_sous_prenom = true where id = 'c0000000-0000-4000-8000-00000000000c';
insert into public.drapeaux (cle, actif) values ('ville', true), ('quartier', true), ('duels', true)
on conflict (cle) do update set actif = true;
insert into public.configuration (cle, type, valeur, description)
values ('duree_duel_heures', 'nombre', '48', 'x'), ('plafond_duree_duel_gratuit_s', 'nombre', '90', 'x')
on conflict (cle) do nothing;
create temp table ctx as select
  'a0000000-0000-4000-8000-00000000000a'::uuid as a,
  'b0000000-0000-4000-8000-00000000000b'::uuid as b,
  'c0000000-0000-4000-8000-00000000000c'::uuid as c,
  'd0000000-0000-4000-8000-00000000000d'::uuid as d,
  'e0000000-0000-4000-8000-00000000000e'::uuid as e,
  'f0000000-0000-4000-8000-00000000000f'::uuid as f,
  '90000000-0000-4000-8000-000000000009'::uuid as g,
  '{"peau":"#8d5524","cheveux":{"style":"court","couleur":"#2b1b0e"},"tenue":"pull"}'::jsonb as perso;
grant select on ctx to authenticated;

-- RLS and the shape ------------------------------------------------------------------------------
select ok((select relrowsecurity from pg_class where oid = 'public.blocages'::regclass), 'RLS on blocages');
select ok((select relrowsecurity from pg_class where oid = 'public.signalements'::regclass), 'RLS on signalements');
select is((select visible_en_ville from public.profils where id = (select g from ctx)), true,
  'a house is shown unless the person hides it');
select is((select actif from public.drapeaux where cle = 'quartier') is not null, true, 'the flag quartier exists');

-- The address: given once, in order, and only by the database -----------------------------------
select is((select adresse from public.profils where id = (select g from ctx)), null, 'no character, no address');
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
update public.profils set personnage = (select perso from ctx), accord = 'elle' where id = (select a from ctx);
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select b from ctx), false, 'utilisateur');
update public.profils set personnage = (select perso from ctx), accord = 'il' where id = (select b from ctx);
reset role; select tests_leq.deconnecter();
select isnt((select adresse from public.profils where id = (select a from ctx)), null, 'the first character gives an address');
select is((select adresse from public.profils where id = (select b from ctx)),
          (select adresse + 1 from public.profils where id = (select a from ctx)), 'the next character gets the next number');
create temp table adresse_a as select adresse from public.profils where id = (select a from ctx);
grant select on adresse_a to authenticated;
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
update public.profils set adresse = 999999 where id = (select a from ctx);
update public.profils set personnage = null where id = (select a from ctx);
update public.profils set personnage = (select perso from ctx) where id = (select a from ctx);
reset role; select tests_leq.deconnecter();
select is((select adresse from public.profils where id = (select a from ctx)), (select adresse from adresse_a),
  'an address never moves: written by the person, or the character remade, it stays');
update public.profils set personnage = (select perso from ctx)
 where id in ((select c from ctx), (select d from ctx), (select e from ctx), (select f from ctx));
select is((select count(distinct adresse) from public.profils
            where id in ((select a from ctx), (select b from ctx), (select c from ctx), (select d from ctx),
                         (select e from ctx), (select f from ctx))), 6::bigint, 'six characters, six addresses');
-- What each address is, read here: a signed-in person reads only their own profile.
create temp table adresse_b as select adresse from public.profils where id = (select b from ctx);
grant select on adresse_b to authenticated;

-- Who lives in A's city ---------------------------------------------------------------------------
select tests_leq.jouer((select a from ctx), 'coq', 2, 'gagnee');
select tests_leq.jouer((select b from ctx), 'coq', 1, 'gagnee');
select tests_leq.jouer((select c from ctx), 'coq', 1, 'perdue');
select tests_leq.jouer((select d from ctx), 'coq', 1, 'gagnee');
select tests_leq.jouer((select e from ctx), 'coq', 1, 'gagnee');
select tests_leq.jouer((select f from ctx), 'coq', 1, 'interrompue');
-- B's own real moment: it counts, and its title never leaves him.
insert into public.scenarios (cle, activite_id, titre, contenu, origine, proprietaire_id, provisoire)
select 'quartier_perso_b', s.activite_id, 'Mon entretien secret', s.contenu, 'personnel', (select b from ctx), false
  from public.scenarios s where s.cle = 'coq';
select tests_leq.jouer((select b from ctx), 'quartier_perso_b', 1, 'gagnee');
update public.profils set suspendu_le = now() where id = (select d from ctx);

select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select ok((select b from ctx) in (select tests_leq.voisins()), 'B lives in A''s city');
select ok((select c from ctx) in (select tests_leq.voisins()), 'a lost scene is a finished play: C lives there too');
select ok((select a from ctx) not in (select tests_leq.voisins()), 'never the caller');
select ok((select d from ctx) not in (select tests_leq.voisins()), 'never a suspended player');
select ok((select e from ctx) in (select tests_leq.voisins()), 'a guest who plays lives there too');
select ok((select f from ctx) not in (select tests_leq.voisins()), 'never someone with no finished play');
select ok((select g from ctx) not in (select tests_leq.voisins()), 'never someone with no character');
select is(tests_leq.voisin((select b from ctx)) ->> 'prenom', null, 'B hides his first name: his house shows the address');
select is((tests_leq.voisin((select b from ctx)) ->> 'adresse')::integer,
          (select adresse from adresse_b), 'with his own address');
select is(tests_leq.voisin((select b from ctx)) -> 'apparence', (select perso from ctx), 'and his character at the door');
select is(tests_leq.voisin((select b from ctx)) ->> 'accord', 'il', 'and how to speak of him');
select ok(not (tests_leq.voisin((select b from ctx)) ? 'avatar'), 'never the photo');
select is((tests_leq.voisin((select b from ctx)) ->> 'victoires')::integer, 2, 'the scenes he won, his own one counted');
select is((select count(*) from jsonb_array_elements(tests_leq.voisin((select b from ctx)) -> 'recentes') r
            where r ->> 'titre' = 'Mon entretien secret'), 0::bigint, 'the title of a private scene never shows');
select is(jsonb_array_length(tests_leq.voisin((select b from ctx)) -> 'recentes'), 1, 'the public scene he won does');
select ok(jsonb_array_length(tests_leq.voisin((select b from ctx)) -> 'competences') between 1 and 3,
  'his strongest skills, three at most');
select isnt(tests_leq.voisin((select b from ctx)) -> 'carriere', 'null'::jsonb, 'a career once he has a reputation');
select is(tests_leq.voisin((select c from ctx)) -> 'carriere', 'null'::jsonb, 'no career before any win');
select is(tests_leq.voisin((select b from ctx)) ->> 'duel_en_cours', null, 'no duel between them yet');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select b from ctx), false, 'utilisateur');
select is(tests_leq.voisin((select a from ctx)) ->> 'prenom', 'Alice', 'A shows her first name: her house says it');
reset role; select tests_leq.deconnecter();

-- A guest sees the city, a suspended caller sees nobody ----------------------------------------------------------------------------
select tests_leq.connecter((select e from ctx), true, 'utilisateur');
select ok((select a from ctx) in (select tests_leq.voisins()), 'a guest sees the houses of the city');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select d from ctx), false, 'utilisateur');
select is(public.voisins_ville(), '[]'::jsonb, 'a suspended caller sees nobody');
reset role; select tests_leq.deconnecter();
update public.drapeaux set actif = false where cle = 'quartier';
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select is(public.voisins_ville(), '[]'::jsonb, 'with quartier off, nobody');
reset role; select tests_leq.deconnecter();
update public.drapeaux set actif = true where cle = 'quartier';
update public.drapeaux set actif = false where cle = 'ville';
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select is(public.voisins_ville(), '[]'::jsonb, 'with ville off, nobody');
reset role; select tests_leq.deconnecter();
update public.drapeaux set actif = true where cle = 'ville';

-- Hiding, and blocking either way --------------------------------------------------------------------
select tests_leq.connecter((select c from ctx), false, 'utilisateur');
update public.profils set visible_en_ville = false where id = (select c from ctx);
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select ok((select c from ctx) not in (select tests_leq.voisins()), 'a hidden house leaves every city');
select throws_ok($$ select public.defier_joueur((select c from ctx), 'Un sujet') $$, 'P0002', 'joueur_introuvable',
  'and nobody can challenge it');
select lives_ok($$ select public.bloquer_joueur((select b from ctx)) $$, 'A blocks B');
select lives_ok($$ select public.bloquer_joueur((select b from ctx)) $$, 'blocking twice changes nothing');
select ok((select b from ctx) not in (select tests_leq.voisins()), 'B leaves the city of the one who blocked him');
select throws_ok($$ select public.defier_joueur((select b from ctx), 'Un sujet') $$, 'P0002', 'joueur_introuvable',
  'and cannot be challenged by her');
select is((select count(*) from public.blocages), 1::bigint, 'A reads her own block');
select throws_ok($$ insert into public.blocages (bloqueur_id, bloque_id) values ((select a from ctx), (select c from ctx)) $$,
  '42501', null, 'a block is written through bloquer_joueur only');
select is((select count(*) from jsonb_array_elements(public.mes_blocages()) l
            where (l ->> 'id')::uuid = (select b from ctx) and l ->> 'prenom' is null and (l ->> 'adresse') is not null),
  1::bigint, 'her list of blocks names B by his address');
select throws_ok($$ select public.bloquer_joueur((select a from ctx)) $$, '42501', 'blocage_sur_soi', 'nobody blocks themselves');
select throws_ok($$ select public.bloquer_joueur(gen_random_uuid()) $$, 'P0002', 'joueur_introuvable', 'nor a player who does not exist');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select b from ctx), false, 'utilisateur');
select ok((select a from ctx) not in (select tests_leq.voisins()), 'A leaves the city of the one she blocked');
select is((select count(*) from public.blocages), 0::bigint, 'B never reads that he was blocked');
select throws_ok($$ select public.defier_joueur((select a from ctx), 'Un sujet') $$, 'P0002', 'joueur_introuvable',
  'and cannot challenge her either');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select lives_ok($$ select public.debloquer_joueur((select b from ctx)) $$, 'A lifts the block');
select ok((select b from ctx) in (select tests_leq.voisins()), 'B is back in her city');
reset role; select tests_leq.deconnecter();

-- defier_joueur refuses ---------------------------------------------------------------------------------
select tests_leq.connecter((select e from ctx), true, 'utilisateur');
select throws_ok($$ select public.defier_joueur((select a from ctx), 'Un sujet') $$, '42501', 'compte_requis',
  'a guest needs an account to challenge, as in the Arena');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select d from ctx), false, 'utilisateur');
select throws_ok($$ select public.defier_joueur((select a from ctx), 'Un sujet') $$, '42501', 'compte_suspendu',
  'a suspended account challenges nobody');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select throws_ok($$ select public.defier_joueur((select b from ctx), '   ') $$, '23514', 'sujet_requis', 'a duel needs a subject');
select throws_ok($$ select public.defier_joueur((select a from ctx), 'Un sujet') $$, '42501', 'duel_sur_soi', 'nobody challenges themselves');
select throws_ok($$ select public.defier_joueur((select d from ctx), 'Un sujet') $$, 'P0002', 'joueur_introuvable', 'nor a suspended player');
select throws_ok($$ select public.defier_joueur((select f from ctx), 'Un sujet') $$, 'P0002', 'joueur_introuvable', 'nor someone with no finished play');
reset role; select tests_leq.deconnecter();
update public.drapeaux set actif = false where cle = 'duels';
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select throws_ok($$ select public.defier_joueur((select b from ctx), 'Un sujet') $$, 'P0001', 'duels_eteints', 'not with duels off');
reset role; select tests_leq.deconnecter();
update public.drapeaux set actif = true where cle = 'duels';
update public.drapeaux set actif = false where cle = 'quartier';
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select throws_ok($$ select public.defier_joueur((select b from ctx), 'Un sujet') $$, 'P0001', 'quartier_eteint', 'not with quartier off');
reset role; select tests_leq.deconnecter();
update public.drapeaux set actif = true where cle = 'quartier';
-- The challenger must be reachable: G has no character, C hides hers.
select tests_leq.connecter((select g from ctx), false, 'utilisateur');
select throws_ok($$ select public.defier_joueur((select a from ctx), 'Un sujet') $$, 'P0001', 'hors_du_quartier',
  'someone with no house of their own challenges nobody');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select c from ctx), false, 'utilisateur');
select throws_ok($$ select public.defier_joueur((select a from ctx), 'Un sujet') $$, 'P0001', 'hors_du_quartier',
  'nor someone whose house is hidden');
reset role; select tests_leq.deconnecter();
-- What the sheet reads before offering « Défier » (migration 20261223140000_ma_maison).
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select is(public.ma_maison(), null, 'a player whose house stands lacks nothing');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select g from ctx), false, 'utilisateur');
select is(public.ma_maison(), 'personnage', 'without a character, the character is missing');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select c from ctx), false, 'utilisateur');
select is(public.ma_maison(), 'cachee', 'a hidden house is said hidden');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select f from ctx), false, 'utilisateur');
select is(public.ma_maison(), 'partie', 'a scene only ever left is no finished scene');
reset role; select tests_leq.deconnecter();

-- A duel from a house, end to end ---------------------------------------------------------------------
delete from public.jobs where type = 'notifier_duel';
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
create temp table duel as select * from public.defier_joueur((select b from ctx), '  Le silence est-il une réponse ?  ');
grant select on duel to authenticated;
select is((select invite_id from duel), (select b from ctx), 'the opponent is known from the start');
select is((select origine from duel), 'quartier', 'and the duel says where it comes from');
select is((select invite_prenom from duel), null, 'B hides his first name, so the duel carries none');
select is((select sujet from duel), 'Le silence est-il une réponse ?', 'the subject, trimmed');
select throws_ok($$ select public.defier_joueur((select b from ctx), 'Encore') $$, 'P0001', 'duel_en_cours',
  'one duel open between two people');
select is((public.voisins_ville() -> 0 ->> 'id')::uuid, (select b from ctx), 'the house with an open duel comes first');
select is((tests_leq.voisin((select b from ctx)) ->> 'duel_en_cours')::uuid, (select id from duel), 'and says which duel');
select is(tests_leq.duel_vu((select id from duel)) ->> 'role', 'inviteur', 'A reads the duel as the one who challenged');
select is(tests_leq.duel_vu((select id from duel)) ->> 'origine', 'quartier', 'from a house');
select is(tests_leq.duel_vu((select id from duel)) ->> 'jeton', null, 'with no link to share');
select is(tests_leq.duel_vu((select id from duel)) -> 'adversaire' ->> 'prenom', null, 'B named by his address, never his first name');
select is((tests_leq.duel_vu((select id from duel)) -> 'adversaire' ->> 'adresse')::integer,
          (select adresse from adresse_b), 'which is given');
select is((tests_leq.duel_vu((select id from duel)) -> 'adversaire' ->> 'id')::uuid, (select b from ctx), 'with B, to reach his house');
select is(tests_leq.duel_vu((select id from duel)) -> 'adversaire' ->> 'avatar', null, 'and no photo');
reset role; select tests_leq.deconnecter();
select is((select count(*) from public.jobs where type = 'notifier_duel' and charge ->> 'evenement' = 'defie'
            and (charge ->> 'duel_id')::uuid = (select id from duel) and (charge ->> 'acteur_id')::uuid = (select a from ctx)),
  1::bigint, 'the challenge queues its push, A as the actor');
select tests_leq.connecter((select b from ctx), false, 'utilisateur');
select is(tests_leq.duel_vu((select id from duel)) ->> 'role', 'invite', 'B finds the duel in his own list');
select is(tests_leq.duel_vu((select id from duel)) -> 'adversaire' ->> 'prenom', 'Alice', 'A shows her first name, so B reads it');
select is((tests_leq.duel_vu((select id from duel)) -> 'adversaire' ->> 'id')::uuid, (select a from ctx), 'with A, to reach her house');
select is((public.voisins_ville() -> 0 ->> 'id')::uuid, (select a from ctx), 'her house comes first in his city');
select throws_ok($$ select public.defier_joueur((select a from ctx), 'Retour') $$, 'P0001', 'duel_en_cours',
  'B cannot open a second duel with her either');
-- B answers in the app, as an invited person: a take on the duel, analysed, then published.
select lives_ok($$ insert into public.tentatives (id, utilisateur_id, type, duel_id, enregistre_le, fuseau_horaire, decalage_minutes, statut)
                   values ('bbbbbbbb-0000-4000-8000-000000000001', (select b from ctx), 'duel', (select id from duel),
                           now(), 'Europe/Paris', 60, 'envoyee') $$,
  'B records his answer from the app');
reset role; select tests_leq.deconnecter();
select tests_leq.analyser('bbbbbbbb-0000-4000-8000-000000000001', 21);
select tests_leq.connecter((select b from ctx), false, 'utilisateur');
select lives_ok($$ select public.publier_prise('bbbbbbbb-0000-4000-8000-000000000001') $$, 'and sends it');
select is((tests_leq.duel_vu((select id from duel)) -> 'moi' ->> 'a_parle')::boolean, true, 'his side has spoken');
reset role; select tests_leq.deconnecter();
select is((select count(*) from public.jobs where type = 'notifier_duel' and charge ->> 'evenement' = 'repondu'
            and (charge ->> 'duel_id')::uuid = (select id from duel)), 1::bigint, 'A is told B answered');
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select lives_ok($$ insert into public.tentatives (id, utilisateur_id, type, duel_id, enregistre_le, fuseau_horaire, decalage_minutes, statut)
                   values ('aaaaaaaa-0000-4000-8000-000000000001', (select a from ctx), 'duel', (select id from duel),
                           now(), 'Europe/Paris', 60, 'envoyee') $$,
  'A records hers');
reset role; select tests_leq.deconnecter();
select tests_leq.analyser('aaaaaaaa-0000-4000-8000-000000000001', 18);
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select lives_ok($$ select public.publier_prise('aaaaaaaa-0000-4000-8000-000000000001') $$, 'and sends it');
select is(tests_leq.duel_vu((select id from duel)) ->> 'verdict', 'invite', 'the second answer closes the duel, B wins');
select is((select j.sous_titre from public.mon_journal() j where j.genre = 'duel' and j.id = (select id from duel)), null,
  'A''s journal names B as her duel list does: no first name');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select b from ctx), false, 'utilisateur');
select is((select j.sous_titre from public.mon_journal() j where j.genre = 'duel' and j.id = (select id from duel)), 'Alice',
  'B''s journal names A');
reset role; select tests_leq.deconnecter();

-- A block ends the duel still open between the two -------------------------------------------------------
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
create temp table revanche as select * from public.defier_joueur((select b from ctx), 'La revanche');
grant select on revanche to authenticated;
-- A link duel too: a block closes the link as well.
create temp table lien as select * from public.creer_duel('Par le lien');
grant select on lien to authenticated;
select is((select origine from lien), 'lien', 'a duel by link says so');
select isnt(tests_leq.duel_vu((select id from lien)) ->> 'jeton', null, 'and keeps its link');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select b from ctx), false, 'utilisateur');
select lives_ok($$ select public.bloquer_joueur((select a from ctx)) $$, 'B blocks A');
select is(tests_leq.duel_vu((select id from revanche)) ->> 'statut', 'expire', 'their open duel ends');
select throws_ok($$ select public.rejoindre_duel((select jeton from lien)) $$, 'P0002', 'duel_introuvable',
  'and her link no longer opens for him');
select lives_ok($$ select public.debloquer_joueur((select a from ctx)) $$, 'B lifts it');
select lives_ok($$ select public.rejoindre_duel((select jeton from lien)) $$, 'and the link opens again');
reset role; select tests_leq.deconnecter();
select is((select count(*) from public.jobs where type = 'notifier_duel' and charge ->> 'evenement' = 'expire'
            and (charge ->> 'duel_id')::uuid = (select id from revanche)), 0::bigint, 'nobody is told about a block');

-- Reports -------------------------------------------------------------------------------------------------
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select lives_ok($$ select public.signaler_joueur((select b from ctx), 'nom', '  Son prénom insulte quelqu''un.  ') $$, 'A reports B');
select throws_ok($$ select public.signaler_joueur((select b from ctx), 'autre') $$, 'P0001', 'deja_signale',
  'one open report per author and target');
select throws_ok($$ select public.signaler_joueur((select a from ctx), 'autre') $$, '42501', 'signalement_sur_soi', 'nobody reports themselves');
select throws_ok($$ select public.signaler_joueur((select c from ctx), 'spam') $$, '23514', 'motif_inconnu', 'a reason from the list');
select throws_ok($$ select public.signaler_joueur((select c from ctx), 'autre', repeat('x', 501)) $$, '23514', 'detail_trop_long',
  'five hundred characters at most');
select throws_ok($$ select public.signaler_joueur(gen_random_uuid(), 'autre') $$, 'P0002', 'joueur_introuvable', 'a player who exists');
select is((select count(*) from public.signalements), 0::bigint, 'the author never reads reports');
select throws_ok($$ insert into public.signalements (auteur_id, cible_id, motif) values ((select a from ctx), (select c from ctx), 'autre') $$,
  '42501', null, 'a report is written through signaler_joueur only');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select e from ctx), true, 'utilisateur');
select lives_ok($$ select public.signaler_joueur((select a from ctx), 'harcelement') $$, 'a guest reports, with no account');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter('80000000-0000-4000-8000-000000000008', false, 'admin');
select is((select detail from public.signalements where cible_id = (select b from ctx)), 'Son prénom insulte quelqu''un.',
  'the admin reads it, trimmed');
select lives_ok($$ update public.signalements set statut = 'traite' where cible_id = (select b from ctx) $$, 'and closes it');
select is((select traite_par from public.signalements where cible_id = (select b from ctx)), '80000000-0000-4000-8000-000000000008'::uuid,
  'the database writes who closed it');
select isnt((select traite_le from public.signalements where cible_id = (select b from ctx)), null, 'and when');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select lives_ok($$ select public.signaler_joueur((select b from ctx), 'harcelement') $$, 'once closed, A may report B again');
reset role; select tests_leq.deconnecter();

-- A guest challenged from a house ----------------------------------------------------------------------------
delete from public.jobs where type = 'notifier_duel';
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
create temp table duel_e as select * from public.defier_joueur((select e from ctx), 'Faut-il tout dire ?');
grant select on duel_e to authenticated;
select is((select invite_id from duel_e), (select e from ctx), 'A challenges the guest from the house');
reset role; select tests_leq.deconnecter();
select is((select count(*) from public.jobs where type = 'notifier_duel' and charge ->> 'evenement' = 'defie'
            and (charge ->> 'duel_id')::uuid = (select id from duel_e)), 1::bigint, 'the guest is told');
select tests_leq.connecter((select e from ctx), true, 'utilisateur');
select is(tests_leq.duel_vu((select id from duel_e)) ->> 'role', 'invite', 'the guest finds the duel in the app');
select lives_ok($$ insert into public.tentatives (id, utilisateur_id, type, duel_id, enregistre_le, fuseau_horaire, decalage_minutes, statut)
                   values ('eeeeeeee-0000-4000-8000-000000000001', (select e from ctx), 'duel', (select id from duel_e),
                           now(), 'Europe/Paris', 60, 'envoyee') $$,
  'and records an answer');
reset role; select tests_leq.deconnecter();
select tests_leq.analyser('eeeeeeee-0000-4000-8000-000000000001', 18);
select tests_leq.connecter((select e from ctx), true, 'utilisateur');
select lives_ok($$ select public.publier_prise('eeeeeeee-0000-4000-8000-000000000001') $$, 'and sends it');
select is((tests_leq.duel_vu((select id from duel_e)) -> 'moi' ->> 'a_parle')::boolean, true, 'the guest''s side has spoken');
select lives_ok($$ select public.bloquer_joueur((select a from ctx)) $$, 'a guest blocks, with no account');
select is(tests_leq.duel_vu((select id from duel_e)) ->> 'statut', 'expire', 'which ends the duel between them');
select ok((select a from ctx) not in (select tests_leq.voisins()), 'and A leaves the guest''s city');
select is(jsonb_array_length(public.mes_blocages()), 1, 'the guest reads the block in Réglages');
select lives_ok($$ select public.debloquer_joueur((select a from ctx)) $$, 'and lifts it');
select ok((select a from ctx) in (select tests_leq.voisins()), 'A is back');
reset role; select tests_leq.deconnecter();

-- A few challenges waiting at a time ------------------------------------------------------------------------
select tests_leq.creer_utilisateur('70000000-0000-4000-8000-000000000007', 'h@quartier.leq', false);
select tests_leq.creer_utilisateur('60000000-0000-4000-8000-000000000006', 'i@quartier.leq', false);
update public.profils set personnage = (select perso from ctx)
 where id in ('70000000-0000-4000-8000-000000000007', '60000000-0000-4000-8000-000000000006');
select tests_leq.jouer('70000000-0000-4000-8000-000000000007', 'coq', 1, 'gagnee');
select tests_leq.jouer('60000000-0000-4000-8000-000000000006', 'coq', 1, 'gagnee');
-- The cap is one more than A's challenges still waiting, whatever the sections above left open.
update public.configuration set valeur = to_jsonb(1 + (select count(*) from public.duels d
   where d.inviteur_id = (select a from ctx) and d.origine = 'quartier' and d.statut = 'ouvert'
     and d.echeance > now()
     and not exists (select 1 from public.prises_publiques pp where pp.duel_id = d.id and pp.utilisateur_id = d.invite_id)))
 where cle = 'defis_quartier_en_attente_max';
select is((select type from public.configuration where cle = 'defis_quartier_en_attente_max'), 'nombre',
  'the cap is a number of the admin''s Configuration');
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
create temp table duel_h as select * from public.defier_joueur('70000000-0000-4000-8000-000000000007', 'Premier');
select throws_ok($$ select public.defier_joueur('60000000-0000-4000-8000-000000000006', 'Second') $$, 'P0001', 'trop_de_defis',
  'past the cap, the next challenge waits');
reset role; select tests_leq.deconnecter();
update public.duels set echeance = now() - interval '1 minute' where id = (select id from duel_h);
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select lives_ok($$ select public.defier_joueur('60000000-0000-4000-8000-000000000006', 'Second') $$,
  'a challenge past its deadline no longer counts');
reset role; select tests_leq.deconnecter();

-- The copy of a person's data ------------------------------------------------------------------------------
select tests_leq.connecter((select e from ctx), true, 'utilisateur');
select lives_ok($$ select public.bloquer_joueur((select d from ctx)) $$, 'the guest blocks D');
reset role; select tests_leq.deconnecter();
insert into public.demandes_export (utilisateur_id, email) values ((select e from ctx), 'e@quartier.leq');
select tests_leq.connecter('80000000-0000-4000-8000-000000000008', false, 'admin');
create temp table copie_e as select public.copie_donnees((select e from ctx)) as c;
reset role; select tests_leq.deconnecter();
select is(jsonb_array_length((select c from copie_e) -> 'blocages'), 1, 'the copy gives the block the person made');
select ok(not ((select c from copie_e) -> 'blocages' -> 0 ? 'bloque_id'), 'without the person blocked');
select is(jsonb_array_length((select c from copie_e) -> 'signalements_ecrits'), 1, 'and the report they wrote');
select is((select c from copie_e) -> 'signalements_ecrits' -> 0 ->> 'motif', 'harcelement', 'with its reason');
select ok(not ((select c from copie_e) -> 'signalements_ecrits' -> 0 ? 'cible_id'), 'without the person reported');

-- An account that goes ------------------------------------------------------------------------------------
-- The admin who closed a report leaves: the report stays, closed by nobody we can name.
delete from auth.users where id = '80000000-0000-4000-8000-000000000008';
select is((select count(*) from public.signalements where cible_id = (select b from ctx) and statut = 'traite' and traite_par is null),
  1::bigint, 'a closed report outlives the admin who closed it');
-- The author leaves: her reports stay for Rebecca, her blocks go with her.
delete from auth.users where id = (select a from ctx);
select is((select count(*) from public.signalements where cible_id = (select b from ctx) and auteur_id is null),
  2::bigint, 'a report outlives its author');
select is((select count(*) from public.blocages where (select a from ctx) in (bloqueur_id, bloque_id)), 0::bigint,
  'and no block outlives either side');

-- Who may call what ---------------------------------------------------------------------------------------
select ok(not has_function_privilege('anon', 'public.voisins_ville()', 'execute'), 'anon cannot list the houses');
select ok(has_function_privilege('authenticated', 'public.voisins_ville()', 'execute'), 'a signed-in person can');
select ok(not has_function_privilege('anon', 'public.defier_joueur(uuid, text)', 'execute'), 'anon challenges nobody');
select ok(not has_function_privilege('anon', 'public.ma_maison()', 'execute'), 'anon has no house to ask about');
select ok(has_function_privilege('authenticated', 'public.ma_maison()', 'execute'), 'a signed-in person asks about theirs');
select ok(not has_function_privilege('anon', 'public.signaler_joueur(uuid, text, text)', 'execute'), 'anon reports nobody');
select ok(not has_function_privilege('anon', 'public.bloquer_joueur(uuid)', 'execute'), 'anon blocks nobody');
select ok(not has_function_privilege('authenticated', 'public.voisins_de(uuid, uuid)', 'execute'), 'the rule itself is internal');
select ok(not has_function_privilege('authenticated', 'public.fiche_joueur(uuid)', 'execute'), 'and so is a player''s sheet');
select ok(not has_function_privilege('authenticated', 'public.inserer_duel(uuid, text, uuid, text, text)', 'execute'),
  'and the insert behind both kinds of duel');

select * from finish();
rollback;
