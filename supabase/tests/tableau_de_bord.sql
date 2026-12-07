-- pgTAP tests for tableau_de_bord(): the eight weeks of the home and the scenes to review.
-- One rolled-back transaction.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

create schema tests_leq;
create function tests_leq.creer_utilisateur(p_id uuid, p_email text)
returns void language plpgsql as $$
begin
  insert into auth.users (id, email, is_anonymous, raw_app_meta_data, raw_user_meta_data)
  values (p_id, p_email, false, '{}'::jsonb, '{}'::jsonb);
end; $$;
create function tests_leq.connecter(p_id uuid, p_role_app text)
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', p_id, 'role', 'authenticated', 'aud', 'authenticated', 'email', '',
    'is_anonymous', false, 'app_metadata', jsonb_build_object('role', p_role_app))::text, true);
  perform set_config('role', 'authenticated', true);
end; $$;
grant usage on schema tests_leq to authenticated;

select tests_leq.creer_utilisateur('44444444-4444-4444-8444-444444444444', 'admin@test.leq');
update public.profils set role = 'admin' where id = '44444444-4444-4444-8444-444444444444';
select tests_leq.creer_utilisateur('11111111-1111-4111-8111-111111111111', 'a@test.leq');
select tests_leq.creer_utilisateur('22222222-2222-4222-8222-222222222222', 'b@test.leq');
-- One account from last week, one from three weeks ago, the admin's from this week.
update public.profils set cree_le = date_trunc('week', now()) - interval '2 days'
 where id = '11111111-1111-4111-8111-111111111111';
update public.profils set cree_le = date_trunc('week', now()) - interval '20 days'
 where id = '22222222-2222-4222-8222-222222222222';

select tests_leq.connecter('11111111-1111-4111-8111-111111111111', '');
select throws_ok($$ select public.tableau_de_bord() $$, '42501', 'admin only', 'a person cannot read the home');

select tests_leq.connecter('44444444-4444-4444-8444-444444444444', 'admin');
create temp table t as select public.tableau_de_bord() as j;
select is(jsonb_array_length((select j -> 'semaines' from t)), 8, 'eight weeks');
select is(((select j -> 'semaines' -> 7 ->> 'debut' from t))::timestamptz, date_trunc('week', now()),
  'the last week is the current one');
select is(((select j -> 'semaines' -> 0 ->> 'debut' from t))::timestamptz,
  date_trunc('week', now()) - interval '7 weeks', 'the first is seven weeks before');
select is((select (j -> 'semaines' -> 7 ->> 'comptes')::int from t), 1, 'this week: the admin''s account');
select is((select (j -> 'semaines' -> 6 ->> 'comptes')::int from t), 1, 'last week: one account');
select is((select (j -> 'semaines' -> 4 ->> 'comptes')::int from t), 1, 'three weeks ago: one account');
select is((select (j -> 'semaines' -> 5 ->> 'comptes')::int from t), 0, 'two weeks ago: none');
select is((select (j -> 'semaine' ->> 'comptes')::int from t), 1, 'semaine still says this week');
select ok((select j -> 'semaines' -> 7 ? 'parties' and j -> 'semaines' -> 7 ? 'personnes'
            and j -> 'semaines' -> 7 ? 'prises' from t), 'each week carries the counts of the home');
select ok((select (j -> 'a_ecrire' ->> 'scenes') is not null from t), 'the scenes to review are counted');

select * from finish();
rollback;
