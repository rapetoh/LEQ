-- ---------------------------------------------------------------------------------------------
-- Les scènes à voix haute par jour, par formule.
--
-- With La Ville the défis left the application, and with them the only daily limit a tier had:
-- every tier gave the whole city, so Gratuit and Complet differed only by the face-à-face.
-- Decision of 2026-11-14 (Roch agreed): a tier sets how many spoken scenes a day it gives, 0 for
-- no limit. Gratuit gives 3, Complet has no limit, and a scene played without speaking is never
-- counted. A spoken scene is the only one that costs: each phrase goes to the judge of phrases
-- and each spoken scene gets a written retour.
--
-- A scene counts when it ends (the row of `parties`), so the one under way always plays to its
-- end. The phone stops the next one before it starts, from `ma_ville().voix_haute`; the server
-- refuses the judging of its phrases (`/ville/phrase`, `/ville/replique`) by the same count.
-- ---------------------------------------------------------------------------------------------

alter table public.formules
  add column if not exists scenes_parlees_par_jour integer not null default 0
    check (scenes_parlees_par_jour >= 0);
comment on column public.formules.scenes_parlees_par_jour is
  'Scènes de La Ville jouées à voix haute par jour. 0 : sans limite. Les scènes sans parler ne comptent pas.';

-- Gratuit gives 3. While the plan limits are lifted for testing (`supabase/tests/activer-essai.mjs`
-- puts the free plan's daily steps at 0 on the hosted project), it stays without a limit like the
-- rest, and `activer-essai.mjs --eteindre` puts it at 3 with everything else.
update public.formules
   set scenes_parlees_par_jour = case when etapes_par_jour = 0 then 0 else 3 end
 where cle = 'gratuit';

/** The spoken scenes a person ended today, on their own clock. */
create or replace function public.scenes_parlees_du_jour(p_uid uuid)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz text := public.fuseau_de(p_uid);
begin
  return (
    select count(*)::integer
      from public.parties p
     where p.utilisateur_id = p_uid and p.parlee
       and p.joue_le > now() - interval '2 days'
       and public.jour_local(p.joue_le, v_tz) = public.jour_local(now(), v_tz)
  );
end;
$$;
revoke execute on function public.scenes_parlees_du_jour(uuid) from public, anon, authenticated;
grant execute on function public.scenes_parlees_du_jour(uuid) to service_role;

-- ma_ville() as in 20261102030000, plus `voix_haute`: the tier's spoken scenes a day and the ones
-- already played today.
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
  v_tz text;
begin
  if v_uid is null then raise exception 'non_authentifie' using errcode = '42501'; end if;
  v_tz := public.fuseau_de(v_uid);
  select contexte into v_contexte from public.reponses_accueil where utilisateur_id = v_uid;
  select count(distinct scenario_id) into v_victoires
    from public.parties where utilisateur_id = v_uid and issue = 'gagnee';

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
        l.contexte = v_contexte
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

  -- The day's case: a public scenario of an open place, not yet won, the same all day.
  select jsonb_build_object('scenario_id', s.id, 'activite_id', s.activite_id, 'titre', s.titre,
                            'accroche', s.contenu ->> 'accroche', 'lieu', a.lieu)
    into v_jour
    from public.scenarios s
    join public.activites a on a.id = s.activite_id and a.actif
   where s.actif and s.proprietaire_id is null and (s.publie_le is null or s.publie_le <= now())
     and exists (select 1 from jsonb_array_elements(v_lieux) l where l ->> 'cle' = a.lieu and (l ->> 'ouvert')::boolean)
     and not exists (select 1 from public.parties p where p.utilisateur_id = v_uid and p.scenario_id = s.id and p.issue = 'gagnee')
   order by md5(s.id::text || public.jour_local(now(), v_tz)::text)
   limit 1;

  return jsonb_build_object(
    'lieux', v_lieux,
    'activites', v_activites,
    'carrieres', v_carrieres,
    'relations', v_relations,
    'victoires', v_victoires,
    'affaire_du_jour', v_jour,
    'voix_haute', jsonb_build_object(
      'par_jour', coalesce((public.droits_formule(v_uid)).scenes_parlees_par_jour, 0),
      'jouees', public.scenes_parlees_du_jour(v_uid)
    )
  );
end;
$$;

grant execute on function public.ma_ville() to authenticated;
