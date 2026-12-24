-- ---------------------------------------------------------------------------------------------
-- ma_ville() says whether a scene is spoken, read from the scene itself (`scenario_parle`, the
-- function that already orders the day's case), so no screen guesses it from the activity's
-- mechanic. On 2026-12-24 the home labelled « Le concert du samedi » « Juger · Sans parler »
-- while its sheet said « À voix haute »: a « Juger » scene can end on a sentence said aloud.
--   affaire_du_jour.parlee, reprendre.parlee: the scene has a step played aloud.
--   activites[].parlees: how many of its visible scenes are spoken, next to `scenarios`.
-- Faithful copy of 20261127100000_le_quartier.sql otherwise.
-- ---------------------------------------------------------------------------------------------

create or replace function public.ma_ville()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_contexte text;
  v_victoires integer;
  v_carrieres jsonb;
  v_lieux jsonb;
  v_activites jsonb;
  v_relations jsonb;
  v_jour jsonb;
  v_competences jsonb;
  v_reprendre jsonb;
  v_tz text;
  v_tout_ouvert boolean;
  v_par_jour integer;
  v_jouees integer;
begin
  if v_uid is null then raise exception 'non_authentifie' using errcode = '42501'; end if;
  v_tz := public.fuseau_de(v_uid);
  select contexte into v_contexte from public.reponses_accueil where utilisateur_id = v_uid;
  select count(distinct scenario_id) into v_victoires
    from public.parties where utilisateur_id = v_uid and issue = 'gagnee';
  select coalesce((select (valeur #>> '{}')::boolean from public.configuration
                    where cle = 'ville_tout_ouvert'), false)
    into v_tout_ouvert;
  v_par_jour := coalesce((public.droits_formule(v_uid)).scenes_parlees_par_jour, 0);
  v_jouees := public.scenes_parlees_du_jour(v_uid);

  select coalesce(jsonb_agg(jsonb_build_object(
      'cle', c.cle, 'nom', c.nom, 'lieu', c.lieu, 'rangs', c.rangs,
      'reputation', k.reputation,
      'rang', k.rang
    ) order by c.cle), '[]'::jsonb)
    into v_carrieres
    from public.carrieres c
    join public.carrieres_de(v_uid) k on k.carriere = c.cle;

  select coalesce(jsonb_agg(jsonb_build_object(
      'cle', l.cle, 'nom', l.nom, 'description', l.description, 'contexte', l.contexte,
      'carriere', l.carriere, 'hote', l.hote, 'bloc', to_jsonb(l.bloc), 'reglages', l.reglages,
      'ouverture', l.ouverture, 'ordre', l.ordre,
      'ouvert', coalesce(
        v_tout_ouvert
        or (l.porte and l.contexte = v_contexte)
        or l.ouverture ->> 'genre' = 'toujours'
        or (l.ouverture ->> 'genre' = 'victoires' and v_victoires >= (l.ouverture ->> 'n')::integer)
        or (l.ouverture ->> 'genre' = 'rang' and exists (
              select 1 from jsonb_array_elements(v_carrieres) c
               where c ->> 'cle' = l.ouverture ->> 'carriere'
                 and (c ->> 'rang')::integer >= (l.ouverture ->> 'rang')::integer)),
        false
      )
    ) order by l.ordre, l.cle), '[]'::jsonb)
    into v_lieux
    from public.lieux l where l.actif;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id, 'cle', a.cle, 'lieu', a.lieu, 'titre', a.titre, 'description', a.description,
      'mecanique', a.mecanique, 'competences', to_jsonb(a.competences), 'ordre', a.ordre,
      'scenarios', (select count(*) from public.scenarios s
                     where s.activite_id = a.id and s.actif and (s.publie_le is null or s.publie_le <= now())
                       and (s.proprietaire_id is null or s.proprietaire_id = v_uid)),
      'parlees', (select count(*) from public.scenarios s
                   where s.activite_id = a.id and s.actif and (s.publie_le is null or s.publie_le <= now())
                     and (s.proprietaire_id is null or s.proprietaire_id = v_uid)
                     and public.scenario_parle(s.contenu)),
      'gagnes', (select count(distinct p.scenario_id) from public.parties p
                  where p.utilisateur_id = v_uid and p.activite_id = a.id and p.issue = 'gagnee')
    ) order by a.lieu, a.ordre), '[]'::jsonb)
    into v_activites
    from public.activites a where a.actif;

  -- Friendship: the distinct scenarios won with each character on stage.
  select coalesce(jsonb_object_agg(d.personnage, d.n), '{}'::jsonb) into v_relations
    from (
      select x ->> 'personnage' as personnage, count(distinct g.scenario_id)::integer as n
        from (select distinct scenario_id from public.parties
               where utilisateur_id = v_uid and issue = 'gagnee') g
        join public.scenarios s on s.id = g.scenario_id
        cross join lateral jsonb_array_elements(s.contenu -> 'decor' -> 'distribution') x
       group by 1
    ) d;

  -- The day's case: a public scenario of an open place, not yet won. Playable first (a silent
  -- one once the day's spoken scenes are used up), then a game the person has never tried, in
  -- the order of the places and of their games, then a draw that holds all day.
  select jsonb_build_object('scenario_id', s.id, 'activite_id', s.activite_id, 'titre', s.titre,
                            'accroche', s.contenu ->> 'accroche', 'lieu', a.lieu,
                            'parlee', public.scenario_parle(s.contenu))
    into v_jour
    from public.scenarios s
    join public.activites a on a.id = s.activite_id and a.actif
    join public.lieux l on l.cle = a.lieu
   where s.actif and s.proprietaire_id is null and (s.publie_le is null or s.publie_le <= now())
     and exists (select 1 from jsonb_array_elements(v_lieux) x where x ->> 'cle' = a.lieu and (x ->> 'ouvert')::boolean)
     and not exists (select 1 from public.parties p where p.utilisateur_id = v_uid and p.scenario_id = s.id and p.issue = 'gagnee')
   order by
     (v_par_jour > 0 and v_jouees >= v_par_jour and public.scenario_parle(s.contenu)),
     exists (select 1 from public.parties p where p.utilisateur_id = v_uid and p.activite_id = a.id),
     l.ordre, a.ordre,
     md5(s.id::text || public.jour_local(now(), v_tz)::text)
   limit 1;

  -- Per skill, the distinct scenes won with it, each worth the best difficulty won (1 to 4).
  select coalesce(jsonb_agg(jsonb_build_object('competence', k.competence, 'points', k.points,
                                               'scenes', k.scenes) order by k.points desc, k.competence), '[]'::jsonb)
    into v_competences
    from public.competences_de(v_uid) k;

  -- The last scene played these three days, with the best difficulty won on it.
  select jsonb_build_object(
           'scenario_id', p.scenario_id, 'titre', s.titre, 'lieu', a.lieu,
           'activite_id', a.id, 'activite', a.titre, 'rang', p.rang, 'issue', p.issue, 'joue_le', p.joue_le,
           'parlee', public.scenario_parle(s.contenu),
           'meilleur_rang', (select max(q.rang) from public.parties q
                              where q.utilisateur_id = v_uid and q.scenario_id = p.scenario_id
                                and q.issue = 'gagnee'))
    into v_reprendre
    from public.parties p
    join public.scenarios s on s.id = p.scenario_id and s.actif
    join public.activites a on a.id = s.activite_id and a.actif
   where p.utilisateur_id = v_uid and p.issue <> 'interrompue'
     and p.joue_le > now() - interval '3 days'
     and (s.proprietaire_id is null or s.proprietaire_id = v_uid)
   order by p.joue_le desc
   limit 1;

  return jsonb_build_object(
    'lieux', v_lieux,
    'activites', v_activites,
    'carrieres', v_carrieres,
    'relations', v_relations,
    'victoires', v_victoires,
    'affaire_du_jour', v_jour,
    'voix_haute', jsonb_build_object('par_jour', v_par_jour, 'jouees', v_jouees),
    'competences', v_competences,
    'reprendre', v_reprendre
  );
end;
$$;

grant execute on function public.ma_ville() to authenticated;
revoke execute on function public.ma_ville() from public, anon;
