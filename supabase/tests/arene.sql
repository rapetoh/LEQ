-- pgTAP tests for migration 0010 (Arena and duels). One rolled-back transaction.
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
-- An analysed take of the given type, with a grid total, exactly as the worker leaves it: the
-- private object is gone and its column is null, the copy kept for the contest is the public one.
-- The fixture used to fill `chemin_audio` instead, which no longer exists by then, so every
-- assertion here passed over takes that would have been silent in the Arena.
create function tests_leq.prise_analysee(p_uid uuid, p_type text, p_duel uuid, p_note numeric)
returns uuid language plpgsql as $$
declare v_id uuid := gen_random_uuid();
begin
  insert into public.tentatives (id, utilisateur_id, type, duel_id, enregistre_le, fuseau_horaire,
                                 decalage_minutes, statut, chemin_audio, chemin_audio_public,
                                 audio_supprime_le)
  values (v_id, p_uid, p_type, p_duel, now(), 'Europe/Paris', 120, 'retour_disponible',
          null, p_uid::text || '/' || v_id::text || '.m4a', now());
  insert into public.evaluations (tentative_id, note_totale) values (v_id, p_note);
  return v_id;
end; $$;

select tests_leq.creer_utilisateur('11111111-1111-4111-8111-111111111111', 'a@test.leq', false);
select tests_leq.creer_utilisateur('22222222-2222-4222-8222-222222222222', 'b@test.leq', false);
select tests_leq.creer_utilisateur('33333333-3333-4333-8333-333333333333', 'c@test.leq', false);
select tests_leq.creer_utilisateur('44444444-4444-4444-8444-444444444444', 'admin@test.leq', false);
select tests_leq.creer_utilisateur('55555555-5555-4555-8555-555555555555', 'anon@test.leq', true);
update public.profils set role = 'admin' where id = '44444444-4444-4444-8444-444444444444';
update public.profils set prenom = 'Camille', publier_sous_prenom = true
 where id = '11111111-1111-4111-8111-111111111111';
insert into public.configuration (cle, type, valeur, description)
values ('duree_sujet_arene_jours', 'nombre', '7', 'x'), ('points_par_vote', 'nombre', '5', 'x'),
       ('duree_duel_heures', 'nombre', '48', 'x'), ('plafond_duree_duel_gratuit_s', 'nombre', '90', 'x')
on conflict (cle) do nothing;
-- The suite owns this bank: the project holds real rows whose `ordre` would collide with
-- the fixtures, and whose presence would change what the rotation answers. Rolled back
-- with everything else.
delete from public.prises_publiques where sujet_id is not null;
delete from public.sujets_arene;
insert into public.sujets_arene (cle, texte, ordre) values
  ('sujet_un', 'Faut-il dire la vérité à tout prix ?', 1),
  ('sujet_deux', 'Le talent existe-t-il ?', 2)
on conflict (cle) do nothing;
create temp table ctx as select
  '11111111-1111-4111-8111-111111111111'::uuid as a,
  '22222222-2222-4222-8222-222222222222'::uuid as b,
  '33333333-3333-4333-8333-333333333333'::uuid as c;
grant select on ctx to authenticated;

-- RLS is on everywhere ----------------------------------------------------------------------------
select ok((select relrowsecurity from pg_class where oid = 'public.sujets_arene'::regclass), 'RLS on sujets_arene');
select ok((select relrowsecurity from pg_class where oid = 'public.prises_publiques'::regclass), 'RLS on prises_publiques');
select ok((select relrowsecurity from pg_class where oid = 'public.votes'::regclass), 'RLS on votes');
select ok((select relrowsecurity from pg_class where oid = 'public.duels'::regclass), 'RLS on duels');
select ok((select relrowsecurity from pg_class where oid = 'public.impressions'::regclass), 'RLS on impressions');
select ok((select relrowsecurity from pg_class where oid = 'public.moderations'::regclass), 'RLS on moderations');

-- the rotation activates one subject at a time ----------------------------------------------------
select is((select id from public.sujet_arene_actif()), null, 'no subject before the first rotation');
select is((select cle from public.sujets_arene where id = ((public.roter_sujet_arene()) ->> 'actif')::uuid), 'sujet_un', 'the first subject is activated');
select is(((public.roter_sujet_arene()) ->> 'ferme'), null, 'a rotation inside the week closes nothing');
select is((select cle from public.sujets_arene where id = ((public.roter_sujet_arene()) ->> 'actif')::uuid), 'sujet_un', 'a rotation inside the week changes nothing');
select is((select count(*) from public.sujets_arene where actif_le is not null), 1::bigint, 'exactly one activated');
create temp table sujet as select id from public.sujet_arene_actif();
grant select on sujet to authenticated;

-- publishing is a deliberate gesture, and only for an analysed take ---------------------------------
select tests_leq.connecter('11111111-1111-4111-8111-111111111111', false, 'utilisateur');
select throws_ok($$ select public.publier_prise(gen_random_uuid()) $$, 'P0002', 'tentative_introuvable', 'nothing to publish');
reset role; select tests_leq.deconnecter();
create temp table prises as select
  tests_leq.prise_analysee((select a from ctx), 'arene', null, 20) as ta,
  tests_leq.prise_analysee((select b from ctx), 'arene', null, 18) as tb,
  tests_leq.prise_analysee((select c from ctx), 'arene', null, 25) as tc;
grant select on prises to authenticated;
-- A take whose public copy never arrived is refused rather than published mute.
create temp table muette as select tests_leq.prise_analysee((select a from ctx), 'arene', null, 12) as t;
grant select on muette to authenticated;
update public.tentatives set chemin_audio_public = null where id = (select t from muette);
select tests_leq.connecter('11111111-1111-4111-8111-111111111111', false, 'utilisateur');

select throws_ok($$ select public.publier_prise((select t from muette)) $$, 'P0001', 'analyse_incomplete',
  'a take with no audio to play is refused instead of published silent');

select lives_ok($$ select public.publier_prise((select ta from prises)) $$, 'A publishes a take');
-- The Arena asks people to compare two voices. A published take with no audio is a silent card.
select isnt((select chemin_audio from public.prises_publiques where tentative_id = (select ta from prises)), null,
  'and the published take can actually be heard');
select is((select public.publier_prise((select ta from prises))), (select id from public.prises_publiques where tentative_id = (select ta from prises)), 'publishing twice answers the same take');
reset role; select tests_leq.deconnecter();
-- One passage per person per subject: a second analysed take on the same subject is refused,
-- with a name the app can turn into a sentence, and the ranking never holds two entries for one voice.
create temp table seconde as select tests_leq.prise_analysee((select a from ctx), 'arene', null, 21) as t;
grant select on seconde to authenticated;
select tests_leq.connecter('11111111-1111-4111-8111-111111111111', false, 'utilisateur');
select throws_ok($$ select public.publier_prise((select t from seconde)) $$, 'P0001', 'deja_publie',
  'a second take on the same subject is refused');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter('22222222-2222-4222-8222-222222222222', false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select tb from prises)) $$, 'B publishes a take');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter('33333333-3333-4333-8333-333333333333', false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select tc from prises)) $$, 'C publishes a take');
reset role; select tests_leq.deconnecter();
select is((select count(*) from public.prises_publiques where sujet_id is not null), 3::bigint, 'three public takes');

-- an anonymous account publishes nothing in the Arena (it would be ranked) --------------------------
select tests_leq.connecter('55555555-5555-4555-8555-555555555555', true, 'utilisateur');
select throws_ok(
  $$ insert into public.tentatives (id, utilisateur_id, type, enregistre_le, fuseau_horaire, decalage_minutes, statut)
     values (gen_random_uuid(), '55555555-5555-4555-8555-555555555555', 'arene', now(), 'Europe/Paris', 120, 'envoyee') $$,
  '42501', null, 'an anonymous account cannot even record for the Arena');
