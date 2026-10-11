-- LEQ, migration "l_arene_ne_s_eteint_plus" (2026-10-11).
--
-- The four provisional subjects ran out on 2026-10-10 at 03:05 and the Arena went dark: when the
-- bank had nothing new, the rotation activated nothing, and the tab opened on an empty room for
-- everyone. Rebecca asked whether she would have to write a subject by hand every week to keep
-- it alive. She does not: when nothing new is waiting, the week reopens the subject whose last
-- week is the oldest, as a week of its own with its own ranking, and her space says how many
-- weeks are left before that happens. Chapter 11 asks for a bank, not a weekly publication; a
-- bank that runs dry is a state the rotation has to handle, not a hole in the product.

alter table public.sujets_arene
  add column if not exists reprise_de uuid references public.sujets_arene (id) on delete set null;
comment on column public.sujets_arene.reprise_de is
  'Le sujet dont cette semaine est la reprise, quand la banque n''avait plus de sujet neuf. Null pour un sujet écrit pour lui-même.';

create or replace function public.roter_sujet_arene()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_jours integer;
  v_courant public.sujets_arene;
  v_suivant public.sujets_arene;
  v_source public.sujets_arene;
  v_ferme uuid;
begin
  select coalesce((valeur #>> '{}')::integer, 7) into v_jours
    from public.configuration where cle = 'duree_sujet_arene_jours';
  v_jours := coalesce(v_jours, 7);

  select * into v_courant from public.sujet_arene_actif();
  if v_courant.id is not null then
    if v_courant.actif_le + make_interval(days => v_jours) > now() then
      -- The week is not over: nothing closed, the same subject stays active.
      return jsonb_build_object('ferme', null, 'actif', v_courant.id);
    end if;
    update public.sujets_arene set ferme_le = now() where id = v_courant.id;
    v_ferme := v_courant.id;
    -- The audio of the closed week goes; the ranking stays (chapter 2).
    update public.prises_publiques
       set date_suppression = now()
     where sujet_id = v_courant.id and date_suppression is null;
    -- The three places of that week are paid, once (2026-09-19).
    perform public.recompenser_podium_arene(v_courant.id);
  end if;

  select * into v_suivant from public.sujets_arene
   where actif and actif_le is null
   order by (prevu_le is not null and prevu_le <= current_date) desc,
            case when prevu_le is not null and prevu_le <= current_date then prevu_le end,
            ordre
   limit 1;
  if v_suivant.id is not null then
    update public.sujets_arene set actif_le = now() where id = v_suivant.id;
    return jsonb_build_object('ferme', v_ferme, 'actif', v_suivant.id);
  end if;

  -- Nothing new: the subject whose last week is the oldest comes back. One row per text is
  -- considered, its latest week, so the bank cycles in the order it was first used and a subject
  -- never comes back twice before the others. A subject Rebecca switched off never comes back.
  select s.* into v_source from public.sujets_arene s
   where s.actif and s.ferme_le is not null
     and (s.reprise_de is null
          or exists (select 1 from public.sujets_arene o where o.id = s.reprise_de and o.actif))
     and not exists (
       select 1 from public.sujets_arene r
        where r.texte = s.texte and r.id <> s.id
          and (r.ferme_le > s.ferme_le or (r.actif_le is not null and r.ferme_le is null)))
   order by s.ferme_le, s.ordre
   limit 1;
  if v_source.id is null then
    -- A bank that never held a subject: there is nothing to reopen.
    return jsonb_build_object('ferme', v_ferme, 'actif', null);
  end if;
  insert into public.sujets_arene
    (cle, texte, consigne, ordre, duree_max_s, provisoire, actif, actif_le, reprise_de)
  values (
    -- Numbered per subject: the key stays readable in her list, and two rotations in one
    -- transaction cannot collide on a timestamp.
    left(coalesce((select o.cle from public.sujets_arene o where o.id = v_source.reprise_de),
                  v_source.cle), 40)
      || '_reprise_'
      || (select count(*) + 1 from public.sujets_arene
           where reprise_de = coalesce(v_source.reprise_de, v_source.id)),
    v_source.texte,
    v_source.consigne,
    (select coalesce(max(ordre), 0) + 1 from public.sujets_arene),
    v_source.duree_max_s,
    v_source.provisoire,
    true,
    now(),
    coalesce(v_source.reprise_de, v_source.id))
  returning * into v_suivant;
  return jsonb_build_object('ferme', v_ferme, 'actif', v_suivant.id, 'reprise', true);
end;
$$;

revoke execute on function public.roter_sujet_arene() from public;
revoke execute on function public.roter_sujet_arene() from anon, authenticated;
grant execute on function public.roter_sujet_arene() to service_role;

-- What Rebecca needs to know about her bank: how many new subjects are waiting, when the week
-- running now ends, and from when the Arena will start reopening old subjects if she adds none.
create or replace function public.etat_banque_arene()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_jours integer;
  v_courant public.sujets_arene;
  v_a_venir integer;
  v_fin timestamptz;
begin
  if not (select public.est_admin()) then raise exception 'admin only' using errcode = '42501'; end if;
  select coalesce((valeur #>> '{}')::integer, 7) into v_jours
    from public.configuration where cle = 'duree_sujet_arene_jours';
  v_jours := coalesce(v_jours, 7);
  select * into v_courant from public.sujet_arene_actif();
  select count(*)::integer into v_a_venir
    from public.sujets_arene where actif and actif_le is null;
  v_fin := case when v_courant.id is null then null
                else v_courant.actif_le + make_interval(days => v_jours) end;
  return jsonb_build_object(
    'a_venir', v_a_venir,
    'semaine_en_cours', v_courant.id,
    'semaine_en_cours_reprise', v_courant.reprise_de is not null,
    'fin_semaine_en_cours', v_fin,
    -- The first week that will reopen an old subject, if nothing is added before.
    'premiere_reprise_le',
      coalesce(v_fin, now()) + make_interval(days => v_jours * v_a_venir));
end;
$$;

revoke execute on function public.etat_banque_arene() from public;
revoke execute on function public.etat_banque_arene() from anon;
grant execute on function public.etat_banque_arene() to authenticated;
