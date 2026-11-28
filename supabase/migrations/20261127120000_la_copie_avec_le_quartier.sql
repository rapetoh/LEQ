-- LEQ, migration "la_copie_avec_le_quartier" (2026-11-27).
--
-- The copy of a person's data (`copie_donnees`, the admin's « Télécharger la copie ») gains the
-- two things Le quartier records about what the person did: the blocks they made and the reports
-- they wrote. Same exclusions as the rest of the copy: nothing of anyone else, so neither the
-- person blocked nor the person reported is named, and the reports written about the person stay
-- out, since their authors were told « La personne signalée ne saura pas que c'est toi ».

create or replace function public.copie_donnees(p_uid uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_compte record;
begin
  if not (select public.est_admin()) then raise exception 'admin only' using errcode = '42501'; end if;
  -- A copy is made for someone who asked for it, never for any account the admin can see.
  if not exists (select 1 from public.demandes_export d where d.utilisateur_id = p_uid) then
    raise exception 'aucune_demande' using errcode = '42501';
  end if;
  select u.id, u.email::text as email, u.created_at, u.last_sign_in_at, coalesce(u.is_anonymous, false) as anonyme
    into v_compte
    from auth.users u where u.id = p_uid;
  if v_compte.id is null then raise exception 'compte_introuvable' using errcode = 'P0002'; end if;

  return jsonb_build_object(
    'personne', jsonb_build_object(
      'id', v_compte.id,
      'email', v_compte.email,
      'compte_cree_le', v_compte.created_at,
      'derniere_connexion_le', v_compte.last_sign_in_at,
      'compte_anonyme', v_compte.anonyme),
    'profil', coalesce((select jsonb_agg(to_jsonb(p)) from public.profils p where p.id = p_uid), '[]'::jsonb),
    'reponses_accueil', coalesce((select jsonb_agg(to_jsonb(r))
        from public.reponses_accueil r where r.utilisateur_id = p_uid), '[]'::jsonb),
    'prises', coalesce((select jsonb_agg(to_jsonb(x) order by x.cree_le) from (
        select t.*, a.mesures, a.transcription, a.fournisseur_transcription,
               e.sous_notes, e.note_totale, e.seuil_reussite, e.points_forts, e.axes_travail,
               e.exercice_court, e.redaction
          from public.tentatives t
          left join public.analyses a on a.tentative_id = t.id
          left join public.evaluations e on e.tentative_id = t.id
         where t.utilisateur_id = p_uid) x), '[]'::jsonb),
    'parcours', coalesce((select jsonb_agg(to_jsonb(p) || jsonb_build_object('etapes',
          (select jsonb_agg(to_jsonb(e) order by e.ordre_global) from public.etapes e where e.parcours_id = p.id)))
        from public.parcours p where p.utilisateur_id = p_uid), '[]'::jsonb),
    'points', coalesce((select jsonb_agg(to_jsonb(m) order by m.cree_le)
        from public.mouvements_points m where m.utilisateur_id = p_uid), '[]'::jsonb),
    'recuperations_serie', coalesce((select jsonb_agg(to_jsonb(r) order by r.cree_le)
        from public.recuperations_serie r where r.utilisateur_id = p_uid), '[]'::jsonb),
    'echanges_recompenses', coalesce((select jsonb_agg(to_jsonb(e) order by e.cree_le)
        from public.echanges_recompenses e where e.utilisateur_id = p_uid), '[]'::jsonb),
    'prises_publiques', coalesce((select jsonb_agg(to_jsonb(p) order by p.cree_le)
        from public.prises_publiques p where p.utilisateur_id = p_uid), '[]'::jsonb),
    -- The takes they compared belong to other people: the vote is given, the preference is not.
    'votes_emis', coalesce((select jsonb_agg(jsonb_build_object(
          'id', v.id, 'sujet_id', v.sujet_id, 'paire', v.paire, 'cree_le', v.cree_le) order by v.cree_le)
        from public.votes v where v.votant_id = p_uid), '[]'::jsonb),
    -- The duel, without the other person's identifier and without the invitation token.
    'duels', coalesce((select jsonb_agg(jsonb_build_object(
          'id', d.id, 'sujet', d.sujet, 'duree_max_s', d.duree_max_s, 'statut', d.statut,
          'verdict', d.verdict, 'echeance', d.echeance, 'clos_le', d.clos_le,
          'cree_le', d.cree_le, 'modifie_le', d.modifie_le,
          'je_suis_l_inviteur', d.inviteur_id = p_uid,
          'passages', (select jsonb_agg(jsonb_build_object(
              'cree_le', pp.cree_le, 'est_la_mienne', pp.utilisateur_id = p_uid))
              from public.prises_publiques pp where pp.duel_id = d.id)) order by d.cree_le)
        from public.duels d where d.inviteur_id = p_uid or d.invite_id = p_uid), '[]'::jsonb),
    'debats', coalesce((select jsonb_agg(to_jsonb(d) || jsonb_build_object('tours',
          (select jsonb_agg(to_jsonb(t) order by t.numero) from public.tours_debat t where t.debat_id = d.id))
          order by d.commence_le)
        from public.debats d where d.utilisateur_id = p_uid), '[]'::jsonb),
    'parties_ville', coalesce((select jsonb_agg(to_jsonb(p) order by p.joue_le)
        from public.parties p where p.utilisateur_id = p_uid), '[]'::jsonb),
    'abonnements', coalesce((select jsonb_agg(to_jsonb(a))
        from public.abonnements a where a.utilisateur_id = p_uid), '[]'::jsonb),
    'paiements', coalesce((select jsonb_agg(to_jsonb(p) order by p.paye_le)
        from public.paiements p where p.utilisateur_id = p_uid), '[]'::jsonb),
    'appareils_notifies', coalesce((select jsonb_agg(jsonb_build_object(
          'id', j.id, 'plateforme', j.plateforme, 'desactive_le', j.desactive_le, 'cree_le', j.cree_le))
        from public.jetons_push j where j.utilisateur_id = p_uid), '[]'::jsonb),
    'demandes_de_copie', coalesce((select jsonb_agg(to_jsonb(d) order by d.cree_le)
        from public.demandes_export d where d.utilisateur_id = p_uid), '[]'::jsonb),
    'suspensions', coalesce((select jsonb_agg(to_jsonb(s) order by s.cree_le)
        from public.suspensions s where s.utilisateur_id = p_uid), '[]'::jsonb),
    -- Le quartier: the blocks the person made and the reports they wrote, without the other
    -- account, as a duel gives no other account. A report about the person is not theirs: its
    -- author was promised the person would not know.
    'blocages', coalesce((select jsonb_agg(jsonb_build_object('cree_le', b.cree_le) order by b.cree_le)
        from public.blocages b where b.bloqueur_id = p_uid), '[]'::jsonb),
    'signalements_ecrits', coalesce((select jsonb_agg(jsonb_build_object(
          'id', s.id, 'motif', s.motif, 'detail', s.detail, 'statut', s.statut,
          'traite_le', s.traite_le, 'cree_le', s.cree_le) order by s.cree_le)
        from public.signalements s where s.auteur_id = p_uid), '[]'::jsonb)
  );
end;
$$;
revoke execute on function public.copie_donnees(uuid) from public, anon;
grant execute on function public.copie_donnees(uuid) to authenticated;
