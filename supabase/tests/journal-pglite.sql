-- The journal (migration 20261112020000_mon_journal) on PGlite, as two signed-in people: only the
-- caller's rows, newest first, one row per performance with its outcome, pages that neither skip
-- nor repeat a row (two scenes played in the same instant included), the family filter, the
-- families of the chips, and the progress summary counting La Ville. Every check raises on
-- failure, so `node supabase/tests/rejouer-pglite.mjs supabase/tests/journal-pglite.sql` exits
-- non-zero when one fails.
--   A = 11111111-…, B = 22222222-…

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@x.fr'),
  ('22222222-2222-2222-2222-222222222222', 'b@x.fr');
update public.profils set prenom = 'Alice', fuseau_horaire = 'Europe/Paris' where id = '11111111-1111-1111-1111-111111111111';
update public.profils set prenom = 'Bastien', fuseau_horaire = 'Europe/Paris' where id = '22222222-2222-2222-2222-222222222222';

create schema tests_journal;
grant usage on schema tests_journal to authenticated;
create function tests_journal.verifier(p_vrai boolean, p_message text) returns void
language plpgsql as $$
begin
  if p_vrai is not true then raise exception 'ECHEC journal: %', p_message; end if;
end; $$;
grant execute on function tests_journal.verifier(boolean, text) to authenticated;

-- A's path: one act, one défi, one game.
insert into public.defis (id, cle, ordre_acte, ordre, format, titre, consigne, duree_max_s, points, competence, seuil_reussite)
  values ('d0000000-0000-4000-8000-000000000001', 'journal_defi', 1, 901, 'standard', 'Le silence avant la chute', 'Parle.', 120, 25, 'Silences', 18);
