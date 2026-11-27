-- ---------------------------------------------------------------------------------------------
-- Le quartier: the other players of La Ville (docs/VILLE.md « Le quartier », docs/DATA-MODEL.md
-- « Le quartier », docs/OPEN-INPUTS.md « Le quartier: my decisions »), 2026-11-27.
--
-- Every real player gets a house in the other players' cities, at an address that never moves,
-- with their character at the door and their first name only under the Arena's rule. A visit
-- reads what they won; « Défier » opens a duel straight to them, with a push and no link;
-- « Signaler » and « Bloquer » sit on the house; « Apparaître dans la ville » takes it out of
-- every city. Nobody is invented: an empty neighbourhood stays empty.
--
-- Beyond the contract, each for a reason written where it applies:
--   - `duels.origine` tells a duel from a house from a duel by link, because the two do not
--     name the other side the same way: people who share a link know each other, a house is a
--     stranger's, and a stranger's first name and photo follow the Arena's rule everywhere
--     (mes_duels, mon_journal, the pushes);
--   - a challenger must live in the neighbourhood too, so the person challenged can always walk
--     to their house and report or block them;
--   - a block ends the duels still open between the two, and closes the link as well;
--   - `mes_blocages()` gives the blocker the names behind their blocks, so they can lift one.
-- ---------------------------------------------------------------------------------------------

-- ---------------------------------------------------------------------------------------------
-- 1. The house: shown or hidden, and an address given once
-- ---------------------------------------------------------------------------------------------

alter table public.profils
  add column if not exists visible_en_ville boolean not null default true,
  add column if not exists adresse integer unique;
comment on column public.profils.visible_en_ville is
  'La maison de la personne apparaît dans la ville des autres. Réglages « Apparaître dans la ville ».';
comment on column public.profils.adresse is
  'Numéro donné une fois, dans l''ordre d''arrivée, quand le personnage est créé. Il ne change jamais. La rue et le numéro se calculent sur le téléphone.';

create sequence if not exists public.adresses_seq as integer minvalue 1 owned by public.profils.adresse;
revoke all on sequence public.adresses_seq from public, anon, authenticated;

-- The characters already made get theirs in the order their profiles arrived.
with ordre as (
  select id,
         (select coalesce(max(adresse), 0) from public.profils)
           + row_number() over (order by cree_le, id) as n
    from public.profils
   where personnage is not null and adresse is null
)
update public.profils p set adresse = o.n from ordre o where p.id = o.id;
select setval('public.adresses_seq', coalesce((select max(adresse) from public.profils), 0) + 1, false);

-- The address is the trigger's alone: a client writing `adresse` on its own row keeps the one it
-- had, and the first character gets the next number. Security definer: nobody else may draw on
-- the sequence.
create or replace function public.donner_adresse()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.adresse := case when tg_op = 'UPDATE' then old.adresse end;
  if new.adresse is null and new.personnage is not null then
    new.adresse := nextval('public.adresses_seq');
  end if;
  return new;
end;
$$;
revoke execute on function public.donner_adresse() from public, anon, authenticated;
drop trigger if exists donner_adresse on public.profils;
create trigger donner_adresse before insert or update of personnage, adresse on public.profils
  for each row execute function public.donner_adresse();

-- ---------------------------------------------------------------------------------------------
-- 2. The switch
-- ---------------------------------------------------------------------------------------------

alter table public.drapeaux drop constraint if exists drapeaux_cle_check;
alter table public.drapeaux
  add constraint drapeaux_cle_check
  check (cle in ('arene', 'duels', 'face_a_face', 'jeux', 'ville', 'quartier'));
insert into public.drapeaux (cle, actif) values ('quartier', true) on conflict (cle) do nothing;

-- ---------------------------------------------------------------------------------------------
-- 3. Where a duel comes from
-- ---------------------------------------------------------------------------------------------

alter table public.duels
  add column if not exists origine text not null default 'lien' check (origine in ('lien', 'quartier'));
comment on column public.duels.origine is
  'lien : l''invitation partagée par un lien. quartier : le défi lancé depuis une maison de la ville, l''adversaire connu dès la création.';

-- ---------------------------------------------------------------------------------------------
-- 4. Blocks
-- ---------------------------------------------------------------------------------------------

