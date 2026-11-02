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