insert into public.parcours (id, utilisateur_id, source) values ('c0000000-0000-4000-8000-000000000001', '11111111-1111-1111-1111-111111111111', 'statique');
insert into public.actes (id, parcours_id, ordre, titre, statut) values ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 1, 'Poser sa voix', 'en_cours');
insert into public.etapes (id, parcours_id, acte_id, ordre_global, ordre, defi_id, seuil_reussite, statut)
  values ('e0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 1, 1, 'd0000000-0000-4000-8000-000000000001', 18, 'validee');

-- A's takes: the diagnostic (5 h ago), a validated défi (4 h), a failed analysis (3 h 30), an
-- Arena passage published on the week's subject (3 h), an analysis still running (left out).
insert into public.sujets_arene (id, cle, texte, ordre, actif_le)
  values ('5a000000-0000-4000-8000-000000000001', 'journal_sujet', 'Faut-il tout dire ?', 9001, now() - interval '2 days');
insert into public.tentatives (id, utilisateur_id, type, etape_id, enregistre_le, fuseau_horaire, decalage_minutes, statut, resultat) values
  ('10000000-0000-4000-8000-000000000001', '11111111-1111-1111-1111-111111111111', 'diagnostic', null, now() - interval '5 hours', 'Europe/Paris', 60, 'retour_disponible', null),
  ('10000000-0000-4000-8000-000000000002', '11111111-1111-1111-1111-111111111111', 'etape', 'e0000000-0000-4000-8000-000000000001', now() - interval '4 hours', 'Europe/Paris', 60, 'retour_disponible', 'etape_validee'),
  ('10000000-0000-4000-8000-000000000003', '11111111-1111-1111-1111-111111111111', 'diagnostic', null, now() - interval '210 minutes', 'Europe/Paris', 60, 'abandon_technique', null),
  ('10000000-0000-4000-8000-000000000004', '11111111-1111-1111-1111-111111111111', 'arene', null, now() - interval '3 hours', 'Europe/Paris', 60, 'retour_disponible', null),
  ('10000000-0000-4000-8000-000000000005', '11111111-1111-1111-1111-111111111111', 'diagnostic', null, now() - interval '1 minute', 'Europe/Paris', 60, 'en_mesure', null);
insert into public.analyses (tentative_id, mesures, transcription, fournisseur_transcription) values
  ('10000000-0000-4000-8000-000000000001', '{"version":1,"duree_parole_s":70,"debit":{"mots_par_minute":121},"mots_bequilles":{"total":6,"par_minute":5.1,"par_type":{"euh":6}},"silences":{"tenus":1}}', '{}', 'stub'),
  ('10000000-0000-4000-8000-000000000002', '{"version":1,"duree_parole_s":90,"debit":{"mots_par_minute":138},"mots_bequilles":{"total":2,"par_minute":1.3,"par_type":{"euh":2}},"silences":{"tenus":3}}', '{}', 'stub'),
  ('10000000-0000-4000-8000-000000000004', '{"version":1,"duree_parole_s":60,"debit":{"mots_par_minute":142},"mots_bequilles":{"total":1,"par_minute":1,"par_type":{"du coup":1}},"silences":{"tenus":2}}', '{}', 'stub');
insert into public.prises_publiques (utilisateur_id, tentative_id, contexte, sujet_id, statut)
  values ('11111111-1111-1111-1111-111111111111', '10000000-0000-4000-8000-000000000004', 'arene', '5a000000-0000-4000-8000-000000000001', 'publiee');

-- A duel A launched, answered by both, won by A (2 h 30 ago).
insert into public.duels (id, inviteur_id, invite_id, sujet, jeton, duree_max_s, statut, verdict, echeance, clos_le)
  values ('d1000000-0000-4000-8000-000000000001', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'Le télétravail rend-il plus libre ?', 'jeton-journal-1', 90, 'clos', 'inviteur', now() + interval '1 day', now() - interval '1 hour');
insert into public.tentatives (id, utilisateur_id, type, duel_id, enregistre_le, fuseau_horaire, decalage_minutes, statut) values
  ('10000000-0000-4000-8000-000000000006', '11111111-1111-1111-1111-111111111111', 'duel', 'd1000000-0000-4000-8000-000000000001', now() - interval '150 minutes', 'Europe/Paris', 60, 'retour_disponible'),
  ('20000000-0000-4000-8000-000000000006', '22222222-2222-2222-2222-222222222222', 'duel', 'd1000000-0000-4000-8000-000000000001', now() - interval '140 minutes', 'Europe/Paris', 60, 'retour_disponible');
insert into public.analyses (tentative_id, mesures, transcription, fournisseur_transcription) values
  ('10000000-0000-4000-8000-000000000006', '{"version":1,"duree_parole_s":80,"debit":{"mots_par_minute":131},"mots_bequilles":{"total":3,"par_minute":2,"par_type":{"euh":3}},"silences":{"tenus":2}}', '{}', 'stub');

-- A's face-à-face: one won 2 h ago, one where nothing was said (left out).
insert into public.debats (id, utilisateur_id, these_texte, origine_these, ton_adversaire, duree_max_s, statut, issue, secondes_parlees, commence_le, termine_le, debrief) values
  ('de000000-0000-4000-8000-000000000001', '11111111-1111-1111-1111-111111111111', 'Les notes à l''école font plus de mal que de bien.', 'banque', 'ferme', 480, 'terminee', 'terminee', 245, now() - interval '2 hours', now() - interval '110 minutes', '{"verdict":{"vainqueur":"personne","raison":"x"},"moments":[],"axe":"x","provisoire":false}'),
  ('de000000-0000-4000-8000-000000000002', '11111111-1111-1111-1111-111111111111', 'Rien.', 'personnelle', 'ferme', 480, 'abandonnee', 'abandonnee', 0, now() - interval '100 minutes', now() - interval '99 minutes', null);
insert into public.tours_debat (debat_id, numero, locuteur, texte) values
  ('de000000-0000-4000-8000-000000000001', 1, 'utilisateur', 'Je pense que…'),
  ('de000000-0000-4000-8000-000000000001', 2, 'retor', 'Au contraire.');

-- A's scenes: won on Moyen an hour ago, two in the very same instant 30 min ago (one lost, one
-- won without a word), one cut by a call (left out). B plays one scene (never seen by A).
create temp table instant as select now() - interval '30 minutes' as t;
grant select on instant to authenticated;
insert into public.parties (id, utilisateur_id, scenario_id, activite_id, rang, issue, duree_s, mesures, parlee, joue_le, fuseau_horaire)
  select 'f0000000-0000-4000-8000-000000000001'::uuid, '11111111-1111-1111-1111-111111111111', s.id, s.activite_id, 2, 'gagnee', 80, '{"duree_parole_s":61,"blancs":1,"mots_par_minute":128,"bequilles":2}', true, now() - interval '1 hour', 'Europe/Paris'
    from public.scenarios s where s.cle = 'coq';
insert into public.parties (id, utilisateur_id, scenario_id, activite_id, rang, issue, duree_s, mesures, parlee, joue_le, fuseau_horaire)
  select 'f0000000-0000-4000-8000-000000000002'::uuid, '11111111-1111-1111-1111-111111111111', s.id, s.activite_id, 1, 'perdue', 70, '{"duree_parole_s":40,"blancs":3,"mots_par_minute":"bavard","bequilles":4}', true, (select t from instant), 'Europe/Paris'
    from public.scenarios s where s.cle = 'coq';
