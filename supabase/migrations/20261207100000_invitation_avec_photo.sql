-- The duel invitation shows who is asking: the page opens on the inviter's face against the empty
-- seat of the person who opened the link, as the app's duel does. The first name was already
-- there; the picture's path joins it. The `avatars` bucket is public by itself, so the page reads
-- the picture with no session.

create or replace function public.lire_duel_par_jeton(p_jeton text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_d public.duels;
  v_uid uuid := (select auth.uid());
begin
  select * into v_d from public.duels where jeton = p_jeton;
  if v_d.id is null then return jsonb_build_object('raison', 'introuvable'); end if;
  return jsonb_build_object(
    'raison', 'ok',
    'id', v_d.id,
    'sujet', v_d.sujet,
    'statut', v_d.statut,
    'duree_max_s', v_d.duree_max_s,
    'echeance', v_d.echeance,
    'deja_repondu', v_d.invite_id is not null,
    'c_est_moi', v_uid is not null and v_d.invite_id = v_uid,
    'c_est_mon_duel', v_uid is not null and v_d.inviteur_id = v_uid,
    'inviteur_prenom', (select prenom from public.profils where id = v_d.inviteur_id),
    'inviteur_avatar', (select avatar_chemin from public.profils where id = v_d.inviteur_id));
end;
$$;
grant execute on function public.lire_duel_par_jeton(text) to anon, authenticated;
