-- La Ville (docs/VILLE.md, docs/DATA-MODEL.md « La Ville »): the places, their characters, the
-- careers, the activities and their scenarios, and the plays. Content is data: a new scenario,
-- activity, place or character reaches the phones without a build. Every progress figure is
-- replayed from `parties`, never stored as a counter (ADR-009).

-- ---------------------------------------------------------------------------
-- Flag, points, configuration, the person's character
-- ---------------------------------------------------------------------------

alter table public.drapeaux drop constraint if exists drapeaux_cle_check;
alter table public.drapeaux
  add constraint drapeaux_cle_check check (cle in ('arene', 'duels', 'face_a_face', 'jeux', 'ville'));
insert into public.drapeaux (cle, actif) values ('ville', false) on conflict (cle) do nothing;

alter table public.mouvements_points drop constraint if exists mouvements_points_motif_check;
alter table public.mouvements_points add constraint mouvements_points_motif_check
  check (motif in ('defi_valide', 'vote', 'echange', 'remboursement', 'ajustement', 'podium_arene', 'ville'));

insert into public.configuration (cle, valeur, type, description) values
  ('points_par_partie_ville', '25'::jsonb, 'nombre', 'Points gagnés pour la première victoire sur une scène de la ville, à un rang donné')
on conflict (cle) do nothing;

alter table public.profils
  add column if not exists personnage jsonb,
  add column if not exists accord text check (accord in ('il', 'elle'));

-- ---------------------------------------------------------------------------
-- The city's content
-- ---------------------------------------------------------------------------

create table public.personnages (
  cle text primary key check (cle ~ '^[a-z0-9][a-z0-9_]*$'),
  nom text not null,
  role text not null,
  apparence jsonb not null,
  voix text not null default 'alloy',
  caractere text not null,
  provisoire boolean not null default true,
  actif boolean not null default true,
  cree_le timestamptz not null default now(),
  modifie_le timestamptz not null default now()
);

create table public.carrieres (
  cle text primary key check (cle ~ '^[a-z0-9][a-z0-9_]*$'),
  nom text not null,
  lieu text not null,
  rangs jsonb not null check (jsonb_typeof(rangs) = 'array' and jsonb_array_length(rangs) = 5),
  provisoire boolean not null default true,
  cree_le timestamptz not null default now(),
  modifie_le timestamptz not null default now()
);

create table public.lieux (
  cle text primary key check (cle ~ '^[a-z0-9][a-z0-9_]*$'),
  nom text not null,
  description text not null,
  contexte text not null check (contexte in ('travail', 'etudes', 'public', 'quotidien')),
  carriere text references public.carrieres(cle) on update cascade on delete set null,
  hote text references public.personnages(cle) on update cascade on delete set null,
  -- A created place's lot and building; null for the twelve the city is built with.
  bloc integer[] check (bloc is null or array_length(bloc, 1) = 2),
  reglages jsonb,
  ouverture jsonb not null default '{"genre": "toujours"}'::jsonb,
  ordre integer not null default 0,
  provisoire boolean not null default true,
  actif boolean not null default true,
  cree_le timestamptz not null default now(),
  modifie_le timestamptz not null default now(),
  check ((bloc is null) = (reglages is null))
);
alter table public.carrieres
  add constraint carrieres_lieu_fkey foreign key (lieu) references public.lieux(cle)
  on update cascade deferrable initially deferred;

create table public.activites (
  id uuid primary key default gen_random_uuid(),
  cle text not null unique check (cle ~ '^[a-z0-9][a-z0-9_]*$'),
  lieu text not null references public.lieux(cle) on update cascade,
  titre text not null,
  description text not null,
  mecanique text not null check (mecanique in (
    'plaider', 'repondre', 'tenir', 'dialoguer', 'dire', 'improviser', 'raconter', 'debattre',
    'echauffer', 'choisir', 'juger', 'ordonner', 'reperer', 'observer')),
  competences text[] not null default '{}',
  ordre integer not null default 0,
  provisoire boolean not null default true,
  actif boolean not null default true,
  cree_le timestamptz not null default now(),
  modifie_le timestamptz not null default now()
);
create index activites_lieu_idx on public.activites (lieu, ordre);