create table if not exists public.blocages (
  bloqueur_id uuid not null references public.profils (id) on delete cascade,
  bloque_id uuid not null references public.profils (id) on delete cascade,
  cree_le timestamptz not null default now(),
  primary key (bloqueur_id, bloque_id),
  check (bloqueur_id <> bloque_id)
);
comment on table public.blocages is
  'Une personne en bloque une autre : chacune disparaît de la ville de l''autre, et aucun duel ne les réunit plus.';
create index if not exists blocages_bloque_idx on public.blocages (bloque_id);

alter table public.blocages enable row level security;
drop policy if exists blocages_select_propre on public.blocages;
create policy blocages_select_propre on public.blocages for select to authenticated
  using (bloqueur_id = (select auth.uid()));
drop policy if exists blocages_delete_propre on public.blocages;
create policy blocages_delete_propre on public.blocages for delete to authenticated
  using (bloqueur_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- 5. Reports
-- ---------------------------------------------------------------------------------------------

-- The author's account may go and the report stays for Rebecca; the target's account gone, there
-- is nobody left to act on.
create table if not exists public.signalements (
  id uuid primary key default gen_random_uuid(),
  auteur_id uuid references public.profils (id) on delete set null,
  cible_id uuid not null references public.profils (id) on delete cascade,
  motif text not null check (motif in ('nom', 'harcelement', 'autre')),
  detail text check (detail is null or char_length(detail) <= 500),
  statut text not null default 'ouvert' check (statut in ('ouvert', 'traite')),
  traite_par uuid references public.profils (id) on delete set null,
  traite_le timestamptz,
  cree_le timestamptz not null default now()
);
comment on table public.signalements is
  'Un joueur en signale un autre depuis sa maison. Rebecca le traite dans l''admin (« Signalements »).';
create unique index if not exists signalements_un_ouvert_idx
  on public.signalements (auteur_id, cible_id) where statut = 'ouvert';
create index if not exists signalements_statut_idx on public.signalements (statut, cree_le desc);
create index if not exists signalements_cible_idx on public.signalements (cible_id);

alter table public.signalements enable row level security;
drop policy if exists signalements_select_admin on public.signalements;
create policy signalements_select_admin on public.signalements for select to authenticated
  using ((select public.est_admin()));
drop policy if exists signalements_update_admin on public.signalements;
create policy signalements_update_admin on public.signalements for update to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));

-- Who closed a report, and when, is written by the database from the change of `statut`, so the
-- record says who actually did it. Reopened, it is nobody's again.
create or replace function public.tracer_signalement()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.statut is distinct from old.statut then
    if new.statut = 'traite' then
      new.traite_par := coalesce((select auth.uid()), new.traite_par);
      new.traite_le := now();
    else
      new.traite_par := null;
      new.traite_le := null;
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.tracer_signalement() from public, anon, authenticated;
drop trigger if exists signalements_tracer on public.signalements;
create trigger signalements_tracer before update on public.signalements
  for each row execute function public.tracer_signalement();

-- ---------------------------------------------------------------------------------------------
-- 6. The rules, once each
-- ---------------------------------------------------------------------------------------------

/** True when either of the two has blocked the other. */
create or replace function public.blocage_entre(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocages b
     where (b.bloqueur_id = p_a and b.bloque_id = p_b)
        or (b.bloqueur_id = p_b and b.bloque_id = p_a));
$$;
revoke execute on function public.blocage_entre(uuid, uuid) from public, anon, authenticated;

/**
 * The players who live in p_uid's city (docs/VILLE.md, « Who lives there »): a character and its
 * address, the house shown, a finished play, a real account that is neither suspended nor being
 * deleted, and no block between them either way; never p_uid. With p_joueur, that player or
 * nobody. `derniere_partie` orders the neighbourhood.
 */
