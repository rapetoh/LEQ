-- A published grid no longer changes (docs/DATA-MODEL.md, grilles).
--
-- The admin said « Elle ne pourra plus être modifiée ni retirée » when publishing, and only the
-- screen kept that promise: the policies let an admin rewrite, delete or unpublish a published
-- version through the API. Every note records the version it was scored with, so a version that
-- moves afterwards leaves notes nobody can explain. The guard covers the signed-in path the admin
-- uses; maintenance as the owner (tests, a restore) is left alone.
create or replace function public.grille_publiee_figee()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user <> 'authenticated' then
    return coalesce(new, old);
  end if;
  if tg_table_name = 'grilles' then
    if old.publiee_le is not null
       and (tg_op = 'DELETE'
            or new.publiee_le is distinct from old.publiee_le
            or new.version <> old.version) then
      raise exception 'grille_publiee' using errcode = 'P0001';
    end if;
    return coalesce(new, old);
  end if;
  if exists (
    select 1 from public.grilles g
     where g.publiee_le is not null
       and g.id in (case when tg_op = 'DELETE' then null else new.grille_id end,
                    case when tg_op = 'INSERT' then null else old.grille_id end)
  ) then
    raise exception 'grille_publiee' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists grilles_publiee_figee on public.grilles;
create trigger grilles_publiee_figee
  before update or delete on public.grilles
  for each row execute function public.grille_publiee_figee();

drop trigger if exists criteres_grille_publiee_figee on public.criteres_grille;
create trigger criteres_grille_publiee_figee
  before insert or update or delete on public.criteres_grille
  for each row execute function public.grille_publiee_figee();