reset role; select tests_leq.deconnecter();
-- and the function guards the Arena too, whatever the row came from
create temp table prise_anon as select
  tests_leq.prise_analysee('55555555-5555-4555-8555-555555555555', 'arene', null, 15) as t;
grant select on prise_anon to authenticated;
select tests_leq.connecter('55555555-5555-4555-8555-555555555555', true, 'utilisateur');
select throws_ok($$ select public.publier_prise((select t from prise_anon)) $$, '42501', 'compte_requis', 'an anonymous account cannot publish in the Arena');
reset role; select tests_leq.deconnecter();

-- takes stay hidden until you have spoken; a take nothing flagged is live the moment it is sent ---
select tests_leq.creer_utilisateur('66666666-6666-4666-8666-666666666666', 'd@test.leq', false);
select tests_leq.connecter('66666666-6666-4666-8666-666666666666', false, 'utilisateur');
select is((select count(*) from public.prises_publiques), 0::bigint, 'D has not spoken: sees nothing');
select is((select (public.paire_a_voter()) ->> 'raison'), 'parle_d_abord', 'and is asked to speak first');
reset role; select tests_leq.deconnecter();
select is((select count(*) from public.prises_publiques where statut = 'publiee' and sujet_id is not null), 3::bigint,
  'the three takes are live on send: nothing screened them, nobody had to approve them');
select tests_leq.connecter('11111111-1111-4111-8111-111111111111', false, 'utilisateur');
select is((select count(*) from public.prises_publiques), 3::bigint, 'A has spoken and sees the three');

-- voting by pairs ------------------------------------------------------------------------------------
select is((select (public.paire_a_voter()) ->> 'raison'), 'ok', 'A gets a pair');
select is((select count(*) from public.impressions where votant_id = (select a from ctx)), 2::bigint, 'the two takes shown are recorded');
-- One call only: each call draws its own pair.
create temp table paire_brute as select public.paire_a_voter() as j;
create temp table paire as select (j #>> '{a,id}')::uuid as g, (j #>> '{b,id}')::uuid as p from paire_brute;
select lives_ok($$ select public.voter((select g from paire), (select p from paire)) $$, 'A votes');
select is((select votes_recus from public.prises_publiques where id = (select g from paire)), 1, 'the winner gains a vote');
select is((select count(*) from public.mouvements_points where utilisateur_id = (select a from ctx) and motif = 'vote'), 1::bigint, 'voting earns points');
select throws_ok($$ select public.voter((select g from paire), (select p from paire)) $$, 'P0001', 'deja_vote', 'the same pair is voted once');
select throws_ok($$ select public.voter((select id from public.prises_publiques where utilisateur_id = (select a from ctx)), (select g from paire)) $$, '42501', 'vote_sur_soi', 'nobody votes on their own take');
select is((select (public.paire_a_voter()) ->> 'raison'), 'rien_a_comparer', 'with three takes and one pair voted, nothing is left for A');
select is((select jsonb_array_length((public.classement_arene()) -> 'classement')), 3, 'the ranking lists the three');
select is(
  (select l ->> 'nom' from jsonb_array_elements((public.classement_arene()) -> 'classement') l
    where (l ->> 'moi')::boolean),
  'Camille', 'a first name shows when the person opted in');
select isnt(
  (select l ->> 'nom' from jsonb_array_elements((public.classement_arene()) -> 'classement') l
    where not (l ->> 'moi')::boolean limit 1),
  'Camille', 'the others are not named');
-- « Voix 2 » beside « 2 voix » was the same word for a passage and for a vote (2026-09-18).
-- A line that has no name says so: « Anonyme N », and « passage » keeps its one meaning, the
-- recording itself.
select ok(
  (select bool_and((l ->> 'nom') like 'Anonyme %')
     from jsonb_array_elements((public.classement_arene()) -> 'classement') l
    where not (l ->> 'moi')::boolean),
  'a line with no name reads « Anonyme N »');
-- The number is the order of arrival, not the place: it must still name the same voice when the
-- votes move, or a person cannot tell the passage they have heard from one they have not.
select is(
  (select l ->> 'nom' from jsonb_array_elements((public.classement_arene()) -> 'classement') l
    where (l ->> 'prise_id')::uuid
          = (select id from public.prises_publiques where tentative_id = (select tb from prises))),
  'Anonyme 2',
  'the second voice to have spoken keeps its own number, whatever place the votes give it');
select ok(
  (select count(*) = 0 from jsonb_array_elements((public.classement_arene()) -> 'classement') l
    where (l ->> 'nom') like 'Voix %' or (l ->> 'nom') like 'Passage %'),
  'and never « Voix N », which is what a vote is called, nor a name made of the word passage');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter('22222222-2222-4222-8222-222222222222', false, 'utilisateur');
select is((select count(*) from public.votes), 0::bigint, 'B does not read A''s vote');
reset role; select tests_leq.deconnecter();

-- the closing of a week deletes the audio and keeps the ranking ---------------------------------------
update public.sujets_arene set actif_le = now() - interval '8 days' where id = (select id from sujet);
create temp table rotation as select public.roter_sujet_arene() as r;
grant select on rotation to authenticated;
select is((select cle from public.sujets_arene where id = ((select r from rotation) ->> 'actif')::uuid), 'sujet_deux', 'the next subject takes the place');
select is(((select r from rotation) ->> 'ferme')::uuid, (select id from sujet), 'the rotation says which week it closed');
select isnt((select ferme_le from public.sujets_arene where id = (select id from sujet)), null, 'the week is closed');
select is((select count(*) from public.prises_publiques where sujet_id = (select id from sujet) and date_suppression is null), 0::bigint, 'every take of the closed week is marked for deletion');
select is((select count(*) from public.prises_publiques where sujet_id = (select id from sujet)), 3::bigint, 'the rows stay: the ranking is not lost');

-- C8 · the podium of the week that closed ---------------------------------------------------------
select ok(public.reserver_resultat_arene((select id from sujet)), 'the result notification is claimed once');
select ok(not public.reserver_resultat_arene((select id from sujet)), 'a retry never notifies the same week twice');
select isnt((select resultat_notifie_le from public.sujets_arene where id = (select id from sujet)), null, 'the claim is stamped on the row');
select tests_leq.connecter('11111111-1111-4111-8111-111111111111', false, 'utilisateur');
select is((select id from public.dernier_sujet_arene_clos()), (select id from sujet), 'the last closed week is the one that just ended');
select is((select count(*) from public.sujets_arene where id = (select id from sujet)), 1::bigint, 'a closed week stays readable, so its podium has a subject');
select is(jsonb_array_length((public.classement_arene((select id from sujet))) -> 'classement'), 3, 'the ranking of a closed week is still readable');
reset role; select tests_leq.deconnecter();

-- duels ------------------------------------------------------------------------------------------------
select tests_leq.connecter('11111111-1111-4111-8111-111111111111', false, 'utilisateur');
select throws_ok($$ select public.creer_duel('  ') $$, '23514', 'sujet_requis', 'a duel needs a subject');
create temp table duel as select * from public.creer_duel('Le talent existe-t-il ?');
grant select on duel to authenticated;
select is((select length(jeton) from duel), 32, 'the invitation token is 32 characters');
select is((select duree_max_s from duel), 90, 'the free cap applies');
select throws_ok($$ select public.rejoindre_duel((select jeton from duel)) $$, '42501', 'duel_sur_soi', 'nobody duels themselves');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter('22222222-2222-4222-8222-222222222222', false, 'utilisateur');
select is((select (public.lire_duel_par_jeton((select jeton from duel))) ->> 'sujet'), 'Le talent existe-t-il ?', 'the invitee reads the subject before recording');
select lives_ok($$ select public.rejoindre_duel((select jeton from duel)) $$, 'B joins the duel');
reset role; select tests_leq.deconnecter();
select is(public.cloturer_duel((select id from duel)), null, 'nothing closes while the deadline holds and takes are missing');
create temp table duelprises as select
  tests_leq.prise_analysee((select a from ctx), 'duel', (select id from duel), 22) as ta,
  tests_leq.prise_analysee((select b from ctx), 'duel', (select id from duel), 26) as tb;
grant select on duelprises to authenticated;
select tests_leq.connecter('11111111-1111-4111-8111-111111111111', false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select ta from duelprises)) $$, 'A answers the duel');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter('22222222-2222-4222-8222-222222222222', false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select tb from duelprises)) $$, 'B answers the duel');
reset role; select tests_leq.deconnecter();
-- The second answer closes the duel on the spot (2026-09-18); the cron's call finds it closed.
select is((select verdict from public.duels where id = (select id from duel)), 'invite', 'the higher grid total wins, and the app says the verdict is automatic');
select is((select juge from public.duels where id = (select id from duel)), 'grille', 'the duel records that the grid decided');
select is(public.cloturer_duel((select id from duel)), null, 'a closed duel is not closed twice');
-- Two people who both spoke are never told that nobody answered. Deciding presence on the grid
-- total did exactly that on a project where no grid is published: both notes null, both read as
-- silence, and at the deadline the duel expired over two takes that were sitting right there.
select tests_leq.connecter('11111111-1111-4111-8111-111111111111', false, 'utilisateur');
create temp table duel_sans_note as select * from public.creer_duel('Sans note');
grant select on duel_sans_note to authenticated;
reset role; select tests_leq.deconnecter();
update public.duels set invite_id = '22222222-2222-4222-8222-222222222222',
                        echeance = now() - interval '1 hour'
 where id = (select id from duel_sans_note);
