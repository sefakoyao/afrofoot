-- 0114 Pitch watch: the automatic checks are started by the database (release 0.141.0).
-- Until now a GitHub workflow had to start them. It never did: its secret was missing, and GitHub ran it only a few times
-- a day. Now pg_cron asks the app every 30 minutes (pg_net), like the social media job (0071), with the Vault secret
-- "cron_secret" (the same value as CRON_SECRET in Vercel).
--  * app.ping_pitch_watch: one call to /api/pitches/scan, 06:00–23:00 Helsinki time, only while the watch is on.
--  * pitch_watch_job: when the app was last asked (one row, read only through pitch_job_problem).
--  * public.pitch_job_problem: for admins, why the automatic checks are not working, or null.
-- Safe to run more than once.
create table if not exists pitch_watch_job (
  singleton boolean primary key default true check (singleton),
  request_id bigint,
  requested_at timestamptz
);
alter table pitch_watch_job enable row level security;
revoke all on pitch_watch_job from anon, authenticated;
insert into pitch_watch_job (singleton) values (true) on conflict do nothing;

create or replace function app.ping_pitch_watch(p_now timestamptz default now()) returns bigint language plpgsql security definer set search_path = public as $$
declare k text := app.vault_secret('cron_secret'); rid bigint;
begin
  if k is null or to_regprocedure('net.http_get(text,jsonb,jsonb,integer)') is null then return null; end if;
  if extract(hour from p_now at time zone 'Europe/Helsinki') not between 6 and 22 then return null; end if;
  if not exists (select 1 from pitch_watch_settings where enabled) then return null; end if;
  execute 'select net.http_get(url := $1, params := $2, headers := $3, timeout_milliseconds := 60000)' into rid
    using rtrim(coalesce(app.vault_secret('app_url'), 'https://app.afrofoot.club'), '/') || '/api/pitches/scan', '{}'::jsonb,
          jsonb_build_object('Authorization', 'Bearer ' || k);
  update pitch_watch_job set request_id = rid, requested_at = p_now where singleton;
  return rid;
end $$;
revoke all on function app.ping_pitch_watch(timestamptz) from public, anon, authenticated;

-- 'no_key': no cron_secret in the Vault; 'no_job': pg_cron or pg_net missing; 'bad_key': the app refused the secret;
-- 'not_ready': the app has no database key; 'stale': no check for 2 hours in the daytime; null: fine, off or period over.
create or replace function public.pitch_job_problem(p_now timestamptz default now()) returns text language plpgsql stable security definer set search_path = public as $$
declare s pitch_watch_settings; j pitch_watch_job; v_job boolean := false; v_code int; v_local timestamp := p_now at time zone 'Europe/Helsinki';
begin
  if not app.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  select * into s from pitch_watch_settings where singleton;
  if s.id is null or not s.enabled or s.search_to < v_local::date then return null; end if;
  if app.vault_secret('cron_secret') is null then return 'no_key'; end if;
  if to_regclass('cron.job') is not null then execute 'select exists (select 1 from cron.job where jobname = $1)' into v_job using 'afrofoot-pitch-watch'; end if;
  if not v_job or to_regprocedure('net.http_get(text,jsonb,jsonb,integer)') is null then return 'no_job'; end if;
  select * into j from pitch_watch_job where singleton;
  if j.request_id is not null and to_regclass('net._http_response') is not null then
    execute 'select status_code from net._http_response where id = $1' into v_code using j.request_id;
    if v_code in (401, 403) then return 'bad_key'; elsif v_code = 503 then return 'not_ready'; end if;
  end if;
  -- the first check of the day is just after 06:00; a changed setting gets two hours too
  if v_local::time between '08:30' and '23:00' and greatest(s.last_run_at, s.updated_at) < p_now - interval '2 hours' then return 'stale'; end if;
  return null;
end $$;
revoke all on function public.pitch_job_problem(timestamptz) from public, anon;
grant execute on function public.pitch_job_problem(timestamptz) to authenticated;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    if exists (select 1 from pg_available_extensions where name = 'pg_net') then create extension if not exists pg_net; end if;
    perform cron.schedule('afrofoot-pitch-watch', '7,37 * * * *', 'select app.ping_pitch_watch();');
  end if;
exception when others then raise notice 'Could not schedule the pitch watch (%). Enable pg_cron and pg_net under Database > Extensions and run this file again.', sqlerrm;
end $$;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.141.0','fix','Pitch watch checks run by themselves',
  'The automatic pitch checks had not been running. The database now starts them every 30 minutes between 06:00 and 23:00, and the Pitch watch page and the Admin home page say what is wrong if they stop.','2026-12-24')
on conflict (version) do nothing;
