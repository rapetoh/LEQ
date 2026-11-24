-- ---------------------------------------------------------------------------------------------
-- La Ville : par où commencer, ce qu'on y apprend, où on en est.
--
-- Meeting of 2026-11-14, Rebecca playing the city: everything was open at once (nine to twelve
-- places for a new person: six always open, plus every place of their onboarding context), so
-- nobody knew where to start; nothing said what a game teaches; the home screen did not say
-- where the person stood. Decisions of 2026-11-24 (docs/OPEN-INPUTS.md):
--
-- 1. A new person finds three places open (home, the café, the phone in their pocket) plus the
--    one place of their onboarding context marked `porte`; every other place opens with their
--    wins, one at a time. `contexte` no longer opens every place of a context, only its door.
-- 2. `configuration.ville_tout_ouvert` opens the whole city to everyone: true on the hosted
--    project while the plan limits are lifted for testing (it follows them below), false before
--    the store, with `supabase/tests/activer-essai.mjs --eteindre`.
-- 3. `ma_ville()` returns `competences` (per skill: the points of the distinct scenes won, each
--    worth the best difficulty won, and how many) and `reprendre` (the last scene played), and
--    the day's case points to a game the person has not tried yet, in the order of the places,
--    and to a silent scene when their spoken scenes of the day are used up.
-- ---------------------------------------------------------------------------------------------

alter table public.lieux add column if not exists porte boolean not null default false;
comment on column public.lieux.porte is
  'Ouvert dès le départ pour qui a donné ce contexte à l''accueil. Un lieu par contexte.';

update public.lieux set porte = (cle in ('parc', 'marche', 'bureau', 'fac'));

-- The order the city opens in. Only the places nobody edited: Rebecca's own settings stay.
update public.lieux l
   set ouverture = case o.n when 0 then '{"genre": "toujours"}'::jsonb
                            else jsonb_build_object('genre', 'victoires', 'n', o.n) end
  from (values ('chez_toi', 0), ('cafe', 0), ('telephone', 0),
               ('tribunal', 1), ('parc', 2), ('gare', 3), ('marche', 4), ('restaurant', 5),
               ('theatre', 6), ('bibliotheque', 7), ('salle_des_fetes', 8), ('bureau', 9),
               ('ecole', 10), ('radio', 11), ('cabinet', 12), ('fac', 14), ('banque', 16),
               ('incubateur', 18), ('musee', 20), ('mairie', 22), ('stade', 24),
               ('studio_tv', 27), ('auditorium', 30)) as o(cle, n)
 where l.cle = o.cle and l.provisoire;

insert into public.configuration (cle, type, valeur, description)
select 'ville_tout_ouvert', 'booleen',
       to_jsonb(coalesce((select etapes_par_jour = 0 from public.formules where cle = 'gratuit'), false)),
       'Tous les lieux de la ville ouverts pour tout le monde, pour essayer'
on conflict (cle) do nothing;

/** True when a scenario has a step played aloud: it counts as a spoken scene. */
create or replace function public.scenario_parle(p_contenu jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select exists (
    select 1 from jsonb_array_elements(coalesce(p_contenu -> 'etapes', '[]'::jsonb)) e
     where not (e ->> 'mecanique') = any (array['choisir', 'juger', 'ordonner', 'reperer',
       'observer', 'couper', 'reflexe', 'ecouter_ton', 'lire_salle', 'pauses', 'memoire', 'tri'])
  );
$$;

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
      'reputation', coalesce(r.reputation, 0),
      'rang', (select coalesce(max((x ->> 'rang')::integer), 1) from jsonb_array_elements(c.rangs) x
                where (x ->> 'seuil')::integer <= coalesce(r.reputation, 0))
    ) order by c.cle), '[]'::jsonb)
    into v_carrieres
    from public.carrieres c
    left join public.reputations_de(v_uid) r on r.carriere = c.cle;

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
                            'accroche', s.contenu ->> 'accroche', 'lieu', a.lieu)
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
    from (
      select c.competence, sum(g.rang)::integer as points, count(*)::integer as scenes
        from (select p.scenario_id, max(p.rang) as rang
                from public.parties p
               where p.utilisateur_id = v_uid and p.issue = 'gagnee'
               group by p.scenario_id) g
        join public.scenarios s on s.id = g.scenario_id
        join public.activites a on a.id = s.activite_id
        cross join lateral unnest(a.competences) as c(competence)
       group by c.competence
    ) k;

  -- The last scene played these three days, with the best difficulty won on it.
  select jsonb_build_object(
           'scenario_id', p.scenario_id, 'titre', s.titre, 'lieu', a.lieu,
           'activite_id', a.id, 'activite', a.titre, 'rang', p.rang, 'issue', p.issue, 'joue_le', p.joue_le,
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
