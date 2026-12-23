-- 0114 The pitch watch's own schedule. Vault, pg_net and pg_cron are stood in for here. Uses the t.* helpers of 10_rls.sql.
begin;
create or replace function t.service() returns void language plpgsql as $$ begin execute 'reset role'; perform set_config('request.jwt.claim.sub', '', true); end $$;
insert into auth.users (id, email, raw_user_meta_data) values
 ('30100000-0000-0000-0000-000000000001', 'pj-admin@example.test', '{"first_name":"Pj","last_name":"Admin"}'),
 ('30100000-0000-0000-0000-000000000002', 'pj-player@example.test', '{"first_name":"Pj","last_name":"Player"}');
update profiles set role = 'club_admin', status = 'active' where id = '30100000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id = '30100000-0000-0000-0000-000000000002';
create or replace function t.problem(at timestamptz) returns text language plpgsql as $$ declare r text; begin
  perform t.login('30100000-0000-0000-0000-000000000001'); r := coalesce(public.pitch_job_problem(at), 'fine'); perform t.service(); return r; end $$;
create or replace function t.noon() returns timestamptz language sql as $$ select '2027-01-11 12:07+02'::timestamptz $$;
update pitch_watch_settings set enabled = true, search_from = null, search_to = null, last_run_at = t.noon() - interval '10 minutes';
alter table pitch_watch_settings disable trigger touch_updated_at;
update pitch_watch_settings set updated_at = t.noon() - interval '10 minutes';

select t.check('without the secret nothing is asked', app.ping_pitch_watch(t.noon()) is null);
select t.check('… and the admin is told', t.problem(t.noon()) = 'no_key');
create schema if not exists vault; create table if not exists vault.decrypted_secrets (name text, decrypted_secret text);
insert into vault.decrypted_secrets (name, decrypted_secret) values ('cron_secret', 'test-only');
select t.check('without the scheduler the admin is told', t.problem(t.noon()) = 'no_job');
create schema if not exists cron; create table if not exists cron.job (jobname text); insert into cron.job (jobname) values ('afrofoot-pitch-watch');
create schema if not exists net; create table t.calls (id bigserial, url text, headers jsonb); create table if not exists net._http_response (id bigint, status_code int);
create function net.http_get(url text, params jsonb, headers jsonb, timeout_milliseconds int) returns bigint language sql as $$ insert into t.calls (url, headers) values (url, headers) returning id $$;
select t.check('the app is asked', app.ping_pitch_watch(t.noon()) = 1);
select t.check('… at the right address, with the secret', exists (select 1 from t.calls where url = 'https://app.afrofoot.club/api/pitches/scan' and headers ->> 'Authorization' = 'Bearer test-only'));
select t.check('all is fine', t.problem(t.noon()) = 'fine');
select t.check('not at night', app.ping_pitch_watch('2027-01-11 23:07+02') is null and app.ping_pitch_watch('2027-01-11 05:37+02') is null);
select t.check('from 06:07, also in summer time', app.ping_pitch_watch('2027-01-11 06:07+02') = 2 and app.ping_pitch_watch('2027-07-12 06:07+03') = 3);
insert into net._http_response values (3, 401);
select t.check('a refused secret is reported', t.problem(t.noon()) = 'bad_key');
update net._http_response set status_code = 503;
select t.check('an app without its database key is reported', t.problem(t.noon()) = 'not_ready');
update net._http_response set status_code = 200;
select t.check('no check for over two hours is reported', t.problem(t.noon() + interval '3 hours') = 'stale');
select t.check('… but not in the night or early morning', t.problem('2027-01-12 03:00+02') = 'fine' and t.problem('2027-01-12 08:00+02') = 'fine');
update pitch_watch_settings set search_from = '2027-01-01', search_to = '2027-01-11';
select t.check('a period that is over is no problem', t.problem('2027-01-12 12:00+02') = 'fine');
update pitch_watch_settings set search_from = null, search_to = null, enabled = false;
select t.check('switched off: nothing is asked, no problem', app.ping_pitch_watch(t.noon()) is null and t.problem(t.noon() + interval '3 hours') = 'fine');
select t.login('30100000-0000-0000-0000-000000000002');
select t.check('a player cannot ask for the state', t.raises($$select public.pitch_job_problem()$$));
select t.check('… or start a check', t.raises($$select app.ping_pitch_watch()$$));
select t.check('… or read the job', t.raises($$select * from pitch_watch_job$$));
rollback;