create table public.scenarios (
  id uuid primary key default gen_random_uuid(),
  cle text not null unique,
  activite_id uuid not null references public.activites(id) on delete cascade,
  titre text not null,
  -- The scenario in the shape its steps' mechanics read (`ScenarioSchema` in @leq/domaine).
  contenu jsonb not null,
  origine text not null default 'banque' check (origine in ('banque', 'rebecca', 'generateur', 'personnel')),
  -- A private scenario (« Ton vrai rendez-vous »): only its owner sees it.
  proprietaire_id uuid references public.profils(id) on delete cascade,
  -- A drafted daily case waits in Rebecca's queue until this time; null is live now.
  publie_le timestamptz,
  cree_par uuid references public.profils(id) on delete set null,
  provisoire boolean not null default true,
  actif boolean not null default true,
  cree_le timestamptz not null default now(),
  modifie_le timestamptz not null default now(),
  check ((origine = 'personnel') = (proprietaire_id is not null))
);
create index scenarios_activite_idx on public.scenarios (activite_id);
create index scenarios_proprietaire_idx on public.scenarios (proprietaire_id) where proprietaire_id is not null;

-- ---------------------------------------------------------------------------
-- The plays: one row per scene played, the ledger the city's progress is replayed from
-- ---------------------------------------------------------------------------

create table public.parties (
  id uuid primary key default gen_random_uuid(),
  utilisateur_id uuid not null references public.profils(id) on delete cascade,
  scenario_id uuid not null references public.scenarios(id) on delete cascade,
  activite_id uuid not null references public.activites(id) on delete cascade,
  rang integer not null check (rang between 1 and 4),
  issue text not null check (issue in ('gagnee', 'perdue', 'interrompue')),
  duree_s numeric(7, 2) not null check (duree_s >= 0),
  mesures jsonb not null default '{}'::jsonb,
  moments jsonb not null default '[]'::jsonb,
  resultat jsonb not null default '{}'::jsonb,
  -- Whether a step was played aloud: the streak counts a spoken play, as it counts a take.
  parlee boolean not null default true,
  joue_le timestamptz not null,
  fuseau_horaire text not null,
  cree_le timestamptz not null default now()
);
create index parties_utilisateur_idx on public.parties (utilisateur_id, scenario_id, rang);

-- When it was played is checked on insert only, as for takes: a phone that kept a play offline
-- sends it within the week, never from the future.
create or replace function public.verifier_partie_avant_insertion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.joue_le > now() + interval '5 minutes' then
    raise exception 'parties.joue_le is in the future' using errcode = '23514';
  end if;
  if new.joue_le < now() - interval '8 days' then
    raise exception 'parties.joue_le is older than 8 days' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger parties_verifier_avant_insertion before insert on public.parties
  for each row execute function public.verifier_partie_avant_insertion();

-- ---------------------------------------------------------------------------
-- Timestamps and row-level security
-- ---------------------------------------------------------------------------

create trigger personnages_modifie_le before update on public.personnages
  for each row execute function public.definir_modifie_le();
create trigger carrieres_modifie_le before update on public.carrieres
  for each row execute function public.definir_modifie_le();
create trigger lieux_modifie_le before update on public.lieux
  for each row execute function public.definir_modifie_le();
create trigger activites_modifie_le before update on public.activites
  for each row execute function public.definir_modifie_le();
create trigger scenarios_modifie_le before update on public.scenarios
  for each row execute function public.definir_modifie_le();

alter table public.personnages enable row level security;
alter table public.carrieres enable row level security;
alter table public.lieux enable row level security;
alter table public.activites enable row level security;
alter table public.scenarios enable row level security;
alter table public.parties enable row level security;

create policy personnages_select on public.personnages for select to authenticated
  using (actif or public.est_admin());
create policy personnages_admin on public.personnages for all to authenticated
  using (public.est_admin()) with check (public.est_admin());

create policy carrieres_select on public.carrieres for select to authenticated using (true);
create policy carrieres_admin on public.carrieres for all to authenticated
  using (public.est_admin()) with check (public.est_admin());

create policy lieux_select on public.lieux for select to authenticated
  using (actif or public.est_admin());
create policy lieux_admin on public.lieux for all to authenticated
  using (public.est_admin()) with check (public.est_admin());

create policy activites_select on public.activites for select to authenticated
  using (actif or public.est_admin());
create policy activites_admin on public.activites for all to authenticated
  using (public.est_admin()) with check (public.est_admin());

-- A scenario is read when it is live and either public or the reader's own.
create policy scenarios_select on public.scenarios for select to authenticated
  using (
    public.est_admin()
    or (actif and (publie_le is null or publie_le <= now())
        and (proprietaire_id is null or proprietaire_id = auth.uid()))
  );
create policy scenarios_admin on public.scenarios for all to authenticated
  using (public.est_admin()) with check (public.est_admin());

create policy parties_select on public.parties for select to authenticated
  using (utilisateur_id = auth.uid() or public.est_admin());
