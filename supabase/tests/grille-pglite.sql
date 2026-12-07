-- Publishing the grid (publier_grille) and the published version frozen
-- (migration 20261206194000_grille_publiee_figee) on PGlite. Every check raises on failure, so
--   node supabase/tests/rejouer-pglite.mjs supabase/tests/grille-pglite.sql
-- exits non-zero when one fails.   A = 11111111-…, admin = 44444444-…

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@x.fr'),
  ('44444444-4444-4444-4444-444444444444', 'admin@x.fr');
update public.profils set role = 'admin' where id = '44444444-4444-4444-4444-444444444444';

create schema tests_grille;
grant usage on schema tests_grille to authenticated;
create function tests_grille.verifier(p_vrai boolean, p_message text) returns void
language plpgsql as $$
begin
  if p_vrai is not true then raise exception 'ECHEC grille: %', p_message; end if;
end; $$;
create function tests_grille.erreur(p_sql text) returns text
language plpgsql as $$
begin
  execute p_sql;
  return null;
exception when others then
  return sqlstate || ' ' || sqlerrm;
end; $$;
grant execute on all functions in schema tests_grille to authenticated;

insert into public.grilles (id, version) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 1),
  ('aaaaaaaa-0000-4000-8000-000000000002', 2);
insert into public.criteres_grille (grille_id, cle, nom, definition, source, regle, ordre) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'debit', 'Débit', 'La vitesse.', 'mesure',
   '{"version": 1, "score_max": 5, "elements": []}', 1),
  ('aaaaaaaa-0000-4000-8000-000000000001', 'usage_je', 'Usage du « je »', 'Le je.', 'jugement',
   '{"version": 1, "score_max": 5, "elements": []}', 2);

-- A person cannot publish -------------------------------------------------------------------------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","app_metadata":{"role":"utilisateur"}}', false);
select tests_grille.verifier(
  tests_grille.erreur($$ select public.publier_grille('aaaaaaaa-0000-4000-8000-000000000001') $$) like '42501%',
  'une personne publie la grille');
reset role;

-- The admin publishes only a complete grid --------------------------------------------------------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated","app_metadata":{"role":"admin"}}', false);
select tests_grille.verifier(
  tests_grille.erreur($$ select public.publier_grille('aaaaaaaa-0000-4000-8000-000000000002') $$) like '%grille_vide%',
  'une grille vide est publiée');
select tests_grille.verifier(
  tests_grille.erreur($$ select public.publier_grille('aaaaaaaa-0000-4000-8000-000000000001') $$) like '%exemples_manquants: usage_je%',
  'un axe jugé sans exemples est publié, ou son nom manque');
update public.criteres_grille set exemple_cinq = 'Une prise à cinq.', exemple_deux = 'Une prise à deux.'
 where cle = 'usage_je';
select tests_grille.verifier(
  tests_grille.erreur($$ select public.publier_grille('aaaaaaaa-0000-4000-8000-000000000001') $$) is null,
  'une grille complète ne se publie pas');
select tests_grille.verifier(
  (select publiee_le is not null from public.grilles where version = 1), 'la version 1 n''est pas publiée');

-- Published, it no longer moves -------------------------------------------------------------------
select tests_grille.verifier(
  tests_grille.erreur($$ update public.criteres_grille set nom = 'Autre' where cle = 'debit' $$) like '%grille_publiee%',
  'un critère publié se modifie');
select tests_grille.verifier(
  tests_grille.erreur($$ delete from public.criteres_grille where cle = 'debit' $$) like '%grille_publiee%',
  'un critère publié se supprime');
select tests_grille.verifier(
  tests_grille.erreur($$ insert into public.criteres_grille (grille_id, cle, nom, definition, regle, ordre)
      values ('aaaaaaaa-0000-4000-8000-000000000001', 'neuf', 'Neuf', 'Neuf.', '{"version": 1, "score_max": 5, "elements": []}', 3) $$) like '%grille_publiee%',
  'un critère s''ajoute à une version publiée');
select tests_grille.verifier(
  tests_grille.erreur($$ update public.grilles set publiee_le = null where version = 1 $$) like '%grille_publiee%',
  'une version publiée se retire');
select tests_grille.verifier(
  tests_grille.erreur($$ delete from public.grilles where version = 1 $$) like '%grille_publiee%',
  'une version publiée se supprime');
select tests_grille.verifier(
  tests_grille.erreur($$ update public.grilles set notes = 'relue' where version = 1 $$) is null,
  'les notes d''une version publiée ne s''écrivent plus');
select tests_grille.verifier(
  (select count(*) = 2 from public.criteres_grille where grille_id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  'la version publiée a changé');

-- A draft stays entirely editable -----------------------------------------------------------------
select tests_grille.verifier(
  tests_grille.erreur($$ insert into public.criteres_grille (grille_id, cle, nom, definition, regle, ordre)
      values ('aaaaaaaa-0000-4000-8000-000000000002', 'debit', 'Débit', 'La vitesse.', '{"version": 1, "score_max": 5, "elements": []}', 1) $$) is null,
  'un brouillon refuse un critère');
select tests_grille.verifier(
  tests_grille.erreur($$ update public.criteres_grille set nom = 'Débit et rythme' where grille_id = 'aaaaaaaa-0000-4000-8000-000000000002' $$) is null,
  'un brouillon refuse une modification');
select tests_grille.verifier(
  tests_grille.erreur($$ delete from public.grilles where version = 2 $$) is null,
  'un brouillon refuse d''être supprimé');
reset role;

select 'grille : toutes les vérifications passent' as resultat;
