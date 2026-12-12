-- Minimal stand-in for the Supabase pieces the migrations rely on (test harness only).
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, phone text, raw_user_meta_data jsonb default '{}');
-- sign-in facts read by signin_status (migration 0044), as in Supabase Auth
alter table auth.users add column email_confirmed_at timestamptz, add column last_sign_in_at timestamptz, add column banned_until timestamptz;
create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, provider text not null);
-- the rest of Supabase Auth's login columns used by account merges (0095)
alter table auth.users add column phone_confirmed_at timestamptz, add column encrypted_password text, add column updated_at timestamptz;
alter table auth.identities add column provider_id text not null default gen_random_uuid()::text, add column identity_data jsonb not null default '{}',
  add column last_sign_in_at timestamptz, add column created_at timestamptz default now(), add column updated_at timestamptz default now(),
  add unique (provider_id, provider);
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''), (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'))::uuid $$;
grant usage on schema auth, public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
