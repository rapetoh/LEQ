-- ---------------------------------------------------------------------------------------------
-- Offering a plan from the admin (2026-11-24).
--
-- Rebecca sells an all-in-one pack: the students of her course get the app included, so she has
-- to give Complet to a person, for a time or for good. Nothing could: `abonnements` has
-- `source in ('manuel', 'revenuecat')` and an end date that `formule_de` honours, but only a
-- select policy and no function wrote it.
--
-- 1. A person may hold one row per source: an offer (`manuel`) and, later, a store subscription
--    (`revenuecat`) side by side. The key was the person alone, so one would have overwritten
--    the other: the webhook erasing an offer, or an offer removed taking a paid plan with it.
-- 2. `formule_de` picks the best plan in force among them: the highest active tier by `ordre`
--    whose end is null or ahead. It took any one row before, which was enough with one row.
-- 3. `offrir_formule(uid, formule, jusqu_a)` writes the person's offer (null: no end) and
--    `retirer_formule_offerte(uid)` removes it. Admin only; authenticated callers only.
-- 4. `resume_abonnements()` (Les abonnements) counts the store subscriptions only, each person
--    once: that page is about what is paid, and an offer brings no money. The offers show on
--    Les utilisateurs, which reads them under the existing select policy.
-- The phone reads a person's plan through `formule_de` (directly, or via `droits_formule`), so
-- it needs no change.
-- ---------------------------------------------------------------------------------------------

alter table public.abonnements drop constraint if exists abonnements_pkey;
alter table public.abonnements add constraint abonnements_pkey primary key (utilisateur_id, source);
comment on table public.abonnements is
  'Formule de la personne, une ligne par source : une offre de Rebecca (manuel), un abonnement des stores (revenuecat). Pas de ligne en cours = la première formule active, Gratuit.';

create or replace function public.formule_de(p_uid uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select a.formule
       from public.abonnements a
       join public.formules f on f.cle = a.formule and f.actif
      where a.utilisateur_id = p_uid
        and (a.actif_jusqu_a is null or a.actif_jusqu_a > now())
      order by f.ordre desc
      limit 1),
    (select cle from public.formules where actif order by ordre limit 1),
    'gratuit');
$$;
revoke execute on function public.formule_de(uuid) from public, anon;
grant execute on function public.formule_de(uuid) to authenticated, service_role;

create or replace function public.offrir_formule(p_utilisateur uuid, p_formule text, p_jusqu_a timestamptz)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not (select public.est_admin()) then raise exception 'admin only' using errcode = '42501'; end if;
  if not exists (select 1 from public.formules f where f.cle = p_formule and f.actif) then
    raise exception 'formule_inconnue' using errcode = '22023';
  end if;
  -- The first active tier is the one everybody has: offering it means nothing.
  if p_formule = (select cle from public.formules where actif order by ordre limit 1) then
    raise exception 'formule_gratuite' using errcode = '22023';
  end if;
  if p_jusqu_a is not null and p_jusqu_a <= now() then
    raise exception 'fin_passee' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profils p where p.id = p_utilisateur) then
    raise exception 'personne_inconnue' using errcode = '22023';
  end if;
  insert into public.abonnements (utilisateur_id, formule, source, actif_jusqu_a)
  values (p_utilisateur, p_formule, 'manuel', p_jusqu_a)
  on conflict (utilisateur_id, source) do update
    set formule = excluded.formule, actif_jusqu_a = excluded.actif_jusqu_a;
end;
$$;
revoke execute on function public.offrir_formule(uuid, text, timestamptz) from public, anon, service_role;
grant execute on function public.offrir_formule(uuid, text, timestamptz) to authenticated;

create or replace function public.retirer_formule_offerte(p_utilisateur uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not (select public.est_admin()) then raise exception 'admin only' using errcode = '42501'; end if;
  delete from public.abonnements where utilisateur_id = p_utilisateur and source = 'manuel';
end;
$$;
revoke execute on function public.retirer_formule_offerte(uuid) from public, anon, service_role;
grant execute on function public.retirer_formule_offerte(uuid) to authenticated;

-- Les abonnements: the store subscriptions, each person once. Unchanged otherwise.
create or replace function public.resume_abonnements()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_debut timestamptz := date_trunc('month', now()) - interval '11 months';
begin
  if not (select public.est_admin()) then raise exception 'admin only' using errcode = '42501'; end if;

  return jsonb_build_object(
    'actifs', jsonb_build_object(
      'total', (select count(distinct a.utilisateur_id) from public.abonnements a
                 where a.source = 'revenuecat' and a.formule <> 'gratuit'
                   and (a.actif_jusqu_a is null or a.actif_jusqu_a > now())),
      'par_formule', coalesce((
        select jsonb_agg(jsonb_build_object('cle', f.cle, 'nom', f.nom, 'actifs', coalesce(n.actifs, 0))
                         order by f.ordre)
          from public.formules f
          left join (
            select formule, count(distinct utilisateur_id) as actifs from public.abonnements
             where source = 'revenuecat' and (actif_jusqu_a is null or actif_jusqu_a > now())
             group by formule) n on n.formule = f.cle
         where f.cle <> 'gratuit'), '[]'::jsonb)),

    'mois', (
      select jsonb_agg(jsonb_build_object(
          'mois', to_char(m.mois, 'YYYY-MM'),
          'nouveaux', (select count(*) from public.abonnements a
                        where a.source = 'revenuecat' and a.formule <> 'gratuit'
                          and a.cree_le >= m.mois and a.cree_le < m.mois + interval '1 month'),
          'paiements', (select count(*) from public.paiements p
                         where p.type in ('achat', 'renouvellement')
                           and p.paye_le >= m.mois and p.paye_le < m.mois + interval '1 month'),
          'remboursements', (select count(*) from public.paiements p
                              where p.type = 'remboursement'
                                and p.paye_le >= m.mois and p.paye_le < m.mois + interval '1 month'),
          'montants', coalesce((select jsonb_object_agg(s.devise, s.total) from (
              select devise, sum(montant) as total from public.paiements p
               where p.paye_le >= m.mois and p.paye_le < m.mois + interval '1 month'
               group by devise) s), '{}'::jsonb),
          'net', coalesce((select jsonb_object_agg(s.devise, s.total) from (
              select devise, sum(montant_net) as total from public.paiements p
               where p.montant_net is not null
                 and p.paye_le >= m.mois and p.paye_le < m.mois + interval '1 month'
               group by devise) s), '{}'::jsonb))
        order by m.mois desc)
      from generate_series(v_debut, date_trunc('month', now()), interval '1 month') as m(mois)),

    'derniers', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', p.id, 'paye_le', p.paye_le, 'type', p.type, 'montant', p.montant,
          'devise', p.devise, 'formule', p.formule, 'magasin', p.magasin,
          'utilisateur_id', p.utilisateur_id, 'prenom', pr.prenom)
        order by p.paye_le desc)
      from (select * from public.paiements order by paye_le desc limit 50) p
      left join public.profils pr on pr.id = p.utilisateur_id), '[]'::jsonb));
end;
$$;
