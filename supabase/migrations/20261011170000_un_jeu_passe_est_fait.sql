-- A game that lands behind someone is already done (Roch, 2026-10-11).
--
-- `completer_parcours` adds to a path the défis the bank gained since it was built. A défi whose
-- place is before the step the person has reached used to be pushed after that step, so a game
-- written for the start of act I would block someone in the middle of act II. Roch's rule for
-- games: what comes before the step the person is on joins the path as done, with no points and
-- no attempt, and stays playable from the map like any game already played. That holds in a
-- crossed act too, where the game takes its place among the steps done. A défi that is not a game
-- keeps the old rule: it is a take to record and analyse, so it never counts as done unplayed.

create or replace function public.completer_parcours(p_parcours uuid, p_reponses jsonb, p_mesures jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c record;
  v_acte record;
  v_naturel integer;
  v_atteint integer;
  v_pos integer;
  v_fait boolean;
  v_ajoutes integer := 0;
begin
  for v_c in
    select c.ordre_acte, c.defi_id, d.ordre as ordre_banque, d.seuil_reussite, d.format
      from public.composer_parcours(p_reponses, p_mesures) c
      join public.defis d on d.id = c.defi_id
     where not exists (
       select 1 from public.etapes e where e.parcours_id = p_parcours and e.defi_id = c.defi_id)
     order by c.ordre_acte, c.rang
  loop
    select * into v_acte from public.actes where parcours_id = p_parcours and ordre = v_c.ordre_acte;
    if v_acte.id is null then
      continue;
    end if;
    -- Its place in the bank's order, and the last step the person has reached in this act.
    select coalesce(max(e.ordre) filter (where d.ordre < v_c.ordre_banque), 0),
           coalesce(max(e.ordre) filter (where e.statut <> 'verrouillee'), 0)
      into v_naturel, v_atteint
      from public.etapes e
      join public.defis d on d.id = e.defi_id
     where e.acte_id = v_acte.id;

    v_fait := v_c.format = 'jeu'
              and (v_acte.statut = 'traverse' or v_naturel + 1 <= v_atteint);
    if v_fait then
      v_pos := v_naturel;
    elsif v_acte.statut = 'traverse' then
      continue;
    else
      v_pos := greatest(v_naturel, v_atteint);
    end if;

    -- Make room in the act, then insert; the global order is rebuilt below.
    update public.etapes set ordre = ordre + 100000 where acte_id = v_acte.id and ordre > v_pos;
    update public.etapes set ordre = ordre - 100000 + 1 where acte_id = v_acte.id and ordre > 100000;
    insert into public.etapes (parcours_id, acte_id, ordre_global, ordre, defi_id, seuil_reussite,
                               statut, validee_le)
    values (p_parcours, v_acte.id,
            100000 + v_pos + 1 + (select coalesce(max(ordre_global), 0) from public.etapes where parcours_id = p_parcours),
            v_pos + 1, v_c.defi_id, v_c.seuil_reussite,
            case when v_fait then 'validee' else 'verrouillee' end,
            case when v_fait then now() end);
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