create policy parties_insert on public.parties for insert to authenticated
  with check (utilisateur_id = auth.uid() and not public.est_suspendu());

-- ---------------------------------------------------------------------------
-- Points: the first win of a scenario at a rank pays, once
-- ---------------------------------------------------------------------------

create or replace function public.payer_partie()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_points integer;
begin
  if new.issue <> 'gagnee' then return new; end if;
  if exists (
    select 1 from public.parties p
     where p.utilisateur_id = new.utilisateur_id and p.scenario_id = new.scenario_id
       and p.rang = new.rang and p.issue = 'gagnee' and p.id <> new.id
  ) then
    return new;
  end if;
  select coalesce((valeur #>> '{}')::integer, 25) into v_points
    from public.configuration where cle = 'points_par_partie_ville';
  insert into public.mouvements_points (utilisateur_id, montant, motif, reference)
    values (new.utilisateur_id, coalesce(v_points, 25), 'ville', new.id::text)
    on conflict (motif, reference) do nothing;
  return new;
end;
$$;
revoke execute on function public.payer_partie() from public, anon, authenticated;

create trigger parties_payer after insert on public.parties
  for each row execute function public.payer_partie();

-- ---------------------------------------------------------------------------
-- The streak counts a spoken play, as it counts a take
-- ---------------------------------------------------------------------------

create or replace function public.jours_actifs(p_uid uuid)
returns setof date
language sql
stable
security definer
set search_path = ''
as $$
  select public.jour_local(t.enregistre_le, t.fuseau_horaire) from public.tentatives t where t.utilisateur_id = p_uid
  union
  select public.jour_local(p.joue_le, p.fuseau_horaire) from public.parties p
   where p.utilisateur_id = p_uid and p.parlee and p.issue <> 'interrompue'
  union
  select r.jour_couvert from public.recuperations_serie r where r.utilisateur_id = p_uid;
$$;
revoke execute on function public.jours_actifs(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- The city as the person sees it, in one round trip
-- ---------------------------------------------------------------------------

-- Reputation in each career: the ranks of the distinct scenarios won there.
create or replace function public.reputations_de(p_uid uuid)
returns table (carriere text, reputation integer)
language sql
stable
security definer
set search_path = ''
as $$
  select l.carriere, coalesce(sum(g.rang), 0)::integer
    from (select distinct p.scenario_id, p.rang from public.parties p
           where p.utilisateur_id = p_uid and p.issue = 'gagnee') g
    join public.scenarios s on s.id = g.scenario_id
    join public.activites a on a.id = s.activite_id
    join public.lieux l on l.cle = a.lieu
   where l.carriere is not null
   group by l.carriere;
$$;
revoke execute on function public.reputations_de(uuid) from public, anon, authenticated;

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
      'ouvert', (
        l.contexte = v_contexte
        or l.ouverture ->> 'genre' = 'toujours'
        or (l.ouverture ->> 'genre' = 'victoires' and v_victoires >= (l.ouverture ->> 'n')::integer)
        or (l.ouverture ->> 'genre' = 'rang' and exists (
              select 1 from jsonb_array_elements(v_carrieres) c
               where c ->> 'cle' = l.ouverture ->> 'carriere'
                 and (c ->> 'rang')::integer >= (l.ouverture ->> 'rang')::integer))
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
    'affaire_du_jour', v_jour
  );
end;
$$;
grant execute on function public.ma_ville() to authenticated;

-- The scenarios of an activity, with what the person did on each.
create or replace function public.scenarios_activite(p_activite uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id, 'cle', s.cle, 'titre', s.titre, 'accroche', s.contenu ->> 'accroche',
      'origine', s.origine, 'provisoire', s.provisoire,
      'meilleur_rang', (select max(p.rang) from public.parties p
                         where p.utilisateur_id = auth.uid() and p.scenario_id = s.id and p.issue = 'gagnee'),
      'joues', (select count(*) from public.parties p
                 where p.utilisateur_id = auth.uid() and p.scenario_id = s.id)
    ) order by (s.proprietaire_id is null), s.cree_le), '[]'::jsonb)
    from public.scenarios s
   where s.activite_id = p_activite and s.actif
     and (s.publie_le is null or s.publie_le <= now())
     and (s.proprietaire_id is null or s.proprietaire_id = auth.uid());
$$;
grant execute on function public.scenarios_activite(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- The characters' recorded lines, spoken once and kept (served publicly, written by the server)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public) values ('ville-voix', 'ville-voix', true)
on conflict (id) do nothing;
