-- La Ville on its real content, as a signed-in person: what is visible, a private scenario, points
-- paid once per difficulty, the streak, ma_ville() and the scenes of an activity.
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@x.fr'), ('22222222-2222-2222-2222-222222222222', 'b@x.fr');
insert into public.reponses_accueil (utilisateur_id, contexte, blocage, objectif) values ('11111111-1111-1111-1111-111111111111', 'travail', 'trac', 'clarte');

select 'contenu' as verif,
  (select count(*) from public.personnages) as personnages,
  (select count(*) from public.lieux) as lieux,
  (select count(*) from public.activites) as activites,
  (select count(*) from public.scenarios) as scenarios,
  (select count(*) from public.scenarios where not provisoire) as non_provisoires;

-- B prepares a real moment of their own: nobody else sees it.
insert into public.scenarios (cle, activite_id, titre, contenu, origine, proprietaire_id, provisoire)
  select 'perso_b', a.id, 'Mon entretien', s.contenu, 'personnel', '22222222-2222-2222-2222-222222222222', false
    from public.activites a join public.scenarios s on s.cle = 'entretien_banque' where a.cle = 'entretien' limit 1;

set role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","app_metadata":{"role":"utilisateur"}}', false);
select 'scenarios visibles par A (sans celui de B)' as verif, count(*) as n from public.scenarios;
insert into public.parties (utilisateur_id, scenario_id, activite_id, rang, issue, duree_s, joue_le, fuseau_horaire)
  select '11111111-1111-1111-1111-111111111111', s.id, s.activite_id, 1, 'gagnee', 80, now(), 'Europe/Paris' from public.scenarios s where s.cle = 'coq';
insert into public.parties (utilisateur_id, scenario_id, activite_id, rang, issue, duree_s, joue_le, fuseau_horaire)
  select '11111111-1111-1111-1111-111111111111', s.id, s.activite_id, 1, 'gagnee', 75, now(), 'Europe/Paris' from public.scenarios s where s.cle = 'coq';
insert into public.parties (utilisateur_id, scenario_id, activite_id, rang, issue, duree_s, joue_le, fuseau_horaire)
  select '11111111-1111-1111-1111-111111111111', s.id, s.activite_id, 2, 'gagnee', 70, now(), 'Europe/Paris' from public.scenarios s where s.cle = 'coq';
select 'mouvements ville de A (2 attendus, 50 points)' as verif, count(*) as n, sum(montant) as total from public.mouvements_points where motif = 'ville';
select 'lieux ouverts pour A' as verif, string_agg(l ->> 'cle', ', ' order by (l ->> 'ordre')::int) as ouverts
  from jsonb_array_elements(public.ma_ville() -> 'lieux') l where (l ->> 'ouvert')::boolean;
select 'carriere avocat de A' as verif, c -> 'reputation' as reputation, c -> 'rang' as rang
  from jsonb_array_elements(public.ma_ville() -> 'carrieres') c where c ->> 'cle' = 'avocat';
select 'affaire du jour' as verif, public.ma_ville() -> 'affaire_du_jour' ->> 'titre' as titre;
select 'scenes de plaider' as verif, jsonb_array_length(public.scenarios_activite((select id from public.activites where cle = 'plaider'))) as n;
select 'serie de A (1 attendu)' as verif, public.ma_serie() ->> 'courante' as courante;
reset role;

set role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","app_metadata":{"role":"utilisateur"}}', false);
select 'scenarios visibles par B (un de plus que A)' as verif, count(*) as n from public.scenarios;
select 'parties de A visibles par B (0 attendu)' as verif, count(*) as n from public.parties;
reset role;

-- The written retour of a play: added once, by its owner only (completer_partie). A person may
-- never update a play otherwise.
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","app_metadata":{"role":"utilisateur"}}', false);
insert into public.parties (id, utilisateur_id, scenario_id, activite_id, rang, issue, duree_s, resultat, joue_le, fuseau_horaire)
  select '33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', s.id, s.activite_id, 3, 'perdue', 64,
         '{"etapes":[{"mecanique":"plaider","gagnee":false,"lignes":[{"texte":"Manquée : Fernand depuis 2015","ok":false}],"phrases":[{"t":4.2,"texte":"je défends Mme Fontaine"}]}],"conseil":"Commence par la date.","decision":null}'::jsonb,
         now(), 'Europe/Paris'
    from public.scenarios s where s.cle = 'coq';
reset role;

set role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","app_metadata":{"role":"utilisateur"}}', false);
select 'retour pose par B sur la partie de A (false attendu)' as verif,
  public.completer_partie('33333333-3333-3333-3333-333333333333', '{"version":1,"bilan":"Intrus.","forces":[],"a_reprendre":[],"levier":null}'::jsonb) as ok;
reset role;