create temp table prises_sans_note as select
  tests_leq.prise_analysee((select a from ctx), 'duel', (select id from duel_sans_note), 20) as ta,
  tests_leq.prise_analysee((select b from ctx), 'duel', (select id from duel_sans_note), 18) as tb;
grant select on prises_sans_note to authenticated;
update public.evaluations set note_totale = null
 where tentative_id in ((select ta from prises_sans_note), (select tb from prises_sans_note));
select tests_leq.connecter('11111111-1111-4111-8111-111111111111', false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select ta from prises_sans_note)) $$, 'A answers a duel nothing can score');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter('22222222-2222-4222-8222-222222222222', false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select tb from prises_sans_note)) $$, 'and B answers it too');
reset role; select tests_leq.deconnecter();
select is((select verdict from public.duels where id = (select id from duel_sans_note)), 'sans_verdict',
  'the duel closes saying the analysis could not separate them');
select is((select statut from public.duels where id = (select id from duel_sans_note)), 'clos',
  'closed, and not expired: nobody stayed silent');
select is((select juge from public.duels where id = (select id from duel_sans_note)), null,
  'nobody decided a duel without a verdict');

-- No grid, and the analysis' own scores decide (2026-12-27): a duel ends with a winner. A grid
-- total on one side only is never compared with an analysis score on the other.
select tests_leq.connecter('11111111-1111-4111-8111-111111111111', false, 'utilisateur');
create temp table duel_analyse as select * from public.creer_duel('Sans grille');
grant select on duel_analyse to authenticated;
reset role; select tests_leq.deconnecter();
update public.duels set invite_id = '22222222-2222-4222-8222-222222222222'
 where id = (select id from duel_analyse);
create temp table prises_analyse as select
  tests_leq.prise_analysee((select a from ctx), 'duel', (select id from duel_analyse), 24) as ta,
  tests_leq.prise_analysee((select b from ctx), 'duel', (select id from duel_analyse), null) as tb;
grant select on prises_analyse to authenticated;
update public.evaluations set note_modele = 58 where tentative_id = (select ta from prises_analyse);
update public.evaluations set note_modele = 71 where tentative_id = (select tb from prises_analyse);
select tests_leq.connecter('11111111-1111-4111-8111-111111111111', false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select ta from prises_analyse)) $$, 'A answers a duel with no grid');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter('22222222-2222-4222-8222-222222222222', false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select tb from prises_analyse)) $$, 'and B answers it too');
reset role; select tests_leq.deconnecter();
select is((select verdict from public.duels where id = (select id from duel_analyse)), 'invite',
  'the higher score of the analysis wins, even though A alone had a grid total');
select is((select juge from public.duels where id = (select id from duel_analyse)), 'analyse',
  'and the duel records that the analysis decided, not the grid');
select is((select count(*) from public.prises_publiques where duel_id = (select id from duel) and date_suppression is null), 0::bigint, 'the duel audio is marked for deletion at closing');
-- an invitee without the app answers by the link, as an anonymous principal (chapter 11) ------------
select tests_leq.connecter('11111111-1111-4111-8111-111111111111', false, 'utilisateur');
create temp table duel_anon as select * from public.creer_duel('Sans application');
grant select on duel_anon to authenticated;
reset role; select tests_leq.deconnecter();
select tests_leq.connecter('55555555-5555-4555-8555-555555555555', true, 'utilisateur');
select is((select (public.lire_duel_par_jeton((select jeton from duel_anon))) ->> 'sujet'), 'Sans application', 'the anonymous invitee reads the subject');
-- Someone answering by the link has no account. Without a name the inviter was told they had been
-- answered by nobody, and there was no way to reach whoever had spoken.
select throws_ok($$ select public.rejoindre_duel((select jeton from duel_anon)) $$, '23514', 'prenom_requis',
  'answering without a name is refused');
select throws_ok($$ select public.rejoindre_duel((select jeton from duel_anon), 'Camille', 'pas-une-adresse') $$,
  '23514', 'email_requis', 'and so is an address that is not one');
select lives_ok($$ select public.rejoindre_duel((select jeton from duel_anon), 'Camille', 'Camille@Test.LEQ ') $$,
  'the anonymous invitee joins, and says who they are');
select is((select invite_prenom from public.duels where jeton = (select jeton from duel_anon)), 'Camille',
  'the duel carries the name');
select is((select invite_email from public.duels where jeton = (select jeton from duel_anon)), 'camille@test.leq',
  'and the address, trimmed and in lower case');
select is((select prenom from public.profils where id = '55555555-5555-4555-8555-555555555555'), 'Camille',
  'the name becomes their profile''s, so the duel names them');
select lives_ok(
  $$ insert into public.tentatives (id, utilisateur_id, type, duel_id, enregistre_le, fuseau_horaire, decalage_minutes, statut)
     values ('dddddddd-0000-4000-8000-000000000001', '55555555-5555-4555-8555-555555555555', 'duel',
             (select id from duel_anon), now(), 'Europe/Paris', 120, 'envoyee') $$,
  'the anonymous invitee records a duel take');
reset role; select tests_leq.deconnecter();
-- As the worker leaves it: the private object is gone, the copy for the contest is kept.
update public.tentatives
   set statut = 'retour_disponible', chemin_audio = null, audio_supprime_le = now(),
       chemin_audio_public = '55555555-5555-4555-8555-555555555555/dddddddd.m4a'
 where id = 'dddddddd-0000-4000-8000-000000000001';
insert into public.evaluations (tentative_id, note_totale) values ('dddddddd-0000-4000-8000-000000000001', 19);
select tests_leq.connecter('55555555-5555-4555-8555-555555555555', true, 'utilisateur');
select lives_ok($$ select public.publier_prise('dddddddd-0000-4000-8000-000000000001') $$, 'and publishes it, without an account');
reset role; select tests_leq.deconnecter();

-- a duel with one take only expires without verdict
select tests_leq.connecter('11111111-1111-4111-8111-111111111111', false, 'utilisateur');
create temp table duel2 as select * from public.creer_duel('Un seul parle');
grant select on duel2 to authenticated;
reset role; select tests_leq.deconnecter();
update public.duels set echeance = now() - interval '1 hour' where id = (select id from duel2);
select is(public.cloturer_duel((select id from duel2)), 'expire', 'with one take only the duel expires without verdict');
select is((select verdict from public.duels where id = (select id from duel2)), null, 'and no verdict is written');

