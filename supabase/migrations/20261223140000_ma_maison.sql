-- What keeps the caller's own house out of the neighbourhood (« Le quartier », 2026-11-27).
--
-- `defier_joueur()` refuses `hors_du_quartier` when the challenger has no house the other
-- person could walk to. The phone learned it only after the subject was written and « Créer le
-- duel » tapped: a person who had just made their character was offered « Défier » on every
-- house and refused at the last screen. The sheet now reads this first and says what is missing
-- under the button, which stays off until the house stands.

/**
 * Null when the caller's house stands in the neighbourhood, else the first thing missing, in the
 * order `voisins_de()` checks it: 'personnage' (no character, so no address yet), 'cachee'
 * (« Apparaître dans la ville » is off), 'partie' (no scene finished yet, every play left
 * `interrompue`). A suspended caller sees no house at all, so the sheet that asks never opens.
 */
create or replace function public.ma_maison()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_profil public.profils;
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into v_profil from public.profils where id = v_uid;
  if v_profil.id is null or v_profil.personnage is null or v_profil.adresse is null then
    return 'personnage';
  end if;
  if not v_profil.visible_en_ville then return 'cachee'; end if;
  if not exists (select 1 from public.parties pa
                  where pa.utilisateur_id = v_uid and pa.issue <> 'interrompue') then
    return 'partie';
  end if;
  return null;
end;
$$;
revoke execute on function public.ma_maison() from public, anon;
grant execute on function public.ma_maison() to authenticated;