set role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","app_metadata":{"role":"utilisateur"}}', false);
select 'retour pose par A (true attendu)' as verif,
  public.completer_partie('33333333-3333-3333-3333-333333333333', '{"version":1,"bilan":"Premier.","forces":[],"a_reprendre":[],"levier":null}'::jsonb) as ok;
select 'retour pose une seconde fois (false attendu)' as verif,
  public.completer_partie('33333333-3333-3333-3333-333333333333', '{"version":1,"bilan":"Second.","forces":[],"a_reprendre":[],"levier":null}'::jsonb) as ok;
update public.parties set resultat = '{}'::jsonb, issue = 'gagnee' where id = '33333333-3333-3333-3333-333333333333';
select 'partie de A apres tout (Premier., perdue, conseil garde attendus)' as verif,
  resultat -> 'retour' ->> 'bilan' as bilan, issue, resultat ->> 'conseil' as conseil,
  resultat -> 'etapes' -> 0 -> 'phrases' -> 0 ->> 'texte' as phrase
  from public.parties where id = '33333333-3333-3333-3333-333333333333';
select 'mouvements ville de A apres le retour (toujours 2)' as verif, count(*) as n from public.mouvements_points where motif = 'ville';
reset role;
select 'execution de completer_partie par anon (false attendu)' as verif,
  has_function_privilege('anon', 'public.completer_partie(uuid, jsonb)', 'execute') as anon,
  has_function_privilege('authenticated', 'public.completer_partie(uuid, jsonb)', 'execute') as authentifie;

-- The spoken scenes of the day (formules.scenes_parlees_par_jour): Gratuit gives 3, a silent play
-- is never counted, a play of yesterday is not today's, and the count is read through ma_ville().
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","app_metadata":{"role":"utilisateur"}}', false);
insert into public.parties (utilisateur_id, scenario_id, activite_id, rang, issue, duree_s, parlee, joue_le, fuseau_horaire)
  select '22222222-2222-2222-2222-222222222222', s.id, s.activite_id, 1, 'perdue', 60, true, now(), 'Europe/Paris' from public.scenarios s where s.cle = 'coq';
insert into public.parties (utilisateur_id, scenario_id, activite_id, rang, issue, duree_s, parlee, joue_le, fuseau_horaire)
  select '22222222-2222-2222-2222-222222222222', s.id, s.activite_id, 1, 'gagnee', 40, false, now(), 'Europe/Paris' from public.scenarios s where s.cle = 'coq';
insert into public.parties (utilisateur_id, scenario_id, activite_id, rang, issue, duree_s, parlee, joue_le, fuseau_horaire)
  select '22222222-2222-2222-2222-222222222222', s.id, s.activite_id, 1, 'perdue', 60, true, now() - interval '1 day', 'Europe/Paris' from public.scenarios s where s.cle = 'coq';
select 'voix haute de B (par_jour 3, jouees 1 attendus)' as verif, public.ma_ville() -> 'voix_haute' as voix_haute;
reset role;
select 'formules (gratuit 3, complet 0 attendus)' as verif,
  string_agg(cle || '=' || scenes_parlees_par_jour, ', ' order by ordre) as scenes from public.formules;
select 'execution de scenes_parlees_du_jour (false, false attendus)' as verif,
  has_function_privilege('anon', 'public.scenes_parlees_du_jour(uuid)', 'execute') as anon,
  has_function_privilege('authenticated', 'public.scenes_parlees_du_jour(uuid)', 'execute') as authentifie;

-- Where to start (20261124130000): three places, plus the door of the onboarding context, then one
-- place per win; the whole city in test mode; the skills of the scenes won; the last scene played;
-- the day's case silent once the spoken scenes of the day are used up.
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","app_metadata":{"role":"utilisateur"}}', false);
select 'lieux ouverts pour A, travail, 1 victoire (tribunal, cafe, chez_toi, telephone, bureau attendus)' as verif,
  string_agg(l ->> 'cle', ', ' order by (l ->> 'ordre')::int) as ouverts
  from jsonb_array_elements(public.ma_ville() -> 'lieux') l where (l ->> 'ouvert')::boolean;
select 'competences de A (coq gagnee en 2 : 2 points, 1 scene par competence)' as verif, public.ma_ville() -> 'competences' as competences,
  (select to_jsonb(competences) from public.activites a join public.scenarios s on s.activite_id = a.id where s.cle = 'coq') as attendues;
select 'reprendre de A' as verif, public.ma_ville() -> 'reprendre' ->> 'titre' as titre,
  public.ma_ville() -> 'reprendre' ->> 'issue' as issue, public.ma_ville() -> 'reprendre' ->> 'meilleur_rang' as meilleur_rang;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","app_metadata":{"role":"utilisateur"}}', false);