-- moderation ---------------------------------------------------------------------------------------------
select tests_leq.connecter('22222222-2222-4222-8222-222222222222', false, 'utilisateur');
select throws_ok($$ select public.moderer_prise((select id from public.prises_publiques limit 1), 'retiree', 'x') $$, '42501', null, 'a person moderates nothing');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter('44444444-4444-4444-8444-444444444444', false, 'admin');
select lives_ok($$ select public.moderer_prise((select id from public.prises_publiques where utilisateur_id = (select c from ctx) limit 1), 'retiree', 'Harcèlement') $$, 'the admin withdraws a take');
select is((select statut from public.prises_publiques where utilisateur_id = (select c from ctx) limit 1), 'retiree', 'the take is withdrawn');
select is((select count(*) from public.moderations), 1::bigint, 'the decision is logged');
reset role; select tests_leq.deconnecter();

-- the guards the review asked for -----------------------------------------------------------------
select tests_leq.connecter('11111111-1111-4111-8111-111111111111', false, 'utilisateur');
select throws_ok($$ select public.creer_duel('Un sujet') $$, 'P0001', 'duels_eteints',
  'no duel is created while the feature is not open, whatever the interface shows')
  from (select 1) x where not public.drapeau_actif('duels');
reset role; select tests_leq.deconnecter();

-- One take per person per week: a duel already had its unique index, the Arena had none, so one
-- person could hold three places on the podium and be offered against themselves to a voter.
select ok(
  exists (select 1 from pg_indexes
           where schemaname = 'public' and indexname = 'prises_publiques_une_par_semaine_idx'),
  'one published take per person per week');

-- The ranking must survive tidying up a subject: it used to cascade away with every vote under it.
select is(
  (select confdeltype from pg_constraint
    where conname = 'prises_publiques_sujet_id_fkey'),
  'r'::"char",
  'deleting a subject is restricted, so a week''s ranking cannot be erased');

-- programmer une semaine ------------------------------------------------------------------------
-- Rebecca writes her subjects in batches and wants to give them a date. The rotation took the
-- next one in order, whatever she had planned.
delete from public.prises_publiques where sujet_id is not null;
delete from public.votes;
update public.sujets_arene set actif_le = null, ferme_le = null, prevu_le = null;
-- Orders below every seeded subject, so the assertion is about the rule and not about what the
-- bank happens to hold.
insert into public.sujets_arene (cle, texte, ordre, prevu_le, provisoire) values
  ('sujet_ordre', 'Celui qui suit l''ordre.', -3, null, true),
  ('sujet_date', 'Celui dont le jour est venu.', 99, current_date, true),
  ('sujet_plus_tard', 'Celui de la semaine prochaine.', -2, current_date + 7, true);
select is((select cle from public.sujets_arene
            where id = ((public.roter_sujet_arene()) ->> 'actif')::uuid),
  'sujet_date', 'a subject whose day has come goes first, whatever its order');
update public.sujets_arene set actif_le = now() - interval '30 days' where cle = 'sujet_date';
select is((select cle from public.sujets_arene
            where id = ((public.roter_sujet_arene()) ->> 'actif')::uuid),
  'sujet_ordre', 'and the ones with no date keep following the order');

-- ce qui s'est passé dans une semaine ------------------------------------------------------------
select tests_leq.connecter('44444444-4444-4444-8444-444444444444', false, 'admin');
select is(((public.resume_sujet_arene((select id from public.sujets_arene where cle = 'sujet_ordre'))) ->> 'votants')::int,
  0, 'a week nobody voted in says so');
select is(jsonb_array_length((public.resume_sujet_arene((select id from public.sujets_arene where cle = 'sujet_ordre'))) -> 'prises'),
  0, 'and lists no take');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter('11111111-1111-4111-8111-111111111111', false, 'utilisateur');
select throws_ok($$ select public.resume_sujet_arene((select id from public.sujets_arene where cle = 'sujet_ordre')) $$,
  '42501', 'admin only', 'and nobody but the admin reads it');
reset role; select tests_leq.deconnecter();

-- six écoutes par jour, et la parole reste libre ---------------------------------------------------
-- Rebecca asked for six after imagining herself listening to twelve takes on one question. She
-- was solving a listening problem, and said in the same breath what she wanted for speaking:
-- « il ne faut pas qu'il y ait de la hiérarchie, liberté pour tous ».
delete from public.impressions;
delete from public.votes;
delete from public.prises_publiques where sujet_id is not null;
update public.sujets_arene set actif_le = null, ferme_le = null;
update public.sujets_arene set actif_le = now() where cle = 'sujet_un';
update public.configuration set valeur = '2'::jsonb where cle = 'prises_ecoutees_par_jour';

-- Three people speak on the week's subject: nothing caps who may record.
create temp table voix as select
  tests_leq.prise_analysee((select a from ctx), 'arene', null, 20) as ta,
  tests_leq.prise_analysee((select b from ctx), 'arene', null, 18) as tb,
  tests_leq.prise_analysee((select c from ctx), 'arene', null, 25) as tc;
grant select on voix to authenticated;
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select ta from voix)) $$, 'A speaks');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select b from ctx), false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select tb from voix)) $$, 'B speaks too');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select c from ctx), false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select tc from voix)) $$, 'and C, with nobody turned away');
reset role; select tests_leq.deconnecter();
update public.prises_publiques set statut = 'publiee' where sujet_id is not null;

select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select is((public.paire_a_voter()) ->> 'raison', 'ok', 'A is offered a pair to compare');
reset role; select tests_leq.deconnecter();
-- Two takes heard is the limit here, so the next call stops rather than proposing a third voice.
-- Impressions are written by the vote path, never by a person, so this goes in without the role.
insert into public.impressions (votant_id, prise_id)
select (select a from ctx), id from public.prises_publiques where utilisateur_id <> (select a from ctx)
on conflict do nothing;
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select is((public.paire_a_voter()) ->> 'raison', 'assez_ecoute',
  'past the limit the Arena says the listening is done for today');
reset role; select tests_leq.deconnecter();
update public.configuration set valeur = '6'::jsonb where cle = 'prises_ecoutees_par_jour';

-- the filter, and Rebecca's review (2026-09-17) ------------------------------------------------------
-- A take the screening flagged waits for Rebecca instead of going live; the person and the admins
-- are told through the jobs table; Rebecca reads that take's transcript and decides; either
-- decision tells the person. A take nothing flagged is live at once, checked above.
delete from public.jobs where type = 'notifier_moderation';
create temp table signalee as select tests_leq.prise_analysee('66666666-6666-4666-8666-666666666666', 'arene', null, 19) as t;
grant select on signalee to authenticated;
insert into public.analyses (tentative_id, version_schema, mesures, transcription, fournisseur_transcription, moderation)
values ((select t from signalee), 1, '{}'::jsonb, '{"texte": "un texte que le filtre a relevé", "mots": []}'::jsonb, 'test',
        '{"version": 1, "signalee": true, "categories": ["harcelement"], "fournisseur": "test", "evalue_le": "2026-09-17T00:00:00Z"}'::jsonb);
select tests_leq.connecter('66666666-6666-4666-8666-666666666666', false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select t from signalee)) $$, 'D publishes a take the filter flagged');
select is((select statut from public.prises_publiques where tentative_id = (select t from signalee)), 'signalee',
  'it waits for Rebecca instead of going live');
select is((select count(*) from public.prises_publiques where tentative_id = (select t from signalee)), 1::bigint,
  'D still sees their own take');
select throws_ok($$ select public.lire_prise_a_relire((select id from public.prises_publiques where tentative_id = (select t from signalee))) $$,
  '42501', null, 'a person reads no transcript through the review function');
