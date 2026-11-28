-- LEQ, migration "defis_quartier_en_attente" (2026-11-27).
--
-- A challenge from a house is the one thing in LEQ that reaches a stranger who asked for nothing:
-- a push « {prénom} te défie ». One duel at most joins two people, but nothing stopped one person
-- from challenging every house of their city at once. Now a person has at most
-- `defis_quartier_en_attente_max` challenges from houses waiting for an answer (5, in the admin's
-- Configuration): a challenge stops waiting once the person challenged has spoken, once it ends,
-- or once its deadline passes. Duels by link are not counted: a link reaches only whoever it is
-- sent to.

insert into public.configuration (cle, type, valeur, description)
values ('defis_quartier_en_attente_max', 'nombre', '5'::jsonb,
        'Défis lancés depuis une maison qui attendent une réponse en même temps, par personne')
on conflict (cle) do nothing;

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
  v_plafond integer;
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
  -- A few challenges waiting at a time: the next one once someone has answered or the oldest has
  -- run out. Counted under a lock of the challenger's own, so two taps never pass the cap together.
  perform pg_advisory_xact_lock(hashtextextended('defis:' || v_uid::text, 0));
  select coalesce((valeur #>> '{}')::integer, 5) into v_plafond
    from public.configuration where cle = 'defis_quartier_en_attente_max';
  if (select count(*) from public.duels d
       where d.inviteur_id = v_uid and d.origine = 'quartier' and d.statut = 'ouvert'
         and d.echeance > now()
         and not exists (select 1 from public.prises_publiques pp
                          where pp.duel_id = d.id and pp.utilisateur_id = d.invite_id)) >= v_plafond then
    raise exception 'trop_de_defis' using errcode = 'P0001';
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
