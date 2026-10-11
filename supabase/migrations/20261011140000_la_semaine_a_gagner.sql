-- LEQ, migration "la_semaine_a_gagner" (2026-10-11).
--
-- Rebecca wants to launch the app with weeks of the Arena worth a real prize, as she does with
-- her contests on Discord. A week carries what its first place wins (`sujets_arene.prix`), and
-- the rules of the contest are hers, a setting she writes (`reglement_concours`). The app shows
-- the prize only when both are there: a contest without its rules is not one, and French law
-- wants the organiser named in them, which only she can do. Entry stays free: speaking on the
-- week needs an account and nothing else, and voting already needs to have spoken.

alter table public.sujets_arene add column if not exists prix text;
alter table public.sujets_arene drop constraint if exists sujets_arene_prix_check;
alter table public.sujets_arene
  add constraint sujets_arene_prix_check check (prix is null or length(trim(prix)) between 1 and 80);
comment on column public.sujets_arene.prix is
  'Ce que gagne la première place de cette semaine (« 100 € », « Une heure avec Rebecca »). Null pour une semaine sans prix.';

insert into public.configuration (cle, type, valeur, description) values
  ('reglement_concours', 'texte', '""'::jsonb,
   'Le règlement des semaines de l''Arène qui ont un prix : qui organise, qui peut participer, comment la gagnante ou le gagnant est désigné, comment le prix est remis. Vide, aucun prix n''est affiché dans l''application.')
on conflict (cle) do nothing;

-- Who won a week that had a prize, for Rebecca, who hands it over: the first place with at least
-- one vote, as for the podium points, and how to reach that person.
create or replace function public.gagnant_semaine_arene(p_sujet uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ligne record;
begin
  if not (select public.est_admin()) then raise exception 'admin only' using errcode = '42501'; end if;
  select p.utilisateur_id, p.votes_recus, pr.prenom, u.email
    into v_ligne
    from public.prises_publiques p
    join public.profils pr on pr.id = p.utilisateur_id
    join auth.users u on u.id = p.utilisateur_id
   where p.sujet_id = p_sujet and p.contexte = 'arene' and p.statut = 'publiee' and p.votes_recus > 0
   order by p.votes_recus desc, p.cree_le asc
   limit 1;
  if v_ligne.utilisateur_id is null then return null; end if;
  return jsonb_build_object(
    'utilisateur_id', v_ligne.utilisateur_id,
    'prenom', v_ligne.prenom,
    'email', v_ligne.email,
    'votes', v_ligne.votes_recus);
end;
$$;
revoke execute on function public.gagnant_semaine_arene(uuid) from public;
revoke execute on function public.gagnant_semaine_arene(uuid) from anon;
grant execute on function public.gagnant_semaine_arene(uuid) to authenticated;
