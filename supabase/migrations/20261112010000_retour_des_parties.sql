-- The written retour of a play of La Ville, kept on its row (docs/VILLE.md, docs/DATA-MODEL.md).
--
-- A play is written by the phone the moment the scene ends, so the points and the streak never
-- wait for a model. Its written retour arrives a few seconds later from /ville/retour, and is
-- added to the same row here. A person may never update `parties` (there is no update policy:
-- the ledger is replayed, ADR-009), so this function is the one door: the owner, signed in and
-- not suspended, sets `resultat -> 'retour'` once, on their own row, and nothing else of it.
--
-- The rest of what the result showed (its lines, the advice, the character's decision, the
-- model's reason, the phrases said per step as text with their times) is written by the phone
-- in `resultat` with the row itself; no column changes.

create or replace function public.completer_partie(p_partie uuid, p_retour jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_n integer;
begin
  if v_uid is null then
    raise exception 'completer_partie: not signed in' using errcode = '42501';
  end if;
  if public.est_suspendu() then
    raise exception 'completer_partie: suspended' using errcode = '42501';
  end if;
  if p_retour is null or jsonb_typeof(p_retour) <> 'object' or not (p_retour ? 'version') then
    raise exception 'completer_partie: retour must be an object with a version' using errcode = '22023';
  end if;
  -- A retour is a few sentences and four quotes; anything this large is not one.
  if pg_column_size(p_retour) > 20000 then
    raise exception 'completer_partie: retour too large' using errcode = '22023';
  end if;

  update public.parties
     set resultat = resultat || jsonb_build_object('retour', p_retour)
   where id = p_partie
     and utilisateur_id = v_uid
     and not (resultat ? 'retour');
  get diagnostics v_n = row_count;
  return v_n = 1;
end;
$$;
revoke execute on function public.completer_partie(uuid, jsonb) from public, anon;
grant execute on function public.completer_partie(uuid, jsonb) to authenticated;
