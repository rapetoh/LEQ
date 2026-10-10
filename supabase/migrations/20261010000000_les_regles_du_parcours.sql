-- ---------------------------------------------------------------------------------------------
-- Les règles du parcours (cahier, chapitre 4).
--
-- Le parcours se construit une fois, à partir de trois choses : les passages obligés que Rebecca
-- juge indispensables pour tout le monde, ce que le diagnostic a révélé, et les réponses de
-- l'accueil. Jusqu'ici tout le monde recevait le même parcours, tiré de la banque dans l'ordre :
-- le générateur attendait des règles qui n'existaient nulle part. Elles existent maintenant, et
-- c'est Rebecca qui les écrit, depuis son espace.
--
-- Deux réglages, pas plus :
--   - un défi est pour tout le monde (`defis.obligatoire`, vrai par défaut : rien ne change tant
--     qu'elle ne touche à rien) ou n'entre dans un parcours que si une règle le demande ;
--   - une règle dit : si la personne a répondu ceci, ou si son diagnostic montre cela, alors
--     ajouter ce défi, ou l'ajouter et le placer en tête de son acte.
--
-- L'ordre des actes ne bouge jamais : c'est la progression. Un acte n'est jamais vide quand la
-- banque en a des défis : si aucune règle n'y laisse rien pour cette personne, elle reçoit l'acte
-- entier, plutôt qu'un trou dans sa carte.
-- ---------------------------------------------------------------------------------------------

alter table public.defis add column if not exists obligatoire boolean not null default true;
comment on column public.defis.obligatoire is
  'Pour tout le monde. Faux : le défi n''entre dans un parcours que si une règle le demande.';

create table if not exists public.regles_parcours (
  id uuid primary key default gen_random_uuid(),
  defi_id uuid not null references public.defis (id) on delete cascade,
  source text not null check (source in ('reponse', 'mesure')),
  question text check (question in ('contexte', 'blocage', 'objectif')),
  valeur text,
  mesure text check (mesure in (
    'debit.mots_par_minute',
    'debit.stabilite',
    'mots_bequilles.par_minute',
    'silences.tenus',
    'volume.ratio_chutes',
    'hauteur.plage_demi_tons',
    'repetitions.total',
    'phrases.longueur_moyenne_mots',
    'temps_avant_demarrage_s'
  )),
  comparaison text check (comparaison in ('au_dessus', 'en_dessous')),
  seuil numeric,
  effet text not null check (effet in ('inclure', 'avancer')),
  actif boolean not null default true,
  cree_le timestamptz not null default now(),
  modifie_le timestamptz not null default now(),
  constraint regle_reponse_complete check (
    source <> 'reponse'
    or (question is not null and valeur is not null
        and mesure is null and comparaison is null and seuil is null)
  ),
  constraint regle_mesure_complete check (
    source <> 'mesure'
    or (mesure is not null and comparaison is not null and seuil is not null
        and question is null and valeur is null)
  ),
  constraint regle_valeur_connue check (
    question is null
    or (question = 'contexte' and valeur in ('travail', 'etudes', 'public', 'quotidien'))
    or (question = 'blocage' and valeur in ('trac', 'mots', 'regard', 'notes'))
    or (question = 'objectif' and valeur in ('stress', 'clarte', 'rythme', 'presence'))
  )
);
comment on table public.regles_parcours is
  'Les règles de Rebecca : si une réponse de l''accueil ou une mesure du diagnostic, alors ajouter un défi ou l''avancer en tête de son acte.';

drop trigger if exists regles_parcours_modifie_le on public.regles_parcours;
create trigger regles_parcours_modifie_le before update on public.regles_parcours
  for each row execute function public.definir_modifie_le();

alter table public.regles_parcours enable row level security;
drop policy if exists regles_parcours_admin on public.regles_parcours;
create policy regles_parcours_admin on public.regles_parcours for all to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));