create or replace function public.voisins_de(p_uid uuid, p_joueur uuid default null)
returns table (id uuid, adresse integer, derniere_partie timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select pr.id, pr.adresse, dp.joue_le
    from public.profils pr
    join auth.users u on u.id = pr.id
    cross join lateral (
      select max(pa.joue_le) as joue_le
        from public.parties pa
       where pa.utilisateur_id = pr.id and pa.issue <> 'interrompue'
    ) dp
   where pr.id is distinct from p_uid
     and (p_joueur is null or pr.id = p_joueur)
     and pr.personnage is not null
     and pr.adresse is not null
     and pr.visible_en_ville
     and pr.suspendu_le is null
     and pr.suppression_demandee_le is null
     and not coalesce(u.is_anonymous, false)
     and dp.joue_le is not null
     and not public.blocage_entre(p_uid, pr.id);
$$;
revoke execute on function public.voisins_de(uuid, uuid) from public, anon, authenticated;

/** The duel still open between two people, either way and from either origin: the latest. */
create or replace function public.duel_ouvert_entre(p_a uuid, p_b uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select d.id
    from public.duels d
   where d.statut = 'ouvert' and d.echeance > now()
     and ((d.inviteur_id = p_a and d.invite_id = p_b) or (d.inviteur_id = p_b and d.invite_id = p_a))
   order by d.cree_le desc
   limit 1;
$$;
revoke execute on function public.duel_ouvert_entre(uuid, uuid) from public, anon, authenticated;

/** Every career with the person's reputation in it and the rank that reputation reaches. */
create or replace function public.carrieres_de(p_uid uuid)
returns table (carriere text, reputation integer, rang integer)
language sql
stable
security definer
set search_path = ''
as $$
  select c.cle,
         coalesce(r.reputation, 0),
         (select coalesce(max((x ->> 'rang')::integer), 1) from jsonb_array_elements(c.rangs) x
           where (x ->> 'seuil')::integer <= coalesce(r.reputation, 0))
    from public.carrieres c
    left join public.reputations_de(p_uid) r on r.carriere = c.cle;
$$;
revoke execute on function public.carrieres_de(uuid) from public, anon, authenticated;

/** Per skill, the distinct scenes won with it, each worth the best difficulty won (1 to 4). */
create or replace function public.competences_de(p_uid uuid)
returns table (competence text, points integer, scenes integer)
language sql
stable
security definer
set search_path = ''
as $$
  select c.competence, sum(g.rang)::integer, count(*)::integer
    from (select p.scenario_id, max(p.rang) as rang
            from public.parties p
           where p.utilisateur_id = p_uid and p.issue = 'gagnee'
           group by p.scenario_id) g
    join public.scenarios s on s.id = g.scenario_id
    join public.activites a on a.id = s.activite_id
    cross join lateral unnest(a.competences) as c(competence)
   group by c.competence;
$$;
revoke execute on function public.competences_de(uuid) from public, anon, authenticated;

/**
 * What a visit reads of a player: the best career reached (null before any reputation), the
 * scenes won, the three strongest skills, the last three scenes won. A private scene (« Ton vrai
 * rendez-vous ») counts in the numbers and never shows its title.
 */
create or replace function public.fiche_joueur(p_uid uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'carriere', (
      select jsonb_build_object('cle', k.carriere, 'rang', k.rang)
        from public.carrieres_de(p_uid) k
       where k.reputation > 0
       order by k.rang desc, k.reputation desc, k.carriere
       limit 1),
    'victoires', (
      select count(distinct p.scenario_id)::integer
        from public.parties p
       where p.utilisateur_id = p_uid and p.issue = 'gagnee'),
    'competences', (
      select coalesce(jsonb_agg(jsonb_build_object('competence', k.competence, 'points', k.points)
                                order by k.points desc, k.competence), '[]'::jsonb)
        from (select * from public.competences_de(p_uid)
               order by points desc, competence
               limit 3) k),
    'recentes', (
      select coalesce(jsonb_agg(jsonb_build_object('scenario_id', r.scenario_id, 'titre', r.titre,
                                                   'lieu', r.lieu, 'rang', r.rang, 'joue_le', r.joue_le)
                                order by r.joue_le desc), '[]'::jsonb)
        from (select g.*
                from (select distinct on (p.scenario_id) p.scenario_id, s.titre, a.lieu, p.rang, p.joue_le
                        from public.parties p
                        join public.scenarios s on s.id = p.scenario_id
                        join public.activites a on a.id = s.activite_id
                       where p.utilisateur_id = p_uid and p.issue = 'gagnee'
                         and s.actif and a.actif and s.proprietaire_id is null
                         and (s.publie_le is null or s.publie_le <= now())
                       order by p.scenario_id, p.joue_le desc) g
               order by g.joue_le desc
               limit 3) r)
  );
$$;
revoke execute on function public.fiche_joueur(uuid) from public, anon, authenticated;

/**
 * The first name p_uid may read for the other side of a duel. A duel by link joins people who
 * know each other: the name given on the page, else the profile's. A duel from a house joins
 * strangers: the Arena's rule, the first name only under « Publier sous mon prénom et ma photo ».
 */
create or replace function public.nom_adversaire(p_duel public.duels, p_uid uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_duel.origine = 'quartier' then (
      select case when pr.publier_sous_prenom then nullif(btrim(coalesce(pr.prenom, '')), '') end
        from public.profils pr
       where pr.id = case when p_duel.inviteur_id = p_uid then p_duel.invite_id else p_duel.inviteur_id end)
    when p_duel.inviteur_id = p_uid then coalesce(
      nullif(btrim(coalesce(p_duel.invite_prenom, '')), ''),
      (select nullif(btrim(coalesce(pr.prenom, '')), '') from public.profils pr where pr.id = p_duel.invite_id))
    else (select nullif(btrim(coalesce(pr.prenom, '')), '') from public.profils pr where pr.id = p_duel.inviteur_id)
  end;
$$;
revoke execute on function public.nom_adversaire(public.duels, uuid) from public, anon, authenticated;
grant execute on function public.nom_adversaire(public.duels, uuid) to service_role;

/**
 * The other side of a duel as p_uid reads it: null until someone joins. Its photo goes with its
 * name; a duel from a house adds the player and their address, for the screen to name the house
 * and to reach it again.
 */
create or replace function public.adversaire_duel(p_duel public.duels, p_uid uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
           'prenom', public.nom_adversaire(p_duel, p_uid),
           'avatar', case when p_duel.origine = 'lien' or public.nom_adversaire(p_duel, p_uid) is not null
                          then pr.avatar_chemin end,
           'id', case when p_duel.origine = 'quartier' then pr.id end,
           'adresse', case when p_duel.origine = 'quartier' then pr.adresse end)
    from public.profils pr
   where pr.id = case when p_duel.inviteur_id = p_uid then p_duel.invite_id else p_duel.inviteur_id end;
$$;
revoke execute on function public.adversaire_duel(public.duels, uuid) from public, anon, authenticated;

/** What anyone opening a duel must be: signed in, with an account, not suspended, a subject. */
create or replace function public.exiger_createur_duel(p_sujet text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not public.drapeau_actif('duels') then raise exception 'duels_eteints' using errcode = 'P0001'; end if;
  if (select public.est_anonyme()) then raise exception 'compte_requis' using errcode = '42501'; end if;
  if (select public.est_suspendu()) then raise exception 'compte_suspendu' using errcode = '42501'; end if;
  if p_sujet is null or btrim(p_sujet) = '' then raise exception 'sujet_requis' using errcode = '23514'; end if;
end;
$$;
revoke execute on function public.exiger_createur_duel(text) from public, anon, authenticated;

/** A new duel: the deadline and the speaking cap of the inviter's plan, as creer_duel always set them. */
create or replace function public.inserer_duel(
  p_inviteur uuid,
  p_sujet text,
  p_invite uuid,
  p_invite_prenom text,
  p_origine text
)
returns public.duels
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_heures integer;
  v_duree integer;
  v_cle text;
  v_duel public.duels;
begin
  select coalesce((valeur #>> '{}')::integer, 48) into v_heures
    from public.configuration where cle = 'duree_duel_heures';
  v_cle := case when public.formule_de(p_inviteur) = 'complet'
                then 'plafond_duree_duel_complet_s' else 'plafond_duree_duel_gratuit_s' end;
  select coalesce((valeur #>> '{}')::integer, 90) into v_duree
    from public.configuration where cle = v_cle;

  insert into public.duels (inviteur_id, invite_id, invite_prenom, origine, sujet, jeton, duree_max_s, echeance)
  values (p_inviteur, p_invite, p_invite_prenom, p_origine, btrim(p_sujet), public.jeton_duel(),
          coalesce(v_duree, 90), now() + make_interval(hours => coalesce(v_heures, 48)))
  returning * into v_duel;
  return v_duel;
end;
$$;
revoke execute on function public.inserer_duel(uuid, text, uuid, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- 7. ma_ville() reads careers and skills through the same two functions as a visit, so a house
--    shows what its owner reads on their own screen. Faithful copy otherwise.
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
    from public.competences_de(v_uid) k;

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
revoke execute on function public.ma_ville() from public, anon;

-- ---------------------------------------------------------------------------------------------
-- 8. creer_duel() through the shared checks and insert. Same refusals, same duel.
-- ---------------------------------------------------------------------------------------------

create or replace function public.creer_duel(p_sujet text)
returns public.duels
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exiger_createur_duel(p_sujet);
  return public.inserer_duel((select auth.uid()), p_sujet, null, null, 'lien');
end;
$$;
revoke execute on function public.creer_duel(text) from public, anon;
grant execute on function public.creer_duel(text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 9. mes_duels(): the origin, the other side named by adversaire_duel(), the link only for a duel
--    that has one. Faithful copy otherwise.
-- ---------------------------------------------------------------------------------------------

create or replace function public.mes_duels()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_lignes jsonb;
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(ligne order by cree_le desc), '[]'::jsonb) into v_lignes
    from (
      select d.cree_le,
             jsonb_build_object(
               'id', d.id,
               'sujet', d.sujet,
               'statut', d.statut,
               'verdict', d.verdict,
               'echeance', d.echeance,
               'cree_le', d.cree_le,
               'clos_le', d.clos_le,
               'duree_max_s', d.duree_max_s,
               'origine', d.origine,
               'role', case when d.inviteur_id = v_uid then 'inviteur' else 'invite' end,
               -- A duel from a house has its opponent from the start: no link to share.
               'jeton', case when d.inviteur_id = v_uid and d.origine = 'lien' then d.jeton else null end,
               'adversaire', public.adversaire_duel(d, v_uid),
               'moi', public.cote_duel(d, v_uid, true),
               'lui', public.cote_duel(d, case when d.inviteur_id = v_uid then d.invite_id else d.inviteur_id end, false)
             ) as ligne
        from public.duels d
       where d.inviteur_id = v_uid or d.invite_id = v_uid
    ) lignes;
  return v_lignes;
end;
$$;
revoke execute on function public.mes_duels() from public, anon;
grant execute on function public.mes_duels() to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 10. mon_journal() names the other side of a duel as mes_duels() does. Faithful copy otherwise.
-- ---------------------------------------------------------------------------------------------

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
    -- names it (nom_adversaire, 2026-11-27).
    select
      'duel'::text, du.id, mt.enregistre_le,
      du.sujet,
      public.nom_adversaire(du, v_uid),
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

-- ---------------------------------------------------------------------------------------------
-- 11. rejoindre_duel(): a block between the two closes the link too. Faithful copy otherwise.
-- ---------------------------------------------------------------------------------------------

create or replace function public.rejoindre_duel(
  p_jeton text,
  p_prenom text default null,
  p_email text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_d public.duels;
  v_anonyme boolean := (select public.est_anonyme());
  v_prenom text := nullif(btrim(coalesce(p_prenom, '')), '');
  v_email text := nullif(btrim(lower(coalesce(p_email, ''))), '');
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if (select public.est_suspendu()) then raise exception 'compte_suspendu' using errcode = '42501'; end if;
  select * into v_d from public.duels where jeton = p_jeton for update;
  if v_d.id is null then raise exception 'duel_introuvable' using errcode = 'P0002'; end if;
  if v_d.statut <> 'ouvert' then raise exception 'duel_clos' using errcode = 'P0001'; end if;
  if v_d.echeance <= now() then raise exception 'duel_expire' using errcode = 'P0001'; end if;
  if v_d.inviteur_id = v_uid then raise exception 'duel_sur_soi' using errcode = '42501'; end if;
  -- A block between the two, either way, hides the duel as it hides the house.
  if public.blocage_entre(v_d.inviteur_id, v_uid) then
    raise exception 'duel_introuvable' using errcode = 'P0002';
  end if;
  if v_d.invite_id is not null and v_d.invite_id <> v_uid then
    raise exception 'duel_complet' using errcode = 'P0001';
  end if;

  if v_anonyme then
    if v_prenom is null then raise exception 'prenom_requis' using errcode = '23514'; end if;
    if v_email is null or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      raise exception 'email_requis' using errcode = '23514';
    end if;
    update public.profils set prenom = v_prenom where id = v_uid;
  end if;

  update public.duels
     set invite_id = v_uid,
         invite_prenom = coalesce(v_prenom, invite_prenom),
         invite_email = coalesce(v_email, invite_email)
   where id = v_d.id;
  if v_d.invite_id is null then
    perform public.notifier_duel(v_d.id, 'rejoint', v_uid);
  end if;
  return v_d.id;
end;
$$;
revoke execute on function public.rejoindre_duel(text, text, text) from public;
revoke execute on function public.rejoindre_duel(text, text, text) from anon;
grant execute on function public.rejoindre_duel(text, text, text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 12. What the phone calls
-- ---------------------------------------------------------------------------------------------

/**
 * The houses of the caller's city: 24 at most, the people they have a duel open with first,
 * then those who played most recently. Empty with `ville` or `quartier` off, for an anonymous
 * caller and for a suspended one. `prenom` only under « Publier sous mon prénom et ma photo »;
 * never the photo, the character is the face.
 */
create or replace function public.voisins_ville()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null
     or not public.drapeau_actif('ville')
     or not public.drapeau_actif('quartier')
     or (select public.est_anonyme())
     or (select public.est_suspendu()) then
    return '[]'::jsonb;
  end if;
  return (
    select coalesce(jsonb_agg(
             jsonb_build_object(
               'id', pr.id,
               'prenom', case when pr.publier_sous_prenom then nullif(btrim(coalesce(pr.prenom, '')), '') end,
               'adresse', pr.adresse,
               'apparence', pr.personnage,
               'accord', pr.accord,
               'duel_en_cours', v.duel
             ) || public.fiche_joueur(pr.id)
             order by v.duel is null, v.derniere_partie desc, v.adresse), '[]'::jsonb)
      from (
        select n.id, n.adresse, n.derniere_partie, n.duel
          from (select x.id, x.adresse, x.derniere_partie, public.duel_ouvert_entre(v_uid, x.id) as duel
                  from public.voisins_de(v_uid) x) n
         order by n.duel is null, n.derniere_partie desc, n.adresse
         limit 24
      ) v
      join public.profils pr on pr.id = v.id
  );
end;
$$;
revoke execute on function public.voisins_ville() from public, anon;
grant execute on function public.voisins_ville() to authenticated;

/**
 * A duel from a house, straight to that player (docs/VILLE.md, « A direct duel »). The checks of
 * creer_duel, the two flags of the city, a player the caller's city shows, and no duel already
 * open between the two. The challenger must live in the neighbourhood as well: their house is
 * then the first of the other's city while the duel is open, with « Signaler » and « Bloquer »
 * on it, so nobody is challenged by someone they cannot reach.
 */
create or replace function public.defier_joueur(p_joueur uuid, p_sujet text)
returns public.duels
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_prenom text;
  v_duel public.duels;
begin
  perform public.exiger_createur_duel(p_sujet);
  if not public.drapeau_actif('ville') or not public.drapeau_actif('quartier') then
    raise exception 'quartier_eteint' using errcode = 'P0001';
  end if;
  if p_joueur = v_uid then raise exception 'duel_sur_soi' using errcode = '42501'; end if;
  if not exists (select 1 from public.voisins_de(v_uid, p_joueur)) then
    raise exception 'joueur_introuvable' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.voisins_de(p_joueur, v_uid)) then
    raise exception 'hors_du_quartier' using errcode = 'P0001';
  end if;

  -- Two challenges between the same two people wait for each other: one duel opens.
  perform pg_advisory_xact_lock(hashtextextended(
    'duel:' || least(v_uid, p_joueur)::text || ':' || greatest(v_uid, p_joueur)::text, 0));
  if public.duel_ouvert_entre(v_uid, p_joueur) is not null then
    raise exception 'duel_en_cours' using errcode = 'P0001';
  end if;

  select case when publier_sous_prenom then nullif(btrim(coalesce(prenom, '')), '') end
    into v_prenom
    from public.profils where id = p_joueur;
  v_duel := public.inserer_duel(v_uid, p_sujet, p_joueur, v_prenom, 'quartier');
  perform public.notifier_duel(v_duel.id, 'defie', v_uid);
  return v_duel;
end;
$$;
revoke execute on function public.defier_joueur(uuid, text) from public, anon;
grant execute on function public.defier_joueur(uuid, text) to authenticated;

/**
 * Blocks a player: each leaves the other's city at the next refresh, and no duel joins them
 * again. A duel still open between them ends now, unanswered, its audio marked for deletion,
 * and nobody is told. Blocking twice changes nothing.
 */
create or replace function public.bloquer_joueur(p_joueur uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if (select public.est_anonyme()) then raise exception 'compte_requis' using errcode = '42501'; end if;
  if (select public.est_suspendu()) then raise exception 'compte_suspendu' using errcode = '42501'; end if;
  if p_joueur = v_uid then raise exception 'blocage_sur_soi' using errcode = '42501'; end if;
  if not exists (select 1 from public.profils where id = p_joueur) then
    raise exception 'joueur_introuvable' using errcode = 'P0002';
  end if;

  insert into public.blocages (bloqueur_id, bloque_id) values (v_uid, p_joueur)
  on conflict (bloqueur_id, bloque_id) do nothing;

  update public.prises_publiques p
     set date_suppression = now()
    from public.duels d
   where p.duel_id = d.id and p.date_suppression is null and d.statut = 'ouvert'
     and ((d.inviteur_id = v_uid and d.invite_id = p_joueur) or (d.inviteur_id = p_joueur and d.invite_id = v_uid));
  update public.duels d
     set statut = 'expire', clos_le = now()
   where d.statut = 'ouvert'
     and ((d.inviteur_id = v_uid and d.invite_id = p_joueur) or (d.inviteur_id = p_joueur and d.invite_id = v_uid));
end;
$$;
revoke execute on function public.bloquer_joueur(uuid) from public, anon;
grant execute on function public.bloquer_joueur(uuid) to authenticated;

/** Lifts a block the caller made. Lifting one that does not exist changes nothing. */
create or replace function public.debloquer_joueur(p_joueur uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if (select public.est_anonyme()) then raise exception 'compte_requis' using errcode = '42501'; end if;
  if (select public.est_suspendu()) then raise exception 'compte_suspendu' using errcode = '42501'; end if;
  delete from public.blocages where bloqueur_id = v_uid and bloque_id = p_joueur;
end;
$$;
revoke execute on function public.debloquer_joueur(uuid) from public, anon;
grant execute on function public.debloquer_joueur(uuid) to authenticated;

/**
 * The people the caller blocked, newest first, named as their house names them (the first name
 * under the Arena's rule, the address, the character), so the list in Réglages can say who each
 * one is and lift a block.
 */
create or replace function public.mes_blocages()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', pr.id,
             'prenom', case when pr.publier_sous_prenom then nullif(btrim(coalesce(pr.prenom, '')), '') end,
             'adresse', pr.adresse,
             'apparence', pr.personnage,
             'bloque_le', b.cree_le
           ) order by b.cree_le desc, pr.id), '[]'::jsonb)
      from public.blocages b
      join public.profils pr on pr.id = b.bloque_id
     where b.bloqueur_id = v_uid
  );
end;
$$;
revoke execute on function public.mes_blocages() from public, anon;
grant execute on function public.mes_blocages() to authenticated;

/**
 * Reports a player to the admin's « Signalements ». One report per author and target stays open
 * until Rebecca closes it; a second one meanwhile is refused with `deja_signale`. Answers the id
 * of the report.
 */
create or replace function public.signaler_joueur(p_joueur uuid, p_motif text, p_detail text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_detail text := nullif(btrim(coalesce(p_detail, '')), '');
  v_id uuid;
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if (select public.est_anonyme()) then raise exception 'compte_requis' using errcode = '42501'; end if;
  if (select public.est_suspendu()) then raise exception 'compte_suspendu' using errcode = '42501'; end if;
  if p_joueur = v_uid then raise exception 'signalement_sur_soi' using errcode = '42501'; end if;
  if not exists (select 1 from public.profils where id = p_joueur) then
    raise exception 'joueur_introuvable' using errcode = 'P0002';
  end if;
  if p_motif is null or p_motif not in ('nom', 'harcelement', 'autre') then
    raise exception 'motif_inconnu' using errcode = '23514';
  end if;
  if char_length(v_detail) > 500 then raise exception 'detail_trop_long' using errcode = '23514'; end if;

  insert into public.signalements (auteur_id, cible_id, motif, detail)
  values (v_uid, p_joueur, p_motif, v_detail)
  on conflict (auteur_id, cible_id) where statut = 'ouvert' do nothing
  returning id into v_id;
  if v_id is null then raise exception 'deja_signale' using errcode = 'P0001'; end if;
  return v_id;
end;
$$;
revoke execute on function public.signaler_joueur(uuid, text, text) from public, anon;
grant execute on function public.signaler_joueur(uuid, text, text) to authenticated;
