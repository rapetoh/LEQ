-- LEQ, migration "les_jeux" (2026-10-11).
--
-- Rebecca wants the promise of the app to be « jouer et apprendre en même temps »: a few game
-- mechanics, fed with her content, placed on the path among the recorded défis. A game is a défi
-- of format `jeu`, whose `jeu` column holds the mechanic and its content (`JeuSchema` in
-- @leq/domaine). Three mechanics are played by tapping and two out loud.
--
-- What changes, in order:
--   1. the flag `jeux`, off: a phone on a build without games cannot read a défi of format
--      `jeu`, so no game reaches a path before the build that plays them is installed;
--   2. `defis.format` accepts `jeu`, `defis.jeu` holds the game, `tentatives.jeu` what was played
--      and what it gave;
--   3. a game played by tapping is an attempt with no audio: it queues `evaluer_jeu` instead of
--      the analysis, and the worker scores it with the same code the phone used;
--   4. `appliquer_resultat` validates a game step on the game's own rule, not the grid's;
--   5. tries of a game played by tapping do not count against the daily tries: they cost
--      nothing to analyse, and replaying is the game;
--   6. the path follows the bank on the part not yet walked: a défi added to the bank joins the
--      acts not yet crossed, after the step the person is on (so Roch's and Rebecca's paths get
--      the games too). The steps already validated never move;
--   7. six provisional games, written by me from the mockup's acts, interleaved in acts I and II.

-- 1. the flag ------------------------------------------------------------------------------------
alter table public.drapeaux drop constraint if exists drapeaux_cle_check;
alter table public.drapeaux
  add constraint drapeaux_cle_check check (cle in ('arene', 'duels', 'face_a_face', 'jeux'));
insert into public.drapeaux (cle, actif) values ('jeux', false) on conflict (cle) do nothing;

-- 2. columns -------------------------------------------------------------------------------------
alter table public.defis drop constraint if exists defis_format_check;
alter table public.defis
  add constraint defis_format_check check (format in ('standard', 'texte', 'long', 'jeu'));
alter table public.defis add column if not exists jeu jsonb;
alter table public.defis drop constraint if exists defis_jeu_check;
alter table public.defis
  add constraint defis_jeu_check check ((format = 'jeu') = (jeu is not null));
comment on column public.defis.jeu is
  'Le jeu d''un défi de format jeu : la mécanique et son contenu (JeuSchema). Null pour les autres formats.';

alter table public.tentatives add column if not exists jeu jsonb;
comment on column public.tentatives.jeu is
  'Ce qui a été joué ({reponses}) et, une fois noté, ce que ça a donné ({resultat}). Null pour une prise qui n''est pas un jeu.';

-- 3. a game played by tapping goes to the worker, never to the analysis ---------------------------
create or replace function public.creer_job_analyse()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.chemin_audio is null and new.jeu is not null then
    insert into public.jobs (type, charge, cle_idempotence)
    values ('evaluer_jeu', jsonb_build_object('tentative_id', new.id), 'jeu:' || new.id::text)
    on conflict (cle_idempotence) do nothing;
    return new;
  end if;
  insert into public.jobs (type, charge, cle_idempotence)
  values (
    'analyser_tentative',
    jsonb_build_object('tentative_id', new.id),
    'analyser:' || new.id::text
  )
  on conflict (cle_idempotence) do nothing;
  return new;
end;
$$;

