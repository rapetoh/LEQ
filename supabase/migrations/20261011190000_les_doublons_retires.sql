-- The steps written twice when the games went online are removed, and a second copy becomes
-- impossible (Roch, 2026-10-11).
--
-- Before the lock of 20261011180000, two calls at launch each added the games to the same path.
-- Measured before this ran: 6 extra steps, all in one anonymous test path, none played. Of each
-- pair the copy a take points at is kept, else the validated one, else the first; a copy a take
-- points at is never removed. The order inside each act and across each touched path is rebuilt
-- without gaps, then the unique index closes the door.

do $$
declare
  v_parcours uuid[];
begin
  with copies as (
    select e.id,
           exists (select 1 from public.tentatives t where t.etape_id = e.id) as jouee,
           row_number() over (
             partition by e.parcours_id, e.defi_id
             order by exists (select 1 from public.tentatives t where t.etape_id = e.id) desc,
                      (e.statut = 'validee') desc,
                      e.ordre_global
           ) as rang
      from public.etapes e
  ), retirees as (
    delete from public.etapes e
     using copies c
     where e.id = c.id and c.rang > 1 and not c.jouee
    returning e.parcours_id
  )
  select array_agg(distinct parcours_id) into v_parcours from retirees;

  if v_parcours is not null then
    update public.etapes
       set ordre = ordre + 100000, ordre_global = ordre_global + 1000000
     where parcours_id = any (v_parcours);
    update public.etapes e
       set ordre = n.rang_acte, ordre_global = n.rang_parcours
      from (select e2.id,
                   row_number() over (partition by e2.acte_id order by e2.ordre) as rang_acte,
                   row_number() over (partition by e2.parcours_id order by a.ordre, e2.ordre) as rang_parcours
              from public.etapes e2 join public.actes a on a.id = e2.acte_id
             where e2.parcours_id = any (v_parcours)) n
     where e.id = n.id;
  end if;
end;
$$;

create unique index if not exists etapes_un_defi_par_parcours on public.etapes (parcours_id, defi_id);
