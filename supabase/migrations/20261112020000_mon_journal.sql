-- Le journal (docs/DATA-MODEL.md « Le journal »): everything the person has done, newest first,
-- one row per performance, each with what it gave and where its feedback lives. And La Ville
-- counted in the progress summary (D1), so someone who only plays the city reads their month
-- instead of the first-day screen.
--
-- `mon_journal()` is security definer and filtered on auth.uid() in every branch. Invoker
-- rights would not do: the other side of a duel is a first name the caller may not read in
-- `profils`, and a défi, a scenario or a subject switched off since keeps its title for the
-- person who played it. The definer reads exactly what the screens of each performance
-- already show to that person, and nothing of anyone else.

-- ---------------------------------------------------------------------------
-- A number read from a jsonb value, or null when it is not one
-- ---------------------------------------------------------------------------

-- A play's measures are written by the phone: a missing or malformed value reads as null, never
-- as an error that would take the whole page down with it.
create or replace function public.nombre_jsonb(p_valeur jsonb)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case when jsonb_typeof(p_valeur) = 'number' then (p_valeur #>> '{}')::numeric end;
$$;
revoke execute on function public.nombre_jsonb(jsonb) from public, anon, authenticated;

create index if not exists parties_journal_idx on public.parties (utilisateur_id, joue_le desc);

-- ---------------------------------------------------------------------------
-- The journal
-- ---------------------------------------------------------------------------

-- One page, newest first. `p_avant` and `p_avant_id` are the last row of the previous page
-- (keyset: two rows written in the same instant are never skipped nor repeated). `p_famille`
-- narrows to one family of the filter chips: ville, defis, arene, debats.
--
-- genre: diagnostic | defi | jeu | arene (a recorded take, opened at /retour, or /analyse when
-- the analysis failed) | partie (a scene of La Ville) | debat (a face-à-face) | duel.
-- issue: gagnee | perdue | reussie | manquee | egalite | sans_verdict | expiree | en_attente |
-- publiee | echec, or null when the performance has no outcome to show.
create or replace function public.mon_journal(
  p_avant timestamptz default null,
  p_limite integer default 30,
  p_avant_id uuid default null,
  p_famille text default null
)
returns table (
  genre text,
  id uuid,
  quand timestamptz,
  titre text,
  sous_titre text,
  issue text,
  tentative_id uuid,
  statut text,
  rang integer,
  mecanique text,
  parlee boolean,
  mots_par_minute numeric,
  bequilles integer,
  duree_parole_s numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_limite integer := least(greatest(coalesce(p_limite, 30), 1), 100);
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;

  return query
  with prises as (
    -- The takes, a duel's excepted: the duel's own row carries it.
    select
      case
        when t.type = 'diagnostic' then 'diagnostic'
        when t.type = 'arene' then 'arene'
        when t.jeu is not null or d.format = 'jeu' then 'jeu'
        else 'defi'
      end as genre,
      t.id,
      t.enregistre_le as quand,
      case when t.type = 'arene' then coalesce(sp.texte, sa.texte) else d.titre end as titre,
      case when t.type = 'etape' then ac.titre end as sous_titre,
      case
        when t.statut = 'abandon_technique' then 'echec'
        when t.type = 'etape' and (t.jeu is not null or d.format = 'jeu') then
          case
            when t.resultat = 'etape_validee' then 'gagnee'
            when t.resultat = 'etape_echouee' then 'perdue'
            when (t.jeu #>> '{resultat,reussi}') = 'true' then 'gagnee'
            when (t.jeu #>> '{resultat,reussi}') = 'false' then 'perdue'
          end
        when t.type = 'etape' then
          case t.resultat when 'etape_validee' then 'reussie' when 'etape_echouee' then 'manquee' end
        when t.type = 'arene' and pp.statut = 'publiee' then 'publiee'
      end as issue,
      t.id as tentative_id,
      t.statut,
      null::integer as rang,
      null::text as mecanique,
      (a.tentative_id is not null) as parlee,
      public.nombre_jsonb(a.mesures #> '{debit,mots_par_minute}') as mots_par_minute,
      round(public.nombre_jsonb(a.mesures #> '{mots_bequilles,total}'))::integer as bequilles,
      public.nombre_jsonb(a.mesures -> 'duree_parole_s') as duree_parole_s
    from public.tentatives t
    left join public.analyses a on a.tentative_id = t.id
    left join public.etapes e on e.id = t.etape_id
    left join public.defis d on d.id = e.defi_id
    left join public.actes ac on ac.id = e.acte_id
    left join public.prises_publiques pp on pp.tentative_id = t.id
    left join public.sujets_arene sp on sp.id = pp.sujet_id
    -- A passage kept private is attached to no subject: the week it was recorded in names it.
    left join lateral (
      select s.texte from public.sujets_arene s
       where t.type = 'arene' and pp.sujet_id is null
         and s.actif_le is not null and s.actif_le <= t.enregistre_le
         and (s.ferme_le is null or s.ferme_le > t.enregistre_le)
       order by s.actif_le desc limit 1
    ) sa on true
    where t.utilisateur_id = v_uid
      and t.type <> 'duel'
      and t.statut in ('retour_disponible', 'abandon_technique')
      and (p_famille is null
           or (p_famille = 'defis' and t.type in ('diagnostic', 'etape'))
           or (p_famille = 'arene' and t.type = 'arene'))
      and (p_avant is null or t.enregistre_le < p_avant
           or (t.enregistre_le = p_avant and p_avant_id is not null and t.id < p_avant_id))
    order by t.enregistre_le desc, t.id desc
    limit v_limite
  ), scenes as (
    -- The scenes of La Ville, won or lost. A play cut by a call counts for nothing and is left out.
    select
      'partie'::text, p.id, p.joue_le, s.titre, l.nom, p.issue,
      null::uuid, null::text, p.rang, act.mecanique, p.parlee,
      case when p.parlee then public.nombre_jsonb(p.mesures -> 'mots_par_minute') end,
      round(public.nombre_jsonb(p.mesures -> 'bequilles'))::integer,
      public.nombre_jsonb(p.mesures -> 'duree_parole_s')
    from public.parties p
    join public.scenarios s on s.id = p.scenario_id
    join public.activites act on act.id = p.activite_id
    join public.lieux l on l.cle = act.lieu
    where p.utilisateur_id = v_uid
      and p.issue in ('gagnee', 'perdue')
      and (s.proprietaire_id is null or s.proprietaire_id = v_uid)
      and (p_famille is null or p_famille = 'ville')
      and (p_avant is null or p.joue_le < p_avant
           or (p.joue_le = p_avant and p_avant_id is not null and p.id < p_avant_id))
    order by p.joue_le desc, p.id desc
    limit v_limite
  ), debats as (
    -- The face-à-face that are over and in which the person spoke.
    select
      'debat'::text, db.id, db.commence_le, db.these_texte, null::text,
      case db.debrief #>> '{verdict,vainqueur}'
        when 'personne' then 'gagnee' when 'retor' then 'perdue' when 'egalite' then 'egalite'
      end,
      null::uuid, db.statut, null::integer, null::text, true,
      null::numeric, null::integer, db.secondes_parlees::numeric
    from public.debats db
    where db.utilisateur_id = v_uid
      and db.statut <> 'ouverte'
      and exists (select 1 from public.tours_debat td
                   where td.debat_id = db.id and td.locuteur = 'utilisateur')
      and (p_famille is null or p_famille = 'debats')
      and (p_avant is null or db.commence_le < p_avant
           or (db.commence_le = p_avant and p_avant_id is not null and db.id < p_avant_id))
    order by db.commence_le desc, db.id desc
    limit v_limite
  ), duels as (
    -- A duel the person answered, dated by their answer, named by the other side as mes_duels()
    -- names it.
    select
      'duel'::text, du.id, mt.enregistre_le,
      du.sujet,
      case
        when du.inviteur_id = v_uid
          then coalesce(nullif(btrim(coalesce(du.invite_prenom, '')), ''), nullif(btrim(coalesce(pv.prenom, '')), ''))
        else nullif(btrim(coalesce(pi.prenom, '')), '')
      end,
      case
        when du.statut = 'expire' then 'expiree'
        when du.statut = 'clos' then
          case
            when du.verdict = 'egalite' then 'egalite'
            when du.verdict = 'sans_verdict' then 'sans_verdict'
            when du.verdict = (case when du.inviteur_id = v_uid then 'inviteur' else 'invite' end) then 'gagnee'
            when du.verdict is not null then 'perdue'
          end
        when exists (select 1 from public.prises_publiques pq
                      where pq.duel_id = du.id and pq.utilisateur_id = v_uid) then 'en_attente'
      end,
      mt.id, mt.statut, null::integer, null::text, true,
      public.nombre_jsonb(a.mesures #> '{debit,mots_par_minute}'),
      round(public.nombre_jsonb(a.mesures #> '{mots_bequilles,total}'))::integer,
      public.nombre_jsonb(a.mesures -> 'duree_parole_s')
    from public.duels du
    join lateral (
      select t.id, t.enregistre_le, t.statut from public.tentatives t
       where t.duel_id = du.id and t.utilisateur_id = v_uid and t.type = 'duel'
         and t.statut = 'retour_disponible'
       order by t.enregistre_le desc limit 1
    ) mt on true
    left join public.analyses a on a.tentative_id = mt.id
    left join public.profils pi on pi.id = du.inviteur_id
    left join public.profils pv on pv.id = du.invite_id
    where (du.inviteur_id = v_uid or du.invite_id = v_uid)
      and (p_famille is null or p_famille = 'arene')
      and (p_avant is null or mt.enregistre_le < p_avant
           or (mt.enregistre_le = p_avant and p_avant_id is not null and du.id < p_avant_id))
    order by mt.enregistre_le desc, du.id desc
    limit v_limite
  ), tout as (
    select * from prises
    union all select * from scenes
    union all select * from debats
    union all select * from duels
  )
  select * from tout
   order by 3 desc, 2 desc
   limit v_limite;
end;
$$;
revoke execute on function public.mon_journal(timestamptz, integer, uuid, text) from public, anon;
grant execute on function public.mon_journal(timestamptz, integer, uuid, text) to authenticated;

-- The families that hold at least one row of the journal, for its filter chips: a chip that
-- would open on nothing is not drawn.
create or replace function public.mon_journal_familles()
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  with moi as (select (select auth.uid()) as uid)
  select array_remove(array[
    case when exists (select 1 from public.parties p, moi
                       where p.utilisateur_id = moi.uid and p.issue in ('gagnee', 'perdue')) then 'ville' end,
    case when exists (select 1 from public.tentatives t, moi
                       where t.utilisateur_id = moi.uid and t.type in ('diagnostic', 'etape')
                         and t.statut in ('retour_disponible', 'abandon_technique')) then 'defis' end,
    case when exists (select 1 from public.tentatives t, moi
                       where t.utilisateur_id = moi.uid and t.type in ('arene', 'duel')
                         and t.statut in ('retour_disponible', 'abandon_technique')) then 'arene' end,
    case when exists (select 1 from public.debats db, moi
                       where db.utilisateur_id = moi.uid and db.statut <> 'ouverte'
                         and exists (select 1 from public.tours_debat td
                                      where td.debat_id = db.id and td.locuteur = 'utilisateur')) then 'debats' end
  ], null);
$$;
revoke execute on function public.mon_journal_familles() from public, anon;
grant execute on function public.mon_journal_familles() to authenticated;

-- ---------------------------------------------------------------------------
-- The progress summary counts La Ville and the face-à-face
-- ---------------------------------------------------------------------------

-- Faithful copy of 20260906200000_serie_points, with:
-- - `mois.duree_parole_s`: the speaking time of the month's takes, spoken scenes and debates;
-- - `mois.parties` and `mois.scenes_gagnees`: the scenes played (cut ones excepted) and the
--   distinct scenes won this month;
-- - `ensemble {prises, parties, debats}`: what the person has ever done, analysed takes, played
--   scenes and debates spoken in, so the first-day screen is only for someone who has done none;
-- - `debit_recent {valeur, quand}`: the most recent pace, from an analysed take or a spoken scene.
create or replace function public.resume_progres_de(p_uid uuid, p_aujourdhui date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_mois_debut date := date_trunc('month', p_aujourdhui)::date;
  v_tz text := public.fuseau_de(p_uid);
  v_prises bigint;
  v_parole_prises numeric;
  v_parties bigint;
  v_scenes_gagnees bigint;
  v_parole_parties numeric;
  v_parole_debats numeric;
  v_defis_releves bigint;
  v_premiere jsonb;
  v_derniere jsonb;
  v_semaines jsonb;
  v_debit jsonb;
begin
  select count(*), coalesce(sum(public.nombre_jsonb(a.mesures -> 'duree_parole_s')), 0)
    into v_prises, v_parole_prises
    from public.tentatives t left join public.analyses a on a.tentative_id = t.id
   where t.utilisateur_id = p_uid
     and public.jour_local(t.enregistre_le, t.fuseau_horaire) >= v_mois_debut;

  select count(*),
         count(distinct p.scenario_id) filter (where p.issue = 'gagnee'),
         coalesce(sum(public.nombre_jsonb(p.mesures -> 'duree_parole_s')) filter (where p.parlee), 0)
    into v_parties, v_scenes_gagnees, v_parole_parties
    from public.parties p
   where p.utilisateur_id = p_uid and p.issue <> 'interrompue'
     and public.jour_local(p.joue_le, p.fuseau_horaire) >= v_mois_debut;

  select coalesce(sum(db.secondes_parlees), 0) into v_parole_debats
    from public.debats db
   where db.utilisateur_id = p_uid
     and public.jour_local(db.commence_le, v_tz) >= v_mois_debut;

  select count(*) into v_defis_releves
    from public.etapes e join public.parcours p on p.id = e.parcours_id
   where p.utilisateur_id = p_uid and e.statut = 'validee'
     and public.jour_local(e.validee_le, v_tz) >= v_mois_debut;

  select jsonb_build_object(
      'enregistre_le', t.enregistre_le,
      'debit', (a.mesures #>> '{debit,mots_par_minute}')::numeric,
      'bequilles_par_minute', (a.mesures #>> '{mots_bequilles,par_minute}')::numeric,
      'silences_tenus', (a.mesures #>> '{silences,tenus}')::integer)
    into v_premiere
    from public.tentatives t join public.analyses a on a.tentative_id = t.id
   where t.utilisateur_id = p_uid and t.statut = 'retour_disponible'
   order by t.enregistre_le asc limit 1;

  select jsonb_build_object(
      'enregistre_le', t.enregistre_le,
      'debit', (a.mesures #>> '{debit,mots_par_minute}')::numeric,
      'bequilles_par_minute', (a.mesures #>> '{mots_bequilles,par_minute}')::numeric,
      'silences_tenus', (a.mesures #>> '{silences,tenus}')::integer)
    into v_derniere
    from public.tentatives t join public.analyses a on a.tentative_id = t.id
   where t.utilisateur_id = p_uid and t.statut = 'retour_disponible'
   order by t.enregistre_le desc limit 1;

  with prises as (
    select date_trunc('week', public.jour_local(t.enregistre_le, t.fuseau_horaire))::date as semaine,
           t.id, a.mesures
      from public.tentatives t join public.analyses a on a.tentative_id = t.id
     where t.utilisateur_id = p_uid and t.statut = 'retour_disponible'
       and public.jour_local(t.enregistre_le, t.fuseau_horaire) >= p_aujourdhui - 41
  ), mots as (
    select p.semaine, kv.key as mot, sum(kv.value::integer) as total
      from prises p cross join lateral jsonb_each_text(coalesce(p.mesures #> '{mots_bequilles,par_type}', '{}'::jsonb)) kv
     group by p.semaine, kv.key
  ), par_semaine as (
    select p.semaine, count(*) as prises,
           coalesce((select jsonb_object_agg(m.mot, m.total) from mots m where m.semaine = p.semaine), '{}'::jsonb) as par_type
      from prises p group by p.semaine
  )
  select coalesce(jsonb_agg(jsonb_build_object('semaine', to_char(semaine, 'YYYY-MM-DD'), 'prises', prises, 'par_type', par_type) order by semaine), '[]'::jsonb)
    into v_semaines from par_semaine;

  select jsonb_build_object('valeur', x.valeur, 'quand', x.quand) into v_debit
    from (
      (select public.nombre_jsonb(a.mesures #> '{debit,mots_par_minute}') as valeur, t.enregistre_le as quand
         from public.tentatives t join public.analyses a on a.tentative_id = t.id
        where t.utilisateur_id = p_uid and t.statut = 'retour_disponible'
          and public.nombre_jsonb(a.mesures #> '{debit,mots_par_minute}') > 0
        order by t.enregistre_le desc limit 1)
      union all
      (select public.nombre_jsonb(p.mesures -> 'mots_par_minute'), p.joue_le
         from public.parties p
        where p.utilisateur_id = p_uid and p.parlee and p.issue <> 'interrompue'
          and public.nombre_jsonb(p.mesures -> 'mots_par_minute') > 0
        order by p.joue_le desc limit 1)
    ) x
   order by x.quand desc limit 1;

  return jsonb_build_object(
    'serie', public.calculer_serie(p_uid, p_aujourdhui),
    'points', public.points_de(p_uid),
    'mois', jsonb_build_object(
      'prises', v_prises,
      'duree_parole_s', v_parole_prises + v_parole_parties + v_parole_debats,
      'defis_releves', v_defis_releves,
      'parties', v_parties,
      'scenes_gagnees', v_scenes_gagnees),
    'ensemble', jsonb_build_object(
      'prises', (select count(*) from public.tentatives t
                  where t.utilisateur_id = p_uid and t.statut = 'retour_disponible'),
      'parties', (select count(*) from public.parties p
                   where p.utilisateur_id = p_uid and p.issue <> 'interrompue'),
      'debats', (select count(*) from public.debats db
                  where db.utilisateur_id = p_uid and db.statut <> 'ouverte'
                    and exists (select 1 from public.tours_debat td
                                 where td.debat_id = db.id and td.locuteur = 'utilisateur'))),
    'premiere', v_premiere,
    'derniere', v_derniere,
    'debit_recent', v_debit,
    'bequilles_semaines', v_semaines);
end;
$$;
revoke execute on function public.resume_progres_de(uuid, date) from public, anon, authenticated;