-- 4. a game step is validated by the game ---------------------------------------------------------
create or replace function public.appliquer_resultat(p_tentative_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t record;
  v_e record;
  v_format text;
  v_note numeric;
  v_res text;
  v_suivante record;
  v_sans_grille boolean;
  v_valide boolean;
begin
  select * into v_t from public.tentatives where id = p_tentative_id;
  if v_t.id is null or v_t.type <> 'etape' or v_t.etape_id is null then
    return null;
  end if;
  -- Already applied by a previous run of the pipeline: same answer, no second count.
  if v_t.resultat is not null then
    return v_t.resultat;
  end if;
  select * into v_e from public.etapes where id = v_t.etape_id for update;
  if v_e.id is null or v_e.statut = 'validee' then
    return null;
  end if;
  select d.format into v_format from public.defis d where d.id = v_e.defi_id;

  if v_format = 'jeu' then
    -- The game has its own rule, scored by the worker before this runs. No result means the
    -- scoring did not happen, which is not a failure of the person.
    if v_t.jeu is null or jsonb_typeof(v_t.jeu -> 'resultat') is distinct from 'object' then
      update public.tentatives set resultat = 'non_evaluee' where id = p_tentative_id;
      return 'non_evaluee';
    end if;
    v_valide := coalesce((v_t.jeu #>> '{resultat,reussi}')::boolean, false);
  else
    select note_totale into v_note from public.evaluations where tentative_id = p_tentative_id;

    -- A take the grid could not score is not a failure: nothing was measured against anything.
    -- What such a take does to the step is Rebecca's call (chapter 4), so it is a setting. Off,
    -- the step waits for the grid and the application says so. On, recording validates it.
    select coalesce((valeur #>> '{}')::boolean, false) into v_sans_grille
      from public.configuration where cle = 'validation_sans_grille';
    v_sans_grille := coalesce(v_sans_grille, false);

    if v_note is null and not v_sans_grille then
      update public.tentatives set resultat = 'non_evaluee' where id = p_tentative_id;
      return 'non_evaluee';
    end if;

    v_valide := case when v_note is null then v_sans_grille else v_note >= v_e.seuil_reussite end;
  end if;

  if v_valide then
    update public.etapes
       set statut = 'validee', validee_le = now(), tentative_validante_id = p_tentative_id
     where id = v_e.id;
    select * into v_suivante
      from public.etapes
     where parcours_id = v_e.parcours_id and ordre_global > v_e.ordre_global
     order by ordre_global limit 1;
    if v_suivante.id is not null then
      update public.etapes set statut = 'disponible' where id = v_suivante.id and statut = 'verrouillee';
      if v_suivante.acte_id <> v_e.acte_id then
        update public.actes set statut = 'traverse', traverse_le = now() where id = v_e.acte_id;
        update public.actes set statut = 'en_cours' where id = v_suivante.acte_id;
      end if;
    else
      update public.actes set statut = 'traverse', traverse_le = now() where id = v_e.acte_id;
    end if;
    insert into public.mouvements_points (utilisateur_id, montant, motif, reference)
    select v_t.utilisateur_id, d.points, 'defi_valide', p_tentative_id::text
      from public.defis d where d.id = v_e.defi_id and d.points > 0
    on conflict (motif, reference) do nothing;
    v_res := 'etape_validee';
  else
    -- A lost game is played again; the targeted exercise is for a recorded défi that resists.
    update public.etapes
       set nombre_echecs = nombre_echecs + 1,
           rattrapage_propose = case when v_format = 'jeu' then rattrapage_propose
                                     else (nombre_echecs + 1 >= 2) end
     where id = v_e.id;
    v_res := 'etape_echouee';
  end if;

  update public.tentatives set resultat = v_res where id = p_tentative_id;
  return v_res;
end;
$$;
revoke execute on function public.appliquer_resultat(uuid) from public, anon, authenticated;
grant execute on function public.appliquer_resultat(uuid) to service_role;

-- 6. the composition leaves games out while the flag is off -------------------------------------
create or replace function public.composer_parcours(p_reponses jsonb, p_mesures jsonb)
returns table (ordre_acte integer, defi_id uuid, rang integer, regles uuid[])
language sql
stable
security definer
set search_path = ''
as $$
  with defis_ouverts as (
    select d.* from public.defis d
     where d.actif and (d.format <> 'jeu' or public.drapeau_actif('jeux'))
  ),
  regles_vraies as (
    select r.id, r.defi_id, r.effet
      from public.regles_parcours r
      join defis_ouverts d on d.id = r.defi_id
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
      from defis_ouverts d
      left join par_defi p on p.defi_id = d.id
     where d.obligatoire or p.defi_id is not null
  ),
  -- Un acte que les règles laissent vide pour cette personne garde tous ses défis : un trou dans
  -- la carte casserait la progression, et l'acte entier est ce que Rebecca a conçu.
  actes_vides as (
    select m.ordre
      from public.modeles_actes m
     where exists (select 1 from defis_ouverts d where d.ordre_acte = m.ordre)
       and not exists (select 1 from choisis c where c.ordre_acte = m.ordre)
  ),
  tous as (
    select c.ordre_acte, c.id, c.ordre, c.avance, c.regles from choisis c
    union all
    select d.ordre_acte, d.id, d.ordre, false, '{}'::uuid[]
      from defis_ouverts d
     where d.ordre_acte in (select a.ordre from actes_vides a)
  )
  select t.ordre_acte, t.id,
         (row_number() over (partition by t.ordre_acte order by t.avance desc, t.ordre))::integer,
         t.regles
    from tous t
   order by t.ordre_acte, 3;
$$;
revoke execute on function public.composer_parcours(jsonb, jsonb) from public, anon, authenticated;

-- 6. the part of the path not yet walked follows the bank ---------------------------------------
-- A défi the composition gives this person and the path does not hold joins its act, unless the
-- act is crossed. It goes after the steps that come before it in the bank, and never before the
-- step the person is on: what was validated or is available stays where it is.
create or replace function public.completer_parcours(p_parcours uuid, p_reponses jsonb, p_mesures jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c record;
  v_acte record;
  v_pos integer;
  v_ajoutes integer := 0;
begin
  for v_c in
    select c.ordre_acte, c.defi_id, d.ordre as ordre_banque, d.seuil_reussite
      from public.composer_parcours(p_reponses, p_mesures) c
      join public.defis d on d.id = c.defi_id
     where not exists (
       select 1 from public.etapes e where e.parcours_id = p_parcours and e.defi_id = c.defi_id)
     order by c.ordre_acte, c.rang
  loop
    select * into v_acte from public.actes where parcours_id = p_parcours and ordre = v_c.ordre_acte;
    if v_acte.id is null or v_acte.statut = 'traverse' then
      continue;
    end if;
    select greatest(
             coalesce(max(e.ordre) filter (where d.ordre < v_c.ordre_banque), 0),
             coalesce(max(e.ordre) filter (where e.statut <> 'verrouillee'), 0))
      into v_pos
      from public.etapes e
      join public.defis d on d.id = e.defi_id
     where e.acte_id = v_acte.id;
    -- Make room in the act, then insert; the global order is rebuilt below.
    update public.etapes set ordre = ordre + 100000 where acte_id = v_acte.id and ordre > v_pos;
    update public.etapes set ordre = ordre - 100000 + 1 where acte_id = v_acte.id and ordre > 100000;
    insert into public.etapes (parcours_id, acte_id, ordre_global, ordre, defi_id, seuil_reussite, statut)
    values (p_parcours, v_acte.id,
            100000 + v_pos + 1 + (select coalesce(max(ordre_global), 0) from public.etapes where parcours_id = p_parcours),
            v_pos + 1, v_c.defi_id, v_c.seuil_reussite, 'verrouillee');
    v_ajoutes := v_ajoutes + 1;
  end loop;

  if v_ajoutes > 0 then
    update public.etapes set ordre_global = ordre_global + 1000000 where parcours_id = p_parcours;
    update public.etapes e
       set ordre_global = n.rang
      from (select e2.id, row_number() over (order by a.ordre, e2.ordre) as rang
              from public.etapes e2 join public.actes a on a.id = e2.acte_id
             where e2.parcours_id = p_parcours) n
     where e.id = n.id;
  end if;
  return v_ajoutes;
end;
$$;
revoke execute on function public.completer_parcours(uuid, jsonb, jsonb) from public, anon, authenticated;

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
      -- What Rebecca added to the bank since reaches the part of the path not yet walked.
      perform public.completer_parcours(v_parcours, v_reponses, v_mesures);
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

  update public.parcours
     set version_regles = jsonb_build_object(
           'regles', coalesce((select jsonb_agg(distinct x) from unnest(v_regles) x), '[]'::jsonb),
           'diagnostic', v_mesures is not null
         )::text
   where id = v_parcours;

  return v_parcours;
end;
$$;

-- 5. the day's step carries the game, and tapping is not counted against the tries ---------------
create or replace function public.etape_du_jour()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_parcours uuid;
  v_tz text;
  v_jour date;
  v_formule text;
  v_lim_etapes integer;
  v_lim_essais integer;
  v_validees integer;
  v_essais integer := 0;
  v_etape record;
  v_raison text;
  v_nb_etapes_acte integer;
  v_a_des_etapes boolean;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  v_parcours := public.obtenir_parcours();
  select coalesce(fuseau_horaire, 'Europe/Paris') into v_tz from public.profils where id = v_uid;
  v_tz := coalesce(v_tz, 'Europe/Paris');
  v_jour := (now() at time zone v_tz)::date;
  v_formule := public.formule_de(v_uid);

  -- The tier's own row, so a third tier is a setting and not a release.
  select etapes_par_jour into v_lim_etapes from public.formules where cle = v_formule and actif;
  v_lim_etapes := coalesce(v_lim_etapes, 1);
  select coalesce((valeur #>> '{}')::integer, 3) into v_lim_essais from public.configuration where cle = 'essais_max_etape_par_jour';
  v_lim_essais := coalesce(v_lim_essais, 3);

  select count(*) into v_validees
    from public.etapes e
   where e.parcours_id = v_parcours and e.statut = 'validee'
     and (e.validee_le at time zone v_tz)::date = v_jour;

  select e.id, e.ordre_global, e.ordre, e.statut, e.nombre_echecs, e.rattrapage_propose, e.seuil_reussite,
         a.ordre as acte_ordre, a.titre as acte_titre, a.sous_titre as acte_sous_titre, a.id as acte_id,
         d.id as defi_id, d.cle, d.format, d.titre, d.consigne, d.focus, d.plan, d.texte_a_lire,
         d.duree_lecture_s, d.duree_preparation_s, d.duree_max_s, d.points, d.competence, d.provisoire,
         d.jeu
    into v_etape
    from public.etapes e
    join public.actes a on a.id = e.acte_id
    join public.defis d on d.id = e.defi_id
   where e.parcours_id = v_parcours and e.statut = 'disponible'
   order by e.ordre_global
   limit 1;

  select exists (select 1 from public.etapes where parcours_id = v_parcours) into v_a_des_etapes;

  if v_etape.id is not null then
    -- A game played by tapping costs nothing to score and is meant to be replayed: its tries
    -- are not counted. A game played out loud goes through the analysis and counts like a take.
    select count(*) into v_essais
      from public.tentatives t
     where t.utilisateur_id = v_uid and t.type = 'etape' and t.etape_id = v_etape.id
       and t.statut <> 'abandon_technique'
       and (t.jeu is null or (t.jeu #>> '{reponses,mecanique}') in ('sans_euh', 'mots_imposes'))
       and (t.enregistre_le at time zone v_tz)::date = v_jour;
    select count(*) into v_nb_etapes_acte from public.etapes where acte_id = v_etape.acte_id;
  end if;

  v_raison := case
    when v_etape.id is null and v_a_des_etapes then 'parcours_termine'
    when v_etape.id is null then 'aucune_etape'
    when v_lim_etapes > 0 and v_validees >= v_lim_etapes then 'limite_jour'
    when v_lim_essais > 0 and v_essais >= v_lim_essais then 'limite_essais'
    else 'ok'
  end;

  return jsonb_build_object(
    'formule', v_formule,
    'rythme', jsonb_build_object(
      'jour', v_jour,
      'fuseau_horaire', v_tz,
      'etapes_validees_aujourdhui', v_validees,
      'essais_aujourdhui', v_essais,
      'limite_etapes', v_lim_etapes,
      'limite_essais', v_lim_essais,
      'peut_enregistrer', v_raison = 'ok',
      'raison', v_raison
    ),
    'etape', case when v_etape.id is null then null else jsonb_build_object(
      'id', v_etape.id, 'ordre_global', v_etape.ordre_global, 'ordre', v_etape.ordre, 'statut', v_etape.statut,
      'nombre_echecs', v_etape.nombre_echecs, 'rattrapage_propose', v_etape.rattrapage_propose,
      'seuil_reussite', v_etape.seuil_reussite, 'nb_etapes_acte', v_nb_etapes_acte
    ) end,
    'acte', case when v_etape.id is null then null else jsonb_build_object(
      'id', v_etape.acte_id, 'ordre', v_etape.acte_ordre, 'titre', v_etape.acte_titre, 'sous_titre', v_etape.acte_sous_titre
    ) end,
    'defi', case when v_etape.id is null then null else jsonb_build_object(
      'id', v_etape.defi_id, 'cle', v_etape.cle, 'format', v_etape.format, 'titre', v_etape.titre,
      'consigne', v_etape.consigne, 'focus', v_etape.focus, 'plan', v_etape.plan, 'texte_a_lire', v_etape.texte_a_lire,
      'duree_lecture_s', v_etape.duree_lecture_s, 'duree_preparation_s', v_etape.duree_preparation_s,
      'duree_max_s', v_etape.duree_max_s, 'points', v_etape.points, 'competence', v_etape.competence,
      'provisoire', v_etape.provisoire, 'jeu', v_etape.jeu
    ) end
  );
end;
$$;
revoke execute on function public.etape_du_jour() from public, anon;
grant execute on function public.etape_du_jour() to authenticated, service_role;

-- 7. six provisional games ------------------------------------------------------------------------
-- Inserted after a named défi of the bank when it is there, at the end of the act otherwise, so a
-- bank Rebecca has reordered still gets them in a sensible place. Provisional, like every row I
-- wrote: she rewrites them in her space.
create or replace function pg_temp.inserer_jeu(
  p_cle text, p_apres text, p_acte integer, p_titre text, p_consigne text, p_focus text,
  p_points integer, p_competence text, p_duree integer, p_jeu jsonb)
returns void
language plpgsql
as $$
declare v_pos integer;
begin
  if exists (select 1 from public.defis where cle = p_cle) then return; end if;
  select ordre into v_pos from public.defis where cle = p_apres and ordre_acte = p_acte;
  if v_pos is null then
    select coalesce(max(ordre), 0) into v_pos from public.defis where ordre_acte = p_acte;
  end if;
  update public.defis set ordre = ordre + 100000 where ordre_acte = p_acte and ordre > v_pos;
  update public.defis set ordre = ordre - 100000 + 1 where ordre_acte = p_acte and ordre > 100000;
  insert into public.defis (cle, ordre_acte, ordre, format, titre, consigne, focus, plan, texte_a_lire,
                            duree_lecture_s, duree_preparation_s, duree_max_s, points, competence,
                            seuil_reussite, provisoire, actif, obligatoire, jeu)
  values (p_cle, p_acte, v_pos + 1, 'jeu', p_titre, p_consigne, p_focus, '[]'::jsonb, null,
          null, null, p_duree, p_points, p_competence, 0, true, true, true, p_jeu);
end;
$$;

select pg_temp.inserer_jeu(
  'jeu_mots_qui_tombent', 'premier_bonjour', 1,
  'Les mots qui tombent',
  'Attrape les mots qui donnent du poids à une phrase. Laisse tomber les mots béquilles : chacun que tu touches te coûte une vie.',
  'les mots béquilles', 15, 'Mots béquilles', 60,
  jsonb_build_object('version', 1, 'mecanique', 'mots_tombants',
    'bons', jsonb_build_array('d''abord', 'ensuite', 'finalement', 'parce que', 'par exemple',
      'imaginez', 'précisément', 'retenez', 'autrement dit', 'en revanche', 'concrètement',
      'pourtant'),
    'pieges', jsonb_build_array('euh', 'du coup', 'en fait', 'genre', 'voilà', 'bah', 'tu vois',
      'en gros'),
    'vies', 3, 'duree_s', 45, 'min_attrapes', 10));

select pg_temp.inserer_jeu(
  'jeu_trente_secondes_sans_euh', 'voix_posee', 1,
  'Trente secondes sans euh',
  'Un sujet est tiré au sort. Parle trente secondes dessus. Chaque mot béquille que l''analyse entend te coûte une vie.',
  'tes mots béquilles', 25, 'Mots béquilles', 40,
  jsonb_build_object('version', 1, 'mecanique', 'sans_euh',
    'sujets', jsonb_build_array('Ton plat préféré, et pourquoi', 'Le dernier film qui t''a marqué',
      'Une ville où tu aimerais vivre', 'Ce que tu fais le dimanche matin',
      'L''objet que tu emporterais sur une île'),
    'duree_s', 30, 'vies', 3));

select pg_temp.inserer_jeu(
  'jeu_mots_qui_relient', 'respiration_basse', 1,
  'Les mots qui relient',
  'Complète chaque phrase avec le mot qui la fait avancer. Quinze secondes par phrase.',
  'les liens entre tes idées', 15, 'Structure', 60,
  jsonb_build_object('version', 1, 'mecanique', 'phrase_a_trou', 'min_bonnes', 4,
    'secondes_par_question', 15,
    'questions', jsonb_build_array(
      jsonb_build_object('phrase', 'J''ai trois raisons de changer de travail. ___, je n''apprends plus rien.',
        'choix', jsonb_build_array('D''abord', 'Du coup', 'Bref'), 'bonne', 0,
        'explication', '« D''abord » annonce la première raison : on sait qu''il y en aura d''autres.'),
      jsonb_build_object('phrase', 'Le projet a pris du retard. ___, nous avons tenu le budget.',
        'choix', jsonb_build_array('Pourtant', 'Donc', 'Ensuite'), 'bonne', 0,
        'explication', '« Pourtant » oppose les deux faits : le retard, puis la bonne nouvelle.'),
      jsonb_build_object('phrase', 'Je voudrais vous convaincre d''une seule chose. ___ : chaque minute de préparation vous en fait gagner dix.',
        'choix', jsonb_build_array('La voici', 'Genre', 'En fait'), 'bonne', 0,
        'explication', '« La voici » annonce l''idée et la met en valeur.'),
      jsonb_build_object('phrase', 'Nos clients partent. ___, trois sur dix ne reviennent jamais après un premier achat.',
        'choix', jsonb_build_array('Voilà', 'Concrètement', 'Enfin bref'), 'bonne', 1,
        'explication', '« Concrètement » fait passer de l''idée au chiffre.'),
      jsonb_build_object('phrase', 'Nous avons vu le problème, puis les solutions. ___, voyons ce que nous décidons.',
        'choix', jsonb_build_array('Du coup', 'Tu vois', 'Maintenant'), 'bonne', 2,
        'explication', '« Maintenant » marque le passage à l''étape suivante.'),
      jsonb_build_object('phrase', '___, je vous laisse avec une question : que feriez-vous à ma place ?',
        'choix', jsonb_build_array('En gros', 'Pour finir', 'Bon'), 'bonne', 1,
        'explication', '« Pour finir » prévient que la conclusion arrive : la salle se reconcentre.'))));

select pg_temp.inserer_jeu(
  'jeu_pitch_en_desordre', 'trois_phrases', 2,
  'Le pitch en désordre',
  'Les morceaux d''un discours d''une minute sont mélangés. Touche-les dans le bon ordre, de l''accroche à l''appel.',
  'la construction du propos', 15, 'Structure', 60,
  jsonb_build_object('version', 1, 'mecanique', 'bon_ordre', 'max_erreurs', 2,
    'situation', 'Une minute pour convaincre ton équipe d''essayer les réunions debout.',
    'morceaux', jsonb_build_array(
      jsonb_build_object('role', 'L''accroche', 'texte', 'Combien de nos réunions finissent à l''heure ?'),
      jsonb_build_object('role', 'Le constat', 'texte', 'La semaine dernière, sur cinq réunions, une seule a tenu son horaire.'),
      jsonb_build_object('role', 'La proposition', 'texte', 'Je vous propose d''essayer les réunions debout pendant un mois.'),
      jsonb_build_object('role', 'La preuve', 'texte', 'Les équipes qui l''ont fait raccourcissent leurs réunions d''un tiers.'),
      jsonb_build_object('role', 'L''appel', 'texte', 'On commence lundi : qui est partant ?'))));

select pg_temp.inserer_jeu(
  'jeu_trois_mots_imposes', 'silence_une_seconde', 2,
  'Trois mots imposés',
  'Un sujet et trois mots sont tirés au sort. Parle quarante-cinq secondes et place les trois mots, sans que ça s''entende.',
  'les trois mots, placés naturellement', 25, 'Improvisation', 55,
  jsonb_build_object('version', 1, 'mecanique', 'mots_imposes', 'duree_s', 45,
    'series', jsonb_build_array(
      jsonb_build_object('sujet', 'Le travail dans dix ans', 'mots', jsonb_build_array('robot', 'liberté', 'café')),
      jsonb_build_object('sujet', 'Ton dernier voyage', 'mots', jsonb_build_array('valise', 'silence', 'rencontre')),
      jsonb_build_object('sujet', 'Pourquoi apprendre à parler en public', 'mots', jsonb_build_array('peur', 'miroir', 'applaudissements')),
      jsonb_build_object('sujet', 'La ville idéale', 'mots', jsonb_build_array('vélo', 'arbre', 'marché')))));

select pg_temp.inserer_jeu(
  'jeu_une_minute_sans_euh', 'sans_notes', 2,
  'Une minute sans euh',
  'Un sujet est tiré au sort. Parle une minute entière. Chaque mot béquille que l''analyse entend te coûte une vie.',
  'tes mots béquilles, sur la durée', 25, 'Mots béquilles', 70,
  jsonb_build_object('version', 1, 'mecanique', 'sans_euh', 'duree_s', 60, 'vies', 3,
    'sujets', jsonb_build_array('Ce que tu changerais dans ton quartier',
      'Une personne qui t''a appris quelque chose', 'Le meilleur conseil qu''on t''a donné',
      'Pourquoi tu fais le métier que tu fais', 'Une décision que tu ne regrettes pas')));