reset role; select tests_leq.deconnecter();
select is((select count(*) from public.jobs where type = 'notifier_moderation' and charge ->> 'evenement' = 'signalee'), 1::bigint,
  'the flag queues one notification job, for the person and the admins');
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select is((select count(*) from public.prises_publiques where tentative_id = (select t from signalee)), 0::bigint,
  'nobody else sees a flagged take');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter('44444444-4444-4444-8444-444444444444', false, 'admin');
select is((public.lire_prise_a_relire((select id from public.prises_publiques where tentative_id = (select t from signalee)))) ->> 'texte',
  'un texte que le filtre a relevé', 'the admin reads the transcript of that take');
select is(((public.lire_prise_a_relire((select id from public.prises_publiques where tentative_id = (select t from signalee)))) -> 'moderation' ->> 'signalee')::boolean,
  true, 'and the verdict that flagged it');
select lives_ok($$ select public.moderer_prise((select id from public.prises_publiques where tentative_id = (select t from signalee)), 'publiee') $$,
  'Rebecca publishes it');
select is((select statut from public.prises_publiques where tentative_id = (select t from signalee)), 'publiee', 'and it is live');
reset role; select tests_leq.deconnecter();
select is((select count(*) from public.jobs where type = 'notifier_moderation' and charge ->> 'evenement' = 'publiee'), 1::bigint,
  'the decision queues the notification to the person');
select is((select column_default from information_schema.columns where table_schema = 'public' and table_name = 'prises_publiques' and column_name = 'statut'),
  $$'publiee'::text$$, 'the default status is live');
delete from public.prises_publiques where tentative_id = (select t from signalee);

-- the picture on the ranking (2026-09-17) ------------------------------------------------------------
-- A picture is shown exactly where the name is shown: with the opt-in of G3, or on one's own line.
update public.profils set avatar_chemin = (select a from ctx)::text || '/1.jpg', prenom = 'Alice', publier_sous_prenom = true where id = (select a from ctx);
update public.profils set avatar_chemin = (select b from ctx)::text || '/1.jpg', prenom = 'Bob', publier_sous_prenom = false where id = (select b from ctx);
select tests_leq.connecter((select c from ctx), false, 'utilisateur');
select is((select l ->> 'avatar' from jsonb_array_elements((public.classement_arene()) -> 'classement') l where (l ->> 'nom') = 'Alice'),
  (select a from ctx)::text || '/1.jpg', 'an opted-in name carries its picture');
select is((select count(*) from jsonb_array_elements((public.classement_arene()) -> 'classement') l where (l ->> 'nom') like 'Voix %' and l ->> 'avatar' is not null),
  0::bigint, 'a pseudonym carries no picture');
select is((select (l ->> 'pseudonyme')::boolean from jsonb_array_elements((public.classement_arene()) -> 'classement') l where (l ->> 'nom') = 'Alice'),
  false, 'and says it is a real name');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select b from ctx), false, 'utilisateur');
select is((select l ->> 'nom' from jsonb_array_elements((public.classement_arene()) -> 'classement') l where (l ->> 'moi')::boolean),
  'Bob', 'a person reads their own first name on their own line whatever their opt-in');
select is((select l ->> 'avatar' from jsonb_array_elements((public.classement_arene()) -> 'classement') l where (l ->> 'moi')::boolean),
  (select b from ctx)::text || '/1.jpg', 'and their own picture');
reset role; select tests_leq.deconnecter();
select is((select public from storage.buckets where id = 'avatars'), true, 'the avatars bucket is public');

-- l'Arène s'écoute, et le duel se lit (2026-09-18) ---------------------------------------------------
-- Roch, with two voices in the Arena, could hear neither the other one nor vote: a pair needs two
-- other takes. The ranking now carries what the caller may hear, the pair function says how many
-- others there are, a person withdraws their own passage, and a duel says who is on the other
-- side, who has spoken, and tells both sides at every step.
delete from public.impressions;
delete from public.votes;
delete from public.jobs where type = 'notifier_duel';
delete from public.prises_publiques where sujet_id is not null;
update public.sujets_arene set actif_le = null, ferme_le = null;
update public.sujets_arene set actif_le = now() where cle = 'sujet_un';
create temp table deux_voix as select
  tests_leq.prise_analysee((select a from ctx), 'arene', null, 20) as ta,
  tests_leq.prise_analysee((select b from ctx), 'arene', null, 18) as tb,
  tests_leq.prise_analysee((select a from ctx), 'arene', null, 21) as ta2;
grant select on deux_voix to authenticated;
update public.tentatives set duree_s = 58 where id = (select ta from deux_voix);
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select ta from deux_voix)) $$, 'A speaks on the week');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select b from ctx), false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select tb from deux_voix)) $$, 'B speaks on the week');
reset role; select tests_leq.deconnecter();
update public.prises_publiques set statut = 'publiee' where sujet_id is not null;
-- C has not spoken: the ranking lists the two voices, and lets C hear none of them.
select tests_leq.connecter((select c from ctx), false, 'utilisateur');
select is((select count(*) from jsonb_array_elements((public.classement_arene()) -> 'classement') l), 2::bigint,
  'the ranking lists both voices to someone who has not spoken');
select is((select count(*) from jsonb_array_elements((public.classement_arene()) -> 'classement') l where l ->> 'chemin_audio' is not null),
  0::bigint, 'and lets them hear none of them');
reset role; select tests_leq.deconnecter();
-- A has spoken: A hears their own passage and B's, and reads how long each one is.
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select is((select count(*) from jsonb_array_elements((public.classement_arene()) -> 'classement') l where l ->> 'chemin_audio' is not null),
  2::bigint, 'a person who has spoken hears every passage of the ranking');
select is((select (l ->> 'duree_s')::numeric from jsonb_array_elements((public.classement_arene()) -> 'classement') l where (l ->> 'moi')::boolean),
  58::numeric, 'and reads how long each passage is');
select is((public.paire_a_voter()) ->> 'raison', 'rien_a_comparer', 'with one other voice there is no pair');
select is(((public.paire_a_voter()) ->> 'autres')::int, 1, 'and the answer says how many other voices there are');
-- A withdraws their own passage: it leaves the ranking, the others go quiet again for A, and A
-- may publish another one.
select throws_ok($$ select public.retirer_ma_prise((select id from public.prises_publiques where utilisateur_id = (select b from ctx) and sujet_id is not null)) $$,
  'P0002', 'prise_introuvable', 'nobody withdraws someone else''s passage');
select lives_ok($$ select public.retirer_ma_prise((select id from public.prises_publiques where utilisateur_id = (select a from ctx) and sujet_id is not null)) $$,
  'A withdraws their own passage');
select is((select retiree_par from public.prises_publiques where tentative_id = (select ta from deux_voix)), 'personne',
  'and the row says who withdrew it');
select isnt((select date_suppression from public.prises_publiques where tentative_id = (select ta from deux_voix)), null,
  'its audio is marked for deletion');
select is((select count(*) from jsonb_array_elements((public.classement_arene()) -> 'classement') l where l ->> 'chemin_audio' is not null),
  0::bigint, 'having withdrawn, A hears the others no more');
select lives_ok($$ select public.publier_prise((select ta2 from deux_voix)) $$, 'and A may publish another passage');
select is((select count(*) from jsonb_array_elements((public.classement_arene()) -> 'classement') l), 2::bigint,
  'the ranking holds one line per voice');
reset role; select tests_leq.deconnecter();
-- Rebecca's withdrawal says it was hers.
select tests_leq.connecter('44444444-4444-4444-8444-444444444444', false, 'admin');
select lives_ok($$ select public.moderer_prise((select id from public.prises_publiques where tentative_id = (select tb from deux_voix)), 'retiree', 'x') $$,
  'the admin withdraws a passage');
select is((select retiree_par from public.prises_publiques where tentative_id = (select tb from deux_voix)), 'admin',
  'and the row says it was the admin');
reset role; select tests_leq.deconnecter();

