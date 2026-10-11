-- Rebecca can delete an act of the bank once no défi is left in it (Roch, 2026-10-11).
--
-- Nothing is renumbered. `modeles_actes.ordre` is the act's identity: each person's path keeps a
-- copy of every act under the same number, and `completer_parcours` and the act goals match
-- the bank to those copies by that number. Shifting the acts after the deleted one would send a
-- défi added later into the wrong act of every path built before. The gap is never shown: the
-- admin and the app number acts by their place, not by `ordre`.
--
-- In the paths already built, a copy of the act with no step in it goes with the act. A copy
-- that still holds steps (a défi moved out of the act after the path was built) stays: those
-- steps are the person's, and a path in progress is never emptied behind them.

create or replace function public.supprimer_modele_acte(p_ordre integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.est_admin() then
    raise exception 'réservé à l''administration' using errcode = '42501';
  end if;
  if not exists (select 1 from public.modeles_actes where ordre = p_ordre) then
    raise exception 'acte introuvable' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.defis where ordre_acte = p_ordre) then
    raise exception 'acte_non_vide' using errcode = '23503';
  end if;

  delete from public.actes a
   where a.ordre = p_ordre
     and not exists (select 1 from public.etapes e where e.acte_id = a.id);
  delete from public.modeles_actes where ordre = p_ordre;
end;
$$;

revoke execute on function public.supprimer_modele_acte(integer) from public, anon;
grant execute on function public.supprimer_modele_acte(integer) to authenticated;
