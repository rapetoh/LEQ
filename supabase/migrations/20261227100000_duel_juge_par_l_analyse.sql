-- ---------------------------------------------------------------------------------------------
-- Un duel se termine par un gagnant, avec ou sans grille.
--
-- Until now the verdict compared the two grid totals and nothing else, so with no grid published
-- every duel closed `sans_verdict`: two people spoke on the same subject and were told to compare
-- for themselves. Roch, 2026-12-27: LEQ does not launch without the duels, and a duel is a duel
-- because someone wins it.
--
-- Each duel take now also carries the analysis' own score of the whole take, out of 100
-- (`evaluations.note_modele`, written by the worker from the subject, the transcript and the
-- measures, the way La Ville's scenes are judged by the model). Rebecca's grid keeps the first
-- word: with both grid totals the grid decides, as before. When either is missing (no grid yet,
-- or one take scored before her grid was published and the other after), both takes are
-- compared on the analysis' score instead, never one of each. Only when that is missing too does
-- the duel close `sans_verdict`. `duels.juge` records which one decided, so a verdict of the
-- analysis is never presented as Rebecca's.
-- ---------------------------------------------------------------------------------------------

alter table public.evaluations add column if not exists note_modele smallint
  check (note_modele between 0 and 100);
comment on column public.evaluations.note_modele is
  'Duel takes: the analysis'' own score of the whole take, out of 100, without the grid. Decides a duel when the grid cannot.';

alter table public.duels add column if not exists juge text
  check (juge in ('grille', 'analyse'));
comment on column public.duels.juge is
  'Who decided the verdict: grille (both grid totals) or analyse (the analysis'' own scores). Null while open, expired or sans_verdict.';

-- Faithful copy of the function (20260918010000) otherwise.
create or replace function public.cloturer_duel(p_duel uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_d public.duels;
  v_inviteur numeric;
  v_invite numeric;
  v_inviteur_analyse numeric;
  v_invite_analyse numeric;
  v_a_parle_inviteur boolean;
  v_a_parle_invite boolean;
  v_verdict text;
  v_juge text;
  v_heures integer;
begin
  select * into v_d from public.duels where id = p_duel for update;
  if v_d.id is null or v_d.statut <> 'ouvert' then return null; end if;

  select exists (select 1 from public.prises_publiques p
                  where p.duel_id = v_d.id and p.utilisateur_id = v_d.inviteur_id),
         exists (select 1 from public.prises_publiques p
                  where p.duel_id = v_d.id and p.utilisateur_id = v_d.invite_id)
    into v_a_parle_inviteur, v_a_parle_invite;

  if not v_a_parle_inviteur or not v_a_parle_invite then
    if v_d.echeance > now() then return null; end if;  -- still time to answer
    update public.duels set statut = 'expire', clos_le = now() where id = v_d.id;
    update public.prises_publiques set date_suppression = now()
     where duel_id = v_d.id and date_suppression is null;
    perform public.notifier_duel(v_d.id, 'expire');
    return 'expire';
  end if;

  select e.note_totale, e.note_modele into v_inviteur, v_inviteur_analyse
    from public.prises_publiques p
    join public.evaluations e on e.tentative_id = p.tentative_id
   where p.duel_id = v_d.id and p.utilisateur_id = v_d.inviteur_id;
  select e.note_totale, e.note_modele into v_invite, v_invite_analyse
    from public.prises_publiques p
    join public.evaluations e on e.tentative_id = p.tentative_id
   where p.duel_id = v_d.id and p.utilisateur_id = v_d.invite_id;

  -- Rebecca's grid first; the analysis' own scores when the grid cannot score both takes.
  if v_inviteur is not null and v_invite is not null then
    v_juge := 'grille';
  elsif v_inviteur_analyse is not null and v_invite_analyse is not null then
    v_juge := 'analyse';
    v_inviteur := v_inviteur_analyse;
    v_invite := v_invite_analyse;
  else
    v_juge := null;
  end if;

  v_verdict := case
    when v_juge is null then 'sans_verdict'
    when v_inviteur > v_invite then 'inviteur'
    when v_invite > v_inviteur then 'invite'
    else 'egalite' end;
  update public.duels set statut = 'clos', verdict = v_verdict, juge = v_juge, clos_le = now()
   where id = v_d.id;
  -- The two voices stay the length of a duel after the verdict, so each side can hear the
  -- other; then they go (chapter 2).
  select coalesce((valeur #>> '{}')::integer, 48) into v_heures
    from public.configuration where cle = 'duree_duel_heures';
  update public.prises_publiques
     set date_suppression = now() + make_interval(hours => coalesce(v_heures, 48))
   where duel_id = v_d.id and date_suppression is null;
  perform public.notifier_duel(v_d.id, 'verdict');
  return v_verdict;
end;
$$;
revoke execute on function public.cloturer_duel(uuid) from public, anon, authenticated;
grant execute on function public.cloturer_duel(uuid) to service_role;