-- the duel, read by its two sides -----------------------------------------------------------------
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
create temp table duel_lu as select * from public.creer_duel('Le silence est-il une réponse ?');
grant select on duel_lu to authenticated;
select is((select l ->> 'adversaire' from jsonb_array_elements(public.mes_duels()) l where (l ->> 'id')::uuid = (select id from duel_lu)),
  null, 'before anyone joins, the duel has no adversary');
select isnt((select l ->> 'jeton' from jsonb_array_elements(public.mes_duels()) l where (l ->> 'id')::uuid = (select id from duel_lu)),
  null, 'the inviter reads the token, to share the link again');
reset role; select tests_leq.deconnecter();
select is((public.lire_duel_par_jeton((select jeton from duel_lu))) ->> 'inviteur_prenom', 'Alice',
  'the invitation names the person who sent it');
select is((public.lire_duel_par_jeton((select jeton from duel_lu))) ->> 'inviteur_avatar', (select a from ctx)::text || '/1.jpg',
  'and shows their picture');
select tests_leq.connecter((select b from ctx), false, 'utilisateur');
select lives_ok($$ select public.rejoindre_duel((select jeton from duel_lu)) $$, 'B joins');
select is((select l ->> 'role' from jsonb_array_elements(public.mes_duels()) l where (l ->> 'id')::uuid = (select id from duel_lu)),
  'invite', 'B reads the duel as the invitee');
select is((select l -> 'adversaire' ->> 'prenom' from jsonb_array_elements(public.mes_duels()) l where (l ->> 'id')::uuid = (select id from duel_lu)),
  'Alice', 'and sees who invited them');
select is((select l ->> 'jeton' from jsonb_array_elements(public.mes_duels()) l where (l ->> 'id')::uuid = (select id from duel_lu)),
  null, 'the invitee never reads the token');
reset role; select tests_leq.deconnecter();
select is((select count(*) from public.jobs where type = 'notifier_duel' and charge ->> 'evenement' = 'rejoint' and (charge ->> 'duel_id')::uuid = (select id from duel_lu)),
  1::bigint, 'joining queues one notification for the inviter');
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select is((select l -> 'adversaire' ->> 'prenom' from jsonb_array_elements(public.mes_duels()) l where (l ->> 'id')::uuid = (select id from duel_lu)),
  'Bob', 'the inviter sees who joined');
select is((select (l -> 'lui' ->> 'a_parle')::boolean from jsonb_array_elements(public.mes_duels()) l where (l ->> 'id')::uuid = (select id from duel_lu)),
  false, 'and that they have not spoken yet');
reset role; select tests_leq.deconnecter();
create temp table prises_lues as select
  tests_leq.prise_analysee((select a from ctx), 'duel', (select id from duel_lu), 22) as ta,
  tests_leq.prise_analysee((select b from ctx), 'duel', (select id from duel_lu), 26) as tb;
grant select on prises_lues to authenticated;
select tests_leq.connecter((select b from ctx), false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select tb from prises_lues)) $$, 'B answers first');
reset role; select tests_leq.deconnecter();
select is((select count(*) from public.jobs where type = 'notifier_duel' and charge ->> 'evenement' = 'repondu' and (charge ->> 'duel_id')::uuid = (select id from duel_lu)),
  1::bigint, 'the first answer queues one notification for the other side');
select is((select statut from public.duels where id = (select id from duel_lu)), 'ouvert', 'the duel stays open');
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select is((select (l -> 'lui' ->> 'a_parle')::boolean from jsonb_array_elements(public.mes_duels()) l where (l ->> 'id')::uuid = (select id from duel_lu)),
  true, 'the inviter reads that the other side has answered');
select is((select l -> 'lui' ->> 'chemin_audio' from jsonb_array_elements(public.mes_duels()) l where (l ->> 'id')::uuid = (select id from duel_lu)),
  null, 'and cannot hear it before having spoken');
select is((select l -> 'lui' ->> 'mesures' from jsonb_array_elements(public.mes_duels()) l where (l ->> 'id')::uuid = (select id from duel_lu)),
  null, 'nor read its measures');
select lives_ok($$ select public.publier_prise((select ta from prises_lues)) $$, 'A answers second');
select is((select l ->> 'statut' from jsonb_array_elements(public.mes_duels()) l where (l ->> 'id')::uuid = (select id from duel_lu)),
  'clos', 'the second answer closes the duel on the spot');
select is((select l ->> 'verdict' from jsonb_array_elements(public.mes_duels()) l where (l ->> 'id')::uuid = (select id from duel_lu)),
  'invite', 'with its verdict');
select isnt((select l -> 'lui' ->> 'chemin_audio' from jsonb_array_elements(public.mes_duels()) l where (l ->> 'id')::uuid = (select id from duel_lu)),
  null, 'now A may hear the other take');
select isnt((select l -> 'lui' -> 'mesures' from jsonb_array_elements(public.mes_duels()) l where (l ->> 'id')::uuid = (select id from duel_lu)),
  null, 'and read its measures');
reset role; select tests_leq.deconnecter();
select is((select count(*) from public.jobs where type = 'notifier_duel' and charge ->> 'evenement' = 'verdict' and (charge ->> 'duel_id')::uuid = (select id from duel_lu)),
  1::bigint, 'closing queues the verdict notification');
select ok((select min(date_suppression) > now() + interval '47 hours' from public.prises_publiques where duel_id = (select id from duel_lu)),
  'the two voices stay audible the length of a duel after the verdict');
-- Expiry tells both sides too.
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
create temp table duel_muet as select * from public.creer_duel('Sans réponse');
grant select on duel_muet to authenticated;
reset role; select tests_leq.deconnecter();
update public.duels set echeance = now() - interval '1 hour' where id = (select id from duel_muet);
select is(public.cloturer_duel((select id from duel_muet)), 'expire', 'an unanswered duel expires');
select is((select count(*) from public.jobs where type = 'notifier_duel' and charge ->> 'evenement' = 'expire' and (charge ->> 'duel_id')::uuid = (select id from duel_muet)),
  1::bigint, 'and says so');

-- le duel est privé, et un passage anonyme n'est pas une voix (2026-09-18) -------------------------
-- Roch answered his duel and still could not hear the other side: the screening had held her
-- take, and a duel is read by one person. Chapter 11 keeps the control light on what stays
-- private, so only an Arena passage waits for Rebecca.
delete from public.jobs where type = 'notifier_duel';
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
create temp table duel_filtre as select * from public.creer_duel('Un sujet que le filtre relève');
grant select on duel_filtre to authenticated;
reset role; select tests_leq.deconnecter();
update public.duels set invite_id = (select b from ctx) where id = (select id from duel_filtre);
create temp table prises_filtre as select
  tests_leq.prise_analysee((select a from ctx), 'duel', (select id from duel_filtre), 22) as ta,
  tests_leq.prise_analysee((select b from ctx), 'duel', (select id from duel_filtre), 26) as tb;
grant select on prises_filtre to authenticated;
insert into public.analyses (tentative_id, version_schema, mesures, transcription, fournisseur_transcription, moderation)
values ((select tb from prises_filtre), 1,
        '{"debit": {"mots_par_minute": 124}, "mots_bequilles": {"total": 1}, "silences": {"tenus": 7}}'::jsonb,
        '{"texte": "une réponse que le filtre relève", "mots": []}'::jsonb, 'test',
        '{"version": 1, "signalee": true, "categories": ["harcelement"], "fournisseur": "test", "evalue_le": "2026-09-18T00:00:00Z"}'::jsonb);
select tests_leq.connecter((select b from ctx), false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select tb from prises_filtre)) $$, 'the challenged person answers a duel the filter flagged');
select is((select statut from public.prises_publiques where tentative_id = (select tb from prises_filtre)), 'publiee',
  'a duel take is never held: the duel is private and nobody reviews a duel flag');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select ta from prises_filtre)) $$, 'and the inviter answers too');
