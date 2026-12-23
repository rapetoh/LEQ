-- Rebecca can withdraw an announcement. The app lists the last twenty to everyone, so one sent by
-- mistake stayed on every phone for good, and the admin had no way to take it back.
--
-- The row stays, marked `retiree_le`: the monthly cap still counts it (withdrawing and sending
-- again must not lift the cap), and a withdrawal before the send job has run stops the push. Only
-- the admin still reads it, which also hides it from app builds that read the table directly.

alter table public.annonces add column if not exists retiree_le timestamptz;

drop policy if exists annonces_select on public.annonces;
create policy annonces_select on public.annonces for select to authenticated
  using (retiree_le is null or (select public.est_admin()));

create or replace function public.retirer_annonce(p_annonce uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.est_admin()) then raise exception 'admin only' using errcode = '42501'; end if;
  update public.annonces set retiree_le = now() where id = p_annonce and retiree_le is null;
  if not found and not exists (select 1 from public.annonces where id = p_annonce) then
    raise exception 'annonce_introuvable' using errcode = 'P0001';
  end if;
end;
$$;
revoke all on function public.retirer_annonce(uuid) from public, anon;
grant execute on function public.retirer_annonce(uuid) to authenticated;
