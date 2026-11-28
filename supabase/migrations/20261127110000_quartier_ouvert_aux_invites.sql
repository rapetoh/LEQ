-- Le quartier is open to the people who play without an account (docs/VILLE.md, « Le quartier »).
--
-- 20261127100000_le_quartier kept anonymous accounts out of every city, on the premise that they
-- never play the city. They do: the first launch opens an anonymous session, « Plus tard » skips
-- the account, and the whole city plays without one. Walking the hosted project on 2026-11-27 with
-- such a session showed an empty neighbourhood, and that player's own house was in nobody's city.
--
-- The rule now: a guest who plays lives in the city like everyone else, sees the others' houses,
-- can be challenged from a house and answers in the app, and can block and report (keeping
-- oneself safe never waits for an account). Starting a duel still needs an account, as it does
-- from the Arena (exiger_createur_duel, unchanged).

/** The rule of who lives in p_uid's city, unchanged except that a guest who plays is there too. */
create or replace function public.voisins_de(p_uid uuid, p_joueur uuid default null)
returns table (id uuid, adresse integer, derniere_partie timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select pr.id, pr.adresse, dp.joue_le
    from public.profils pr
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
     and dp.joue_le is not null
     and not public.blocage_entre(p_uid, pr.id);
$$;
revoke execute on function public.voisins_de(uuid, uuid) from public, anon, authenticated;

/** The houses of the caller's city: a guest sees them as everyone does. */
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
 * Blocks a player: each leaves the other's city at the next refresh, and no duel joins them
 * again. A duel still open between them ends now, unanswered, its audio marked for deletion,
 * and nobody is told. Blocking twice changes nothing. A guest blocks as everyone does.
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
  if (select public.est_suspendu()) then raise exception 'compte_suspendu' using errcode = '42501'; end if;
  delete from public.blocages where bloqueur_id = v_uid and bloque_id = p_joueur;
end;
$$;
revoke execute on function public.debloquer_joueur(uuid) from public, anon;
grant execute on function public.debloquer_joueur(uuid) to authenticated;

/**
 * Reports a player to the admin's « Signalements ». One report per author and target stays open
 * until Rebecca closes it; a second one meanwhile is refused with `deja_signale`. Answers the id
 * of the report. A guest reports as everyone does.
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