-- ---------------------------------------------------------------------------------------------
-- La composition : quels défis, dans quel ordre, pour ces réponses et ces mesures. Une seule
-- fonction, lue par la construction du parcours et par l'aperçu de l'espace d'administration :
-- ce que Rebecca voit dans l'aperçu est exactement ce qu'une personne recevra.
-- ---------------------------------------------------------------------------------------------
create or replace function public.composer_parcours(p_reponses jsonb, p_mesures jsonb)
returns table (ordre_acte integer, defi_id uuid, rang integer, regles uuid[])
language sql
stable
security definer
set search_path = ''
as $$
  with regles_vraies as (
    select r.id, r.defi_id, r.effet
      from public.regles_parcours r
      join public.defis d on d.id = r.defi_id and d.actif
     where r.actif
       and (
         (r.source = 'reponse' and (p_reponses ->> r.question) = r.valeur)
         or (r.source = 'mesure' and (
               case r.comparaison
                 when 'au_dessus' then (p_mesures #>> string_to_array(r.mesure, '.'))::numeric > r.seuil
                 when 'en_dessous' then (p_mesures #>> string_to_array(r.mesure, '.'))::numeric < r.seuil
               end) is true)
       )
  ),
  par_defi as (
    select v.defi_id, bool_or(v.effet = 'avancer') as avance, array_agg(v.id order by v.id) as regles
      from regles_vraies v
     group by v.defi_id
  ),
  choisis as (
    select d.ordre_acte, d.id, d.ordre, coalesce(p.avance, false) as avance,
           coalesce(p.regles, '{}'::uuid[]) as regles
      from public.defis d
      left join par_defi p on p.defi_id = d.id
     where d.actif and (d.obligatoire or p.defi_id is not null)
  ),
  -- Un acte que les règles laissent vide pour cette personne garde tous ses défis : un trou dans
  -- la carte casserait la progression, et l'acte entier est ce que Rebecca a conçu.
  actes_vides as (
    select m.ordre
      from public.modeles_actes m
     where exists (select 1 from public.defis d where d.ordre_acte = m.ordre and d.actif)
       and not exists (select 1 from choisis c where c.ordre_acte = m.ordre)
  ),
  tous as (
    select c.ordre_acte, c.id, c.ordre, c.avance, c.regles from choisis c
    union all
    select d.ordre_acte, d.id, d.ordre, false, '{}'::uuid[]
      from public.defis d
     where d.actif and d.ordre_acte in (select a.ordre from actes_vides a)
  )
  select t.ordre_acte, t.id,
         (row_number() over (partition by t.ordre_acte order by t.avance desc, t.ordre))::integer,
         t.regles
    from tous t
   order by t.ordre_acte, 3;
$$;
revoke execute on function public.composer_parcours(jsonb, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- La construction du parcours, désormais composée. Elle reste une construction unique : un
-- parcours n'est jamais réécrit dans le dos de la personne. Une seule exception, et elle ne
-- défait rien : un parcours construit avant que le diagnostic soit analysé est reconstruit une
-- fois qu'il l'est, tant que la personne n'y a encore rien fait, pour que les règles qui lisent
-- le diagnostic aient leur chance. Les parcours statiques déjà en place ne bougent pas.
-- ---------------------------------------------------------------------------------------------
create or replace function public.obtenir_parcours()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_parcours uuid;
  v_source text;
  v_version text;
  v_reponses jsonb;
  v_mesures jsonb;
  v_acte record;
  v_acte_id uuid;
  v_etape record;
  v_nombre integer;
  v_ordre_global integer := 0;
  v_premier boolean := true;
  v_regles uuid[] := '{}'::uuid[];
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  select jsonb_build_object('contexte', r.contexte, 'blocage', r.blocage, 'objectif', r.objectif)
    into v_reponses
    from public.reponses_accueil r
   where r.utilisateur_id = v_uid;

  select a.mesures into v_mesures
    from public.tentatives t
    join public.analyses a on a.tentative_id = t.id
   where t.utilisateur_id = v_uid and t.type = 'diagnostic'
   order by t.cree_le desc
   limit 1;

  select p.id, p.source, p.version_regles into v_parcours, v_source, v_version
    from public.parcours p
   where p.utilisateur_id = v_uid;

  if v_parcours is not null then
    if v_source = 'genere'
       and v_mesures is not null
       and coalesce((v_version::jsonb ->> 'diagnostic')::boolean, false) = false
       and not exists (
         select 1 from public.tentatives t
           join public.etapes e on e.id = t.etape_id
          where e.parcours_id = v_parcours)
       and not exists (
         select 1 from public.etapes e where e.parcours_id = v_parcours and e.statut = 'validee')
    then
      delete from public.parcours where id = v_parcours;
      v_parcours := null;
    else
      return v_parcours;
    end if;
  end if;

  insert into public.parcours (utilisateur_id, source)
  values (v_uid, 'genere')
  on conflict (utilisateur_id) do nothing
  returning id into v_parcours;
  if v_parcours is null then
    -- a concurrent call built it first
    select id into v_parcours from public.parcours where utilisateur_id = v_uid;
    return v_parcours;
  end if;

  for v_acte in select * from public.modeles_actes order by ordre loop
    select count(*) into v_nombre
      from public.composer_parcours(v_reponses, v_mesures) c
     where c.ordre_acte = v_acte.ordre;

    insert into public.actes (parcours_id, ordre, titre, sous_titre, statut)
    values (
      v_parcours, v_acte.ordre, v_acte.titre, v_acte.sous_titre,
      case when v_premier and v_nombre > 0 then 'en_cours' else 'a_venir' end
    )
    returning id into v_acte_id;

    for v_etape in
      select c.defi_id, c.rang, c.regles, d.seuil_reussite
        from public.composer_parcours(v_reponses, v_mesures) c
        join public.defis d on d.id = c.defi_id
       where c.ordre_acte = v_acte.ordre
       order by c.rang
    loop
      v_ordre_global := v_ordre_global + 1;
      v_regles := v_regles || v_etape.regles;
      insert into public.etapes (parcours_id, acte_id, ordre_global, ordre, defi_id, seuil_reussite, statut)
      values (
        v_parcours, v_acte_id, v_ordre_global, v_etape.rang, v_etape.defi_id, v_etape.seuil_reussite,
        case when v_premier then 'disponible' else 'verrouillee' end
      );
      v_premier := false;
    end loop;
  end loop;

  -- Which rules built this path, and whether the diagnostic was there: enough to answer « why
  -- did this person get this challenge » from the database alone.
  update public.parcours
     set version_regles = jsonb_build_object(
           'regles', coalesce((select jsonb_agg(distinct x) from unnest(v_regles) x), '[]'::jsonb),
           'diagnostic', v_mesures is not null
         )::text
   where id = v_parcours;

  return v_parcours;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- L'aperçu, pour Rebecca : le parcours qu'une personne recevrait avec ces réponses et ces
-- mesures, acte par acte. Il lit la même composition que la construction réelle.
-- ---------------------------------------------------------------------------------------------
create or replace function public.apercu_parcours(
  p_contexte text default null,
  p_blocage text default null,
  p_objectif text default null,
  p_mesures jsonb default null
)
returns table (
  ordre_acte integer,
  titre_acte text,
  defi_id uuid,
  titre text,
  rang integer,
  obligatoire boolean,
  regles uuid[]
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select public.est_admin()) then
    raise exception 'admin requis' using errcode = '42501';
  end if;
  return query
    select c.ordre_acte, m.titre, c.defi_id, d.titre, c.rang, d.obligatoire, c.regles
      from public.composer_parcours(
             jsonb_strip_nulls(jsonb_build_object(
               'contexte', p_contexte, 'blocage', p_blocage, 'objectif', p_objectif)),
             p_mesures) c
      join public.defis d on d.id = c.defi_id
      join public.modeles_actes m on m.ordre = c.ordre_acte
     order by c.ordre_acte, c.rang;
end;
$$;
revoke execute on function public.apercu_parcours(text, text, text, jsonb) from public, anon;
grant execute on function public.apercu_parcours(text, text, text, jsonb) to authenticated;