select 'lieux ouverts pour B, sans accueil, 1 victoire (tribunal, cafe, chez_toi, telephone attendus)' as verif,
  string_agg(l ->> 'cle', ', ' order by (l ->> 'ordre')::int) as ouverts
  from jsonb_array_elements(public.ma_ville() -> 'lieux') l where (l ->> 'ouvert')::boolean;
select 'affaire du jour de B, voix haute restante (une scene parlee possible)' as verif,
  (select public.scenario_parle(contenu) from public.scenarios where id = (public.ma_ville() -> 'affaire_du_jour' ->> 'scenario_id')::uuid) as parlee;
insert into public.parties (utilisateur_id, scenario_id, activite_id, rang, issue, duree_s, parlee, joue_le, fuseau_horaire)
  select '22222222-2222-2222-2222-222222222222', s.id, s.activite_id, 1, 'perdue', 60, true, now(), 'Europe/Paris' from public.scenarios s where s.cle = 'coq';
insert into public.parties (utilisateur_id, scenario_id, activite_id, rang, issue, duree_s, parlee, joue_le, fuseau_horaire)
  select '22222222-2222-2222-2222-222222222222', s.id, s.activite_id, 1, 'perdue', 60, true, now(), 'Europe/Paris' from public.scenarios s where s.cle = 'coq';
select 'affaire du jour de B, 3 scenes parlees jouees (false attendu)' as verif, public.ma_ville() -> 'voix_haute' as voix_haute,
  (select public.scenario_parle(contenu) from public.scenarios where id = (public.ma_ville() -> 'affaire_du_jour' ->> 'scenario_id')::uuid) as parlee;
select 'parlee de l''affaire du jour et de reprendre, lu de la scene (deux fois oui attendu)' as verif,
  (public.ma_ville() -> 'affaire_du_jour' ->> 'parlee')::boolean
    = (select public.scenario_parle(contenu) from public.scenarios where id = (public.ma_ville() -> 'affaire_du_jour' ->> 'scenario_id')::uuid) as jour,
  (public.ma_ville() -> 'reprendre' ->> 'parlee')::boolean
    = (select public.scenario_parle(contenu) from public.scenarios where id = (public.ma_ville() -> 'reprendre' ->> 'scenario_id')::uuid) as reprendre;
select 'parlees par activite, compte des scenes parlees (aucun ecart attendu)' as verif, count(*) as ecarts
  from jsonb_array_elements(public.ma_ville() -> 'activites') x
 where (x ->> 'parlees')::int <> (select count(*) from public.scenarios s
          where s.activite_id = (x ->> 'id')::uuid and s.actif and (s.proprietaire_id is null or s.proprietaire_id = auth.uid())
            and public.scenario_parle(s.contenu));
reset role;
update public.configuration set valeur = 'true'::jsonb where cle = 'ville_tout_ouvert';
set role authenticated;
select 'lieux ouverts pour B, ville_tout_ouvert (23 attendus)' as verif,
  count(*) filter (where (l ->> 'ouvert')::boolean) as ouverts, count(*) as lieux
  from jsonb_array_elements(public.ma_ville() -> 'lieux') l;
reset role;
update public.configuration set valeur = 'false'::jsonb where cle = 'ville_tout_ouvert';
select 'portes (bureau, fac, marche, parc attendus)' as verif, string_agg(cle, ', ' order by cle) as portes from public.lieux where porte;
select 'ville_tout_ouvert hors essai (false attendu)' as verif, (select valeur from public.configuration where cle = 'ville_tout_ouvert') as valeur;
select 'scenario_parle (true, false attendus)' as verif,
  public.scenario_parle('{"etapes":[{"mecanique":"couper"},{"mecanique":"plaider"}]}') as mixte,
  public.scenario_parle('{"etapes":[{"mecanique":"couper"}]}') as muet;

-- « Va à l'essentiel » (20261124110000): every superfluous piece of the bank says why it can go,
-- no needed piece carries a reason, and every piece of every passage is still there.
select 'raisons de couper (30 etapes, 169 raisons, 0 manquante, 0 sur un utile attendus)' as verif,
  count(distinct (s.cle, e.i)) as etapes,
  count(*) filter (where (g ->> 'superflu')::boolean and g ? 'pourquoi') as raisons,
  count(*) filter (where (g ->> 'superflu')::boolean and not g ? 'pourquoi') as manquantes,
  count(*) filter (where not (g ->> 'superflu')::boolean and g ? 'pourquoi') as sur_utile
  from public.scenarios s
  cross join lateral jsonb_array_elements(s.contenu -> 'etapes') with ordinality as e(etape, i)
  cross join lateral jsonb_array_elements(e.etape -> 'passages') as p(passage)
  cross join lateral jsonb_array_elements(p.passage -> 'segments') as g
  where e.etape ->> 'mecanique' = 'couper';