-- Both spoke: the other take is playable, and the screen reads its measures.
select isnt((select l -> 'lui' ->> 'chemin_audio' from jsonb_array_elements(public.mes_duels()) l
              where (l ->> 'id')::uuid = (select id from duel_filtre)), null,
  'the other take is playable once the duel is closed');
select is((select (l -> 'lui' ->> 'retenue')::boolean from jsonb_array_elements(public.mes_duels()) l
            where (l ->> 'id')::uuid = (select id from duel_filtre)), false,
  'and nothing says it is held');
select is((select l -> 'lui' -> 'mesures' ->> 'mots_par_minute' from jsonb_array_elements(public.mes_duels()) l
            where (l ->> 'id')::uuid = (select id from duel_filtre)), '124',
  'its measures are read beside mine');
reset role; select tests_leq.deconnecter();
-- A take nobody may play is said to be held, and no path is handed out: the screen used to
-- offer a control that failed on the storage policy.
update public.prises_publiques set statut = 'retiree', retiree_par = 'admin'
 where tentative_id = (select tb from prises_filtre);
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select is((select l -> 'lui' ->> 'chemin_audio' from jsonb_array_elements(public.mes_duels()) l
            where (l ->> 'id')::uuid = (select id from duel_filtre)), null,
  'a withdrawn take hands out no path');
select is((select (l -> 'lui' ->> 'retenue')::boolean from jsonb_array_elements(public.mes_duels()) l
            where (l ->> 'id')::uuid = (select id from duel_filtre)), true,
  'and the side says it is held, so the screen can say what happened');
reset role; select tests_leq.deconnecter();

-- le podium d'une semaine fermée nomme ses trois premiers (2026-09-19) -----------------------------
-- Roch: whoever won has to be named. The recordings are gone by then, the votes are closed, so
-- nothing chapter 11 protects is at stake; a result nobody can be named in is not a result.
delete from public.impressions;
delete from public.votes;
delete from public.prises_publiques where sujet_id is not null;
update public.sujets_arene set actif_le = null, ferme_le = null;
update public.sujets_arene set actif_le = now() - interval '9 days' where cle = 'sujet_un';
update public.profils set publier_sous_prenom = false, prenom = 'Alice' where id = (select a from ctx);
update public.profils set publier_sous_prenom = false, prenom = 'Bob' where id = (select b from ctx);
update public.profils set publier_sous_prenom = false, prenom = 'Chloé' where id = (select c from ctx);
create temp table semaine as select
  tests_leq.prise_analysee((select a from ctx), 'arene', null, 20) as ta,
  tests_leq.prise_analysee((select b from ctx), 'arene', null, 18) as tb,
  tests_leq.prise_analysee((select c from ctx), 'arene', null, 25) as tc;
grant select on semaine to authenticated;
select tests_leq.connecter((select a from ctx), false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select ta from semaine)) $$, 'A speaks that week');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select b from ctx), false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select tb from semaine)) $$, 'B too');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter((select c from ctx), false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select tc from semaine)) $$, 'and C');
reset role; select tests_leq.deconnecter();
-- While the week is open nothing is named but one's own line.
select tests_leq.connecter((select c from ctx), false, 'utilisateur');
select is(
  (select count(*) from jsonb_array_elements((public.classement_arene()) -> 'classement') l
    where (l ->> 'nom') like 'Anonyme %'),
  2::bigint, 'while the votes are open the others stay anonymous');
reset role; select tests_leq.deconnecter();
-- The week closes; the audio goes; the three are named.
update public.sujets_arene set ferme_le = now() where cle = 'sujet_un';
select tests_leq.connecter((select c from ctx), false, 'utilisateur');
select is(
  (select count(*) from jsonb_array_elements(
      (public.classement_arene((select id from public.sujets_arene where cle = 'sujet_un'))) -> 'classement') l
    where (l ->> 'nom') like 'Anonyme %'),
  0::bigint, 'the podium of a closed week names its three, whatever each of them chose');
select isnt(
  (select l ->> 'nom' from jsonb_array_elements(
      (public.classement_arene((select id from public.sujets_arene where cle = 'sujet_un'))) -> 'classement') l
    where (l ->> 'rang')::int = 1),
  null, 'the first place has a name');
select is(
  (select (l ->> 'pseudonyme')::boolean from jsonb_array_elements(
      (public.classement_arene((select id from public.sujets_arene where cle = 'sujet_un'))) -> 'classement') l
    where (l ->> 'rang')::int = 1),
  false, 'and says it is a real one, so the screen draws the picture');
reset role; select tests_leq.deconnecter();
-- A fourth voice on a closed week keeps its label: only the podium is named.
create temp table quatrieme as select
  tests_leq.prise_analysee('66666666-6666-4666-8666-666666666666', 'arene', null, 12) as t;
grant select on quatrieme to authenticated;
update public.sujets_arene set ferme_le = null where cle = 'sujet_un';
select tests_leq.connecter('66666666-6666-4666-8666-666666666666', false, 'utilisateur');
select lives_ok($$ select public.publier_prise((select t from quatrieme)) $$, 'a fourth voice speaks');
reset role; select tests_leq.deconnecter();
update public.sujets_arene set ferme_le = now() where cle = 'sujet_un';
update public.profils set prenom = 'Dine', publier_sous_prenom = false
 where id = '66666666-6666-4666-8666-666666666666';
select tests_leq.connecter((select c from ctx), false, 'utilisateur');
select is(
  (select l ->> 'nom' from jsonb_array_elements(
      (public.classement_arene((select id from public.sujets_arene where cle = 'sujet_un'))) -> 'classement') l
    where (l ->> 'rang')::int = 4),
  'Anonyme 4', 'below the podium a line that chose anonymity keeps it');
reset role; select tests_leq.deconnecter();

-- la semaine paie ses trois places (2026-09-19) -----------------------------------------------------
-- Roch: carrying a week has to be worth something. Nothing said what, so the three places pay
-- from configuration rows, only where a vote was cast, once per week and person.
delete from public.mouvements_points where motif = 'podium_arene';
update public.sujets_arene set ferme_le = null where cle = 'sujet_un';
-- Two votes for C, one for A: the ranking is C, A, B, and B carried none.
insert into public.impressions (votant_id, prise_id)
select (select b from ctx), id from public.prises_publiques where sujet_id is not null
on conflict do nothing;
insert into public.votes (votant_id, sujet_id, gagnante_id, perdante_id, paire)
select (select b from ctx), (select id from public.sujets_arene where cle = 'sujet_un'),
       g.id, p.id, public.cle_paire(g.id, p.id)
  from public.prises_publiques g, public.prises_publiques p
 where g.utilisateur_id = (select c from ctx) and p.utilisateur_id = (select a from ctx)
on conflict do nothing;
update public.prises_publiques set votes_recus = 2 where utilisateur_id = (select c from ctx) and sujet_id is not null;
update public.prises_publiques set votes_recus = 1 where utilisateur_id = (select a from ctx) and sujet_id is not null;
update public.prises_publiques set votes_recus = 0
 where sujet_id is not null and utilisateur_id not in ((select a from ctx), (select c from ctx));
-- The week is over, so the rotation closes it and pays.
update public.sujets_arene set actif_le = now() - interval '9 days' where cle = 'sujet_un';
select is((public.roter_sujet_arene()) ->> 'ferme',
  (select id from public.sujets_arene where cle = 'sujet_un')::text,
  'the rotation closes the week that is over');
select is((select montant from public.mouvements_points
            where motif = 'podium_arene'
              and reference = (select id from public.sujets_arene where cle = 'sujet_un')::text
                              || ':' || (select c from ctx)::text), 100,
  'the first place is paid what configuration says');
select is((select montant from public.mouvements_points
            where motif = 'podium_arene'
              and reference = (select id from public.sujets_arene where cle = 'sujet_un')::text
                              || ':' || (select a from ctx)::text), 50,
  'and the second place its own amount');
