// Replays every migration on an in-memory Postgres (PGlite), with stand-ins for what Supabase
// provides (auth, storage, cron, realtime, roles, the default grants), then runs a SQL file of
// checks if given and prints what its selects answer. No Docker, no credentials, no network:
// the way to see a migration run before it is pushed. A pgTAP suite (one that calls `no_plan()`)
// runs on stand-ins for the pgTAP functions it uses and fails on the first assertion that does.
//   node supabase/tests/rejouer-pglite.mjs [supabase/tests/ville-pglite.sql]
//   node supabase/tests/rejouer-pglite.mjs supabase/tests/quartier.sql
import fs from 'node:fs'
import path from 'node:path'
import { PGlite } from '@electric-sql/pglite'

const dossier = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../migrations')
const db = new PGlite()

const socleSupabase = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create role supabase_auth_admin nologin; create role authenticator nologin;
create schema auth; create schema storage; create schema extensions; create schema cron;
create table auth.users (id uuid primary key, email text, phone text, is_anonymous boolean default false,
  raw_app_meta_data jsonb default '{}', raw_user_meta_data jsonb default '{}', created_at timestamptz default now(),
  last_sign_in_at timestamptz, deleted_at timestamptz, banned_until timestamptz);
create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid, provider text, identity_data jsonb);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select coalesce(auth.jwt() ->> 'role', 'anon') $$;
create function auth.email() returns text language sql stable as $$ select auth.jwt() ->> 'email' $$;
create table storage.buckets (id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid, created_at timestamptz default now(), metadata jsonb);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name, '/') $$;
create function storage.filename(name text) returns text language sql immutable as $$ select (string_to_array(name, '/'))[array_length(string_to_array(name, '/'), 1)] $$;
create function storage.extension(name text) returns text language sql immutable as $$ select split_part(name, '.', 2) $$;
create table cron.job (jobid bigserial primary key, jobname text unique, schedule text, command text);
create function cron.schedule(p_nom text, p_horaire text, p_commande text) returns bigint language plpgsql as $$
declare v bigint; begin insert into cron.job (jobname, schedule, command) values (p_nom, p_horaire, p_commande)
  on conflict (jobname) do update set schedule = excluded.schedule, command = excluded.command returning jobid into v; return v; end $$;
create function cron.unschedule(p_nom text) returns boolean language plpgsql as $$ begin delete from cron.job where jobname = p_nom; return true; end $$;
create publication supabase_realtime;
grant usage on schema public, auth, storage, extensions to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
grant select on all tables in schema auth to authenticated;
grant execute on all functions in schema auth to anon, authenticated, service_role;
create function extensions.gen_random_bytes(n integer) returns bytea language sql volatile as $$
  select substring(decode(md5(random()::text) || md5(random()::text) || md5(random()::text) || md5(random()::text), 'hex') from 1 for n) $$;
create function extensions.digest(d text, a text) returns bytea language sql immutable as $$ select decode(md5(d), 'hex') $$;
`

await db.exec(socleSupabase)
const fichiers = fs
  .readdirSync(dossier)
  .filter((f) => f.endsWith('.sql'))
  .sort()
let ok = 0
for (const f of fichiers) {
  let sql = fs.readFileSync(path.join(dossier, f), 'utf8')
  // Extensions PGlite does not carry: their statements are skipped, nothing else.
  sql = sql.replace(/create extension[^;]*;/gi, '-- extension skipped')
  try {
    await db.exec(sql)
    ok++
    // The acts are seeded on the hosted project before the games migration: same here.
    const actes = await db.query("select to_regclass('public.modeles_actes') is not null as la")
    if (actes.rows[0].la)
      await db.exec(
        "insert into public.modeles_actes (ordre, titre) values (1, 'Acte I'), (2, 'Acte II'), (3, 'Acte III') on conflict do nothing",
      )
  } catch (e) {
    console.error(`ECHEC ${f}: ${e.message}`)
    if (e.position) {
      const p = Number(e.position)
      console.error('...' + sql.slice(Math.max(0, p - 300), p + 100) + '...')
    }
    process.exit(1)
  }
}
console.log(`${ok} migrations rejouées`)

// A pgTAP suite (`select * from no_plan();`) runs on the functions it uses, written here: PGlite
// carries no pgTAP. Each result lands in `tap.resultats`, read before the suite's own rollback.
const pgtap = `
create schema tap; grant usage on schema tap to public;
create table tap.resultats (n serial primary key, ok boolean not null, description text, diag text);
grant all on tap.resultats to public; grant all on sequence tap.resultats_n_seq to public;
create function extensions.tap_noter(p_ok boolean, p_description text, p_diag text default null)
returns text language plpgsql as $f$
declare v_n integer;
begin
  insert into tap.resultats (ok, description, diag) values (coalesce(p_ok, false), p_description, p_diag)
  returning n into v_n;
  return case when coalesce(p_ok, false) then 'ok ' else 'not ok ' end || v_n || ' - ' || coalesce(p_description, '');