insert into public.parties (id, utilisateur_id, scenario_id, activite_id, rang, issue, duree_s, mesures, parlee, joue_le, fuseau_horaire)
  select 'f0000000-0000-4000-8000-000000000003'::uuid, '11111111-1111-1111-1111-111111111111', s.id, s.activite_id, 1, 'gagnee', 30, '{"duree_parole_s":0,"blancs":0,"mots_par_minute":null,"bequilles":0}', false, (select t from instant), 'Europe/Paris'
    from public.scenarios s where s.cle = 'coq';
insert into public.parties (id, utilisateur_id, scenario_id, activite_id, rang, issue, duree_s, mesures, parlee, joue_le, fuseau_horaire)
  select 'f0000000-0000-4000-8000-000000000004'::uuid, '11111111-1111-1111-1111-111111111111', s.id, s.activite_id, 1, 'interrompue', 10, '{}', true, now() - interval '10 minutes', 'Europe/Paris'
    from public.scenarios s where s.cle = 'coq';
insert into public.parties (id, utilisateur_id, scenario_id, activite_id, rang, issue, duree_s, mesures, parlee, joue_le, fuseau_horaire)
  select 'f0000000-0000-4000-8000-0000000000b1'::uuid, '22222222-2222-2222-2222-222222222222', s.id, s.activite_id, 1, 'gagnee', 50, '{"duree_parole_s":30,"mots_par_minute":150,"bequilles":0}', true, now() - interval '5 minutes', 'Europe/Paris'
    from public.scenarios s where s.cle = 'coq';

-- ---------------------------------------------------------------------------------------------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","app_metadata":{"role":"utilisateur"}}', false);

select 'journal de A' as verif, genre, titre, sous_titre, issue, rang, mots_par_minute, bequilles, duree_parole_s
  from public.mon_journal();

select tests_journal.verifier((select count(*) from public.mon_journal()) = 9,
  'nine performances for A: 3 scenes, 1 debate, 1 duel, 1 Arena passage, 1 failed take, 1 défi, 1 diagnostic');
select tests_journal.verifier(not exists (select 1 from public.mon_journal() where id in ('f0000000-0000-4000-8000-0000000000b1', '20000000-0000-4000-8000-000000000006')),
  'nothing of B');
select tests_journal.verifier(not exists (select 1 from public.mon_journal() where id in ('10000000-0000-4000-8000-000000000005', 'f0000000-0000-4000-8000-000000000004', 'de000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000006')),
  'no running analysis, no scene cut by a call, no silent debate, and the duel take only through its duel');
select tests_journal.verifier(
  (select bool_and(ok) from (select quand <= lag(quand) over (order by quand desc, id desc) or lag(quand) over (order by quand desc, id desc) is null as ok
                               from public.mon_journal()) x)
  and (select array_agg(id) from public.mon_journal()) = (select array_agg(id order by quand desc, id desc) from public.mon_journal()),
  'newest first');
select tests_journal.verifier((select genre from public.mon_journal() limit 1) = 'partie', 'the scenes of 30 minutes ago come first');
select tests_journal.verifier((select issue from public.mon_journal() where id = '10000000-0000-4000-8000-000000000002') = 'reussie'
  and (select titre from public.mon_journal() where id = '10000000-0000-4000-8000-000000000002') = 'Le silence avant la chute'
  and (select sous_titre from public.mon_journal() where id = '10000000-0000-4000-8000-000000000002') = 'Poser sa voix'
  and (select genre from public.mon_journal() where id = '10000000-0000-4000-8000-000000000002') = 'defi',
  'a validated défi: its title, its act, reussie');
select tests_journal.verifier((select issue from public.mon_journal() where id = '10000000-0000-4000-8000-000000000003') = 'echec'
  and (select statut from public.mon_journal() where id = '10000000-0000-4000-8000-000000000003') = 'abandon_technique',
  'a failed analysis says so');
select tests_journal.verifier((select issue from public.mon_journal() where id = '10000000-0000-4000-8000-000000000004') = 'publiee'
  and (select titre from public.mon_journal() where id = '10000000-0000-4000-8000-000000000004') = 'Faut-il tout dire ?',
  'an Arena passage carries its subject and its publication');
select tests_journal.verifier((select issue from public.mon_journal() where id = 'd1000000-0000-4000-8000-000000000001') = 'gagnee'
  and (select sous_titre from public.mon_journal() where id = 'd1000000-0000-4000-8000-000000000001') = 'Bastien'
  and (select tentative_id from public.mon_journal() where id = 'd1000000-0000-4000-8000-000000000001') = '10000000-0000-4000-8000-000000000006'
  and (select mots_par_minute from public.mon_journal() where id = 'd1000000-0000-4000-8000-000000000001') = 131,
  'the duel: won, the other side by first name, the caller''s own take and measures');