select is((select count(*) from public.mouvements_points where motif = 'podium_arene'
             and reference like (select id from public.sujets_arene where cle = 'sujet_un')::text || ':%'), 2::bigint,
  'a place with no vote is paid nothing: the first line of a week nobody voted in is only the first to have spoken');
select is(public.recompenser_podium_arene((select id from public.sujets_arene where cle = 'sujet_un')), 0,
  'paying the same week twice pays nothing more');
-- The podium reads the ledger rather than recomputing the amounts.
select tests_leq.connecter((select c from ctx), false, 'utilisateur');
select is(
  (select (l ->> 'points')::int from jsonb_array_elements(
      (public.classement_arene((select id from public.sujets_arene where cle = 'sujet_un'))) -> 'classement') l
    where (l ->> 'rang')::int = 1),
  100, 'the ranking carries what the first place was actually paid');
select is(
  (select (l ->> 'points')::int from jsonb_array_elements(
      (public.classement_arene((select id from public.sujets_arene where cle = 'sujet_un'))) -> 'classement') l
    where (l ->> 'rang')::int = 3),
  0, 'and nothing where nothing was paid');
reset role; select tests_leq.deconnecter();

-- l'Arène ne s'éteint plus ---------------------------------------------------------------------------
-- The bank ran dry on 2026-10-10 and the Arena went dark. When nothing new waits, the week reopens
-- the subject whose last week is the oldest, as a week of its own.
create schema if not exists tests_reprise;
-- Inside one transaction now() never moves, so every week would close at the same instant. Each
-- rotation runs in its own hour in production: the weeks already closed are moved a day back, as
-- if time had passed, before the current one is ended.
create function tests_reprise.finir_la_semaine() returns void language sql as $$
  update public.sujets_arene
     set actif_le = actif_le - interval '1 day', ferme_le = ferme_le - interval '1 day'
   where ferme_le is not null;
  update public.sujets_arene set actif_le = now() - interval '8 days'
   where id = (select id from public.sujet_arene_actif());
$$;
create function tests_reprise.actif() returns text language sql as $$
  select texte from public.sujets_arene where id = (select id from public.sujet_arene_actif());
$$;
-- Every subject already in the bank is switched off, so the assertions are about the rule.
update public.sujets_arene set actif = false;
update public.sujets_arene set ferme_le = coalesce(ferme_le, now() - interval '1 day')
 where actif_le is not null;
insert into public.sujets_arene (cle, texte, ordre, provisoire) values
  ('reprise_a', 'Sujet A', -20, true),
  ('reprise_b', 'Sujet B', -19, true);

select is(((public.roter_sujet_arene()) ->> 'reprise'), null, 'a new subject is not a reprise');
select is(tests_reprise.actif(), 'Sujet A', 'the bank is used in order first');
select tests_reprise.finir_la_semaine();
select is(((public.roter_sujet_arene()) ->> 'reprise'), null, 'nor is the second');
select is(tests_reprise.actif(), 'Sujet B', 'then the next new subject');
select tests_reprise.finir_la_semaine();

create temp table r1 as select public.roter_sujet_arene() as r;
select is(((select r from r1) ->> 'reprise')::boolean, true, 'with nothing new left, the week is a reprise');
select is(tests_reprise.actif(), 'Sujet A', 'of the subject whose last week is the oldest');
select is((select reprise_de from public.sujets_arene where id = ((select r from r1) ->> 'actif')::uuid),
  (select id from public.sujets_arene where cle = 'reprise_a'), 'and it says which subject it reopens');
select isnt(((select r from r1) ->> 'actif')::uuid, (select id from public.sujets_arene where cle = 'reprise_a'),
  'as a week of its own: the first week keeps its ranking');
select is(((select r from r1) ->> 'ferme')::uuid, (select id from public.sujets_arene where cle = 'reprise_b'),
  'the week that just ended is still closed and paid as before');

select tests_reprise.finir_la_semaine();
select lives_ok($$ select public.roter_sujet_arene() $$, 'the next rotation runs');
select is(tests_reprise.actif(), 'Sujet B', 'then B, whose last week is now the oldest');
select tests_reprise.finir_la_semaine();
create temp table r3 as select public.roter_sujet_arene() as r;
select is(tests_reprise.actif(), 'Sujet A', 'and A again: the bank cycles in the order it was first used');
select is((select reprise_de from public.sujets_arene where id = ((select r from r3) ->> 'actif')::uuid),
  (select id from public.sujets_arene where cle = 'reprise_a'), 'always pointing at the subject she wrote');

-- A subject she switches off never comes back, through its reprises either.
update public.sujets_arene set actif = false where cle = 'reprise_b';
select tests_reprise.finir_la_semaine();
select lives_ok($$ select public.roter_sujet_arene() $$, 'the rotation runs with B switched off');
select is(tests_reprise.actif(), 'Sujet A', 'B is skipped');

-- A subject she adds goes before any reprise.
insert into public.sujets_arene (cle, texte, ordre, provisoire) values ('reprise_c', 'Sujet C', -18, true);
select tests_reprise.finir_la_semaine();
select lives_ok($$ select public.roter_sujet_arene() $$, 'the rotation runs with C added');
select is(tests_reprise.actif(), 'Sujet C', 'a new subject always comes before a reprise');

-- What her space reads.
select tests_leq.connecter('44444444-4444-4444-8444-444444444444', false, 'admin');
select is(((public.etat_banque_arene()) ->> 'a_venir')::int, 0, 'no new subject waits');
select ok(((public.etat_banque_arene()) ->> 'premiere_reprise_le')::timestamptz
            <= ((public.etat_banque_arene()) ->> 'fin_semaine_en_cours')::timestamptz,
  'so the next week will be a reprise');
reset role; select tests_leq.deconnecter();
insert into public.sujets_arene (cle, texte, ordre, provisoire) values ('reprise_d', 'Sujet D', -17, true);
select tests_leq.connecter('44444444-4444-4444-8444-444444444444', false, 'admin');
select is(((public.etat_banque_arene()) ->> 'a_venir')::int, 1, 'one new subject waits');
select ok(((public.etat_banque_arene()) ->> 'premiere_reprise_le')::timestamptz
            > ((public.etat_banque_arene()) ->> 'fin_semaine_en_cours')::timestamptz,
  'so the first reprise comes a week after the current one ends');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter('11111111-1111-4111-8111-111111111111', false, 'utilisateur');
select throws_ok($$ select public.etat_banque_arene() $$, '42501', 'admin only', 'nobody but the admin reads the bank');
reset role; select tests_leq.deconnecter();

-- la semaine à gagner ------------------------------------------------------------------------------
insert into public.sujets_arene (cle, texte, ordre, provisoire, prix) values
  ('semaine_a_gagner', 'Le sujet qui fait gagner.', -30, true, '100 €');
select is((select prix from public.sujets_arene where cle = 'semaine_a_gagner'), '100 €', 'a week carries its prize');
select throws_ok($$ update public.sujets_arene set prix = '   ' where cle = 'semaine_a_gagner' $$,
  '23514', null, 'a blank prize is refused: no prize is null');
select is((select valeur #>> '{}' from public.configuration where cle = 'reglement_concours'), '',
  'the rules start empty, so no prize shows before she writes them');
select tests_leq.connecter('44444444-4444-4444-8444-444444444444', false, 'admin');
select is(public.gagnant_semaine_arene((select id from public.sujets_arene where cle = 'semaine_a_gagner')), null,
  'a week nobody voted in has no winner');
reset role; select tests_leq.deconnecter();
select tests_leq.connecter('11111111-1111-4111-8111-111111111111', false, 'utilisateur');
select throws_ok($$ select public.gagnant_semaine_arene(gen_random_uuid()) $$, '42501', 'admin only',
  'nobody but the admin reads who won and how to reach them');
reset role; select tests_leq.deconnecter();

select * from finish();
rollback;