end $f$;
create function extensions.no_plan() returns setof boolean language sql as $f$ select true where false $f$;
create function extensions.plan(integer) returns text language sql as $f$ select '1..' || $1 $f$;
create function extensions.ok(boolean, text default null) returns text language sql as $f$ select extensions.tap_noter($1, $2) $f$;
create function extensions.is(anyelement, anyelement, text default null) returns text language sql as $f$
  select extensions.tap_noter($1 is not distinct from $2, $3,
    case when $1 is distinct from $2 then 'obtenu ' || coalesce($1::text, 'NULL') || ', attendu ' || coalesce($2::text, 'NULL') end) $f$;
create function extensions.isnt(anyelement, anyelement, text default null) returns text language sql as $f$
  select extensions.tap_noter($1 is distinct from $2, $3,
    case when $1 is not distinct from $2 then 'les deux valent ' || coalesce($1::text, 'NULL') end) $f$;
create function extensions.throws_ok(p_sql text, p_code text, p_message text default null, p_description text default null)
returns text language plpgsql as $f$
begin
  execute p_sql;
  return extensions.tap_noter(false, p_description, 'aucune erreur levée');
exception when others then
  return extensions.tap_noter(sqlstate = p_code and (p_message is null or sqlerrm = p_message), p_description,
    case when not (sqlstate = p_code and (p_message is null or sqlerrm = p_message))
         then 'obtenu ' || sqlstate || ' « ' || sqlerrm || ' », attendu ' || p_code || coalesce(' « ' || p_message || ' »', '') end);
end $f$;
create function extensions.lives_ok(p_sql text, p_description text default null) returns text language plpgsql as $f$
begin
  execute p_sql;
  return extensions.tap_noter(true, p_description);
exception when others then
  return extensions.tap_noter(false, p_description, sqlstate || ' « ' || sqlerrm || ' »');
end $f$;
create function extensions.finish() returns setof text language sql as $f$
  select count(*) filter (where ok) || ' sur ' || count(*) from tap.resultats $f$;
grant execute on all functions in schema extensions to public;
set search_path = "$user", public, extensions;
`

const verifs = process.argv[2]
if (verifs) {
  let sql = fs.readFileSync(verifs, 'utf8')
  if (!/\bno_plan\(\)|\bplan\(\d+\)/.test(sql)) {
    const r = await db.exec(sql)
    for (const res of r) if (res.rows?.length) console.log(JSON.stringify(res.rows))
  } else {
    await db.exec(pgtap)
    // The suite rolls itself back; its results are read first, then the rollback is ours.
    sql = sql
      .replace(/create extension[^;]*;/gi, '-- extension skipped')
      .replace(/rollback;\s*$/i, '')
    try {
      await db.exec(sql)
    } catch (e) {
      console.error(`ECHEC hors assertion : ${e.message}`)
      if (e.position) {
        const p = Number(e.position)
        console.error('...' + sql.slice(Math.max(0, p - 300), p + 100) + '...')
      }
      process.exit(1)
    }
    const { rows } = await db.query('select n, ok, description, diag from tap.resultats order by n')
    await db.exec('rollback')
    const echecs = rows.filter((r) => !r.ok)
    for (const r of echecs)
      console.log(`not ok ${r.n} - ${r.description ?? ''}${r.diag ? `\n#   ${r.diag}` : ''}`)
    console.log(`${rows.length - echecs.length} sur ${rows.length} assertions passent`)
    if (echecs.length > 0 || rows.length === 0) process.exit(1)
  }
}