select tests_journal.verifier((select issue from public.mon_journal() where id = 'de000000-0000-4000-8000-000000000001') = 'gagnee'
  and (select duree_parole_s from public.mon_journal() where id = 'de000000-0000-4000-8000-000000000001') = 245,
  'the debate: the verdict of its debrief and the time spoken');
select tests_journal.verifier((select mots_par_minute from public.mon_journal() where id = 'f0000000-0000-4000-8000-000000000002') is null
  and (select bequilles from public.mon_journal() where id = 'f0000000-0000-4000-8000-000000000002') = 4
  and (select sous_titre from public.mon_journal() where id = 'f0000000-0000-4000-8000-000000000001') is not null
  and (select rang from public.mon_journal() where id = 'f0000000-0000-4000-8000-000000000001') = 2,
  'a scene: its place, its difficulty, a malformed measure read as nothing');

-- Pages of two: they rebuild the whole journal, in order, without a hole or a repeat, across
-- the two scenes of the same instant.
create temp table pages (n integer, id uuid, quand timestamptz);
do $$
declare
  v_avant timestamptz := null;
  v_avant_id uuid := null;
  v_page integer := 0;
  v_ligne record;
  v_lues integer;
begin
  loop
    v_page := v_page + 1;
    v_lues := 0;
    for v_ligne in select * from public.mon_journal(v_avant, 2, v_avant_id) loop
      insert into pages values (v_page, v_ligne.id, v_ligne.quand);
      v_avant := v_ligne.quand;
      v_avant_id := v_ligne.id;
      v_lues := v_lues + 1;
    end loop;
    exit when v_lues < 2 or v_page > 20;
  end loop;
end $$;
select tests_journal.verifier((select count(*) from pages) = 9 and (select count(distinct id) from pages) = 9,
  'pages of two give the nine rows once each');
select tests_journal.verifier((select array_agg(id order by n, quand desc, id desc) from pages) = (select array_agg(id) from public.mon_journal()),
  'pages keep the order of the whole journal');
select tests_journal.verifier((select count(*) from public.mon_journal((select t from instant), 30, null)) = 7,
  'without an id, a page starts strictly before the instant');

-- The family filter and the chips.
select tests_journal.verifier((select count(*) from public.mon_journal(null, 30, null, 'ville')) = 3
  and (select count(*) from public.mon_journal(null, 30, null, 'defis')) = 3
  and (select count(*) from public.mon_journal(null, 30, null, 'arene')) = 2
  and (select count(*) from public.mon_journal(null, 30, null, 'debats')) = 1,
  'each family holds its own rows');
select tests_journal.verifier(public.mon_journal_familles() = array['ville', 'defis', 'arene', 'debats'],
  'every family of A has a chip');

-- The progress summary counts the city.
select 'resume de A' as verif, public.resume_progres() -> 'mois' as mois, public.resume_progres() -> 'ensemble' as ensemble, public.resume_progres() -> 'debit_recent' as debit;
select tests_journal.verifier((public.resume_progres() #>> '{mois,parties}')::int = 3
  and (public.resume_progres() #>> '{mois,scenes_gagnees}')::int = 1
  and (public.resume_progres() #>> '{ensemble,parties}')::int = 3
  and (public.resume_progres() #>> '{ensemble,debats}')::int = 1,
  'the month and the whole count scenes and debates');
select tests_journal.verifier((public.resume_progres() #>> '{debit_recent,valeur}')::numeric = 128,
  'the most recent pace is the spoken scene of an hour ago, the malformed one is skipped');
reset role;

-- B sees only B.
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","app_metadata":{"role":"utilisateur"}}', false);
select tests_journal.verifier((select count(*) from public.mon_journal()) = 2, 'B reads two rows: the scene and the duel');
select tests_journal.verifier((select issue from public.mon_journal() where genre = 'duel') = 'perdue'
  and (select sous_titre from public.mon_journal() where genre = 'duel') = 'Alice',
  'B lost the duel to Alice');
select tests_journal.verifier(public.mon_journal_familles() = array['ville', 'arene'], 'B has two chips');
reset role;

-- A Ville-only person, before anything.
select tests_journal.verifier((public.resume_progres_de('22222222-2222-2222-2222-222222222222', current_date) #>> '{ensemble,prises}')::int = 1
  and (public.resume_progres_de('22222222-2222-2222-2222-222222222222', current_date) -> 'premiere') = 'null'::jsonb,
  'B has no analysed take of their own but one duel take, and the summary still answers');

select 'journal: toutes les vérifications passent' as verif;
