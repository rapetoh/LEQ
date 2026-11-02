// Replays every migration on an in-memory Postgres (PGlite), with stand-ins for what Supabase
// provides (auth, storage, cron, realtime, roles, the default grants), then runs a SQL file of
// checks if given and prints what its selects answer. No Docker, no credentials, no network:
// the way to see a migration run before it is pushed.
//   node supabase/tests/rejouer-pglite.mjs [supabase/tests/ville-pglite.sql]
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
const fichiers = fs.readdirSync(dossier).filter((f) => f.endsWith('.sql')).sort()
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
    if (actes.rows[0].la) await db.exec("insert into public.modeles_actes (ordre, titre) values (1, 'Acte I'), (2, 'Acte II'), (3, 'Acte III') on conflict do nothing")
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
const verifs = process.argv[2]
if (verifs) {
  const r = await db.exec(fs.readFileSync(verifs, 'utf8'))
  for (const res of r) if (res.rows?.length) console.log(JSON.stringify(res.rows))
}
