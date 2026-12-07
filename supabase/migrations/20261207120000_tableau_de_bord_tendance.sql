-- The home shows the trend and the scenes to review (2026-12-07).
--
-- Rebecca's home gave four numbers since Monday and nothing to read them against: on a Monday
-- morning every one is 0, which says nothing about the product. `semaines` carries the last eight
-- weeks, oldest first and the current one last, with the same four counts as `semaine`, so the
-- page draws each count over eight weeks and names last week's.
--
-- `a_ecrire.scenes` counts the scenes of La Ville's bank still to review, as the Scènes page does
-- (`etatScene`, `chargerScenes`): a scene of the bank still `provisoire`, private ones apart.
--
-- Faithful copy of 20261114120000_tableau_de_bord_la_ville.sql otherwise; `semaine` stays for the
-- admin bundle already served until the new one is.

create or replace function public.tableau_de_bord()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_debut_semaine timestamptz := date_trunc('week', now());
  v_debut_mois timestamptz := date_trunc('month', now());
  v_plafond_annonces integer;
  v_sujet public.sujets_arene;
begin
  if not (select public.est_admin()) then raise exception 'admin only' using errcode = '42501'; end if;

  select coalesce((valeur #>> '{}')::integer, 2) into v_plafond_annonces
    from public.configuration where cle = 'plafond_annonces_par_mois';
  select * into v_sujet from public.sujet_arene_actif();

  return jsonb_build_object(
    'a_traiter', jsonb_build_object(
      'moderation', (select count(*) from public.prises_publiques where statut = 'signalee'),
      'echanges', (select count(*) from public.echanges_recompenses where statut = 'a_traiter'),
      -- One per person, as the page groups them: a person who asked three times is one copy to send.
      'demandes_donnees', (select count(distinct utilisateur_id) from public.demandes_export where traitee_le is null)),
    'semaine', jsonb_build_object(
      'prises', (select count(*) from public.tentatives where cree_le >= v_debut_semaine),
      'personnes', (select count(*) from (
                      select utilisateur_id from public.tentatives
                       where cree_le >= v_debut_semaine
                      union
                      select utilisateur_id from public.parties
                       where cree_le >= v_debut_semaine and parlee) qui),
      'defis_valides', (select count(*) from public.tentatives
                         where cree_le >= v_debut_semaine and resultat = 'etape_validee'),
      'parties', (select count(*) from public.parties where cree_le >= v_debut_semaine),
      'comptes', (select count(*) from public.profils where cree_le >= v_debut_semaine)),
    'semaines', (select jsonb_agg(jsonb_build_object(
        'debut', s.debut,
        'prises', (select count(*) from public.tentatives t
                    where t.cree_le >= s.debut and t.cree_le < s.debut + interval '1 week'),
        'personnes', (select count(*) from (
                        select t.utilisateur_id from public.tentatives t
                         where t.cree_le >= s.debut and t.cree_le < s.debut + interval '1 week'
                        union
                        select p.utilisateur_id from public.parties p
                         where p.cree_le >= s.debut and p.cree_le < s.debut + interval '1 week'
                           and p.parlee) qui),
        'defis_valides', (select count(*) from public.tentatives t
                           where t.cree_le >= s.debut and t.cree_le < s.debut + interval '1 week'
                             and t.resultat = 'etape_validee'),
        'parties', (select count(*) from public.parties p
                     where p.cree_le >= s.debut and p.cree_le < s.debut + interval '1 week'),
        'comptes', (select count(*) from public.profils pr
                     where pr.cree_le >= s.debut and pr.cree_le < s.debut + interval '1 week'))
        order by s.debut)
      from generate_series(v_debut_semaine - interval '7 weeks', v_debut_semaine, interval '1 week') as s(debut)),
    'etat', jsonb_build_object(
      'drapeaux', coalesce((select jsonb_object_agg(cle, actif) from public.drapeaux), '{}'::jsonb),
      'sujet_arene', case when v_sujet.id is null then null else jsonb_build_object(
        'texte', v_sujet.texte,
        'jour', greatest(1, least(7, (extract(day from now() - v_sujet.actif_le)::int + 1)))) end,
      'annonces_ce_mois', (select count(*) from public.annonces where envoyee_le >= v_debut_mois),
      'plafond_annonces', coalesce(v_plafond_annonces, 2),
      'grille_publiee', exists (select 1 from public.grilles where publiee_le is not null)),
    'a_ecrire', jsonb_build_object(
      'defis', (select count(*) from public.defis where provisoire and actif),
      'exercices', (select count(*) from public.exercices where provisoire and actif),
      'recompenses', (select count(*) from public.recompenses where provisoire and actif),
      'sujets_arene', (select count(*) from public.sujets_arene where provisoire and actif),
      'theses', (select count(*) from public.theses where provisoire and actif),
      'scenes', (select count(*) from public.scenarios
                  where proprietaire_id is null and origine = 'banque' and provisoire)));
end;
$$;
revoke execute on function public.tableau_de_bord() from public, anon;
grant execute on function public.tableau_de_bord() to authenticated;
