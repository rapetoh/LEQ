-- LEQ, migration "comptes_pour_l_admin" (2026-11-14).
--
-- The admin space asks Rebecca to reach people, and could not show her how. Les échanges says
-- « Contacte la personne » while the app tells whoever spent their points « Rebecca te contacte
-- pour la suite, à l'adresse de ton compte », and the exchange row carried a first name (often
-- none) and an identifier. Les utilisateurs listed six « Sans prénom » told apart by their uuid.
-- The address lives with the sign-in, in auth.users, out of the profiles' reach.
--
-- `comptes_admin(ids)` answers, for an admin only, the address of each of these people and
-- whether the account is anonymous (an account without an address, made by the app before the
-- person signs up). The same reading as `gagnant_semaine_arene()`, which already gives Rebecca
-- the address of the person she hands a prize to.

create or replace function public.comptes_admin(p_ids uuid[])
returns table (id uuid, email text, anonyme boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select public.est_admin()) then raise exception 'admin only' using errcode = '42501'; end if;
  return query
    select u.id, u.email::text, coalesce(u.is_anonymous, false)
      from auth.users u
     where u.id = any (p_ids);
end;
$$;
revoke execute on function public.comptes_admin(uuid[]) from public, anon;
grant execute on function public.comptes_admin(uuid[]) to authenticated;
