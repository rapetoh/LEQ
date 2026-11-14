-- The dashboard counts La Ville (2026-11-14).
--
-- With La Ville on, people speak in the city's scenes, which are written to `parties`, not to
-- `tentatives`. The week on Rebecca's home counted only `tentatives`: on 2026-11-14 it read « 0
-- Personnes qui ont parlé » while three people had played fourteen scenes since Monday. The week
-- now carries the scenes played, and a person who spoke counts once whether they spoke in a
-- scene, an Arena take, a duel or their first take. A scene played without speaking (the silent
-- games) is a scene played, not a person who spoke. The copies of data to send count people, as
-- the page that lists them does since it groups a person's repeated requests.
--
-- Faithful copy of 20260917000000_arene_publiee_sur_envoi.sql otherwise.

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
      'theses', (select count(*) from public.theses where provisoire and actif)));
end;
$$;
revoke execute on function public.tableau_de_bord() from public, anon;
grant execute on function public.tableau_de_bord() to authenticated;

-- The week's scenes are counted from their creation, as the takes are.
create index if not exists parties_cree_le_idx on public.parties (cree_le);
