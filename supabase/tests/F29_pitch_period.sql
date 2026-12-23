-- 0113 Pitch watch period. Uses the t.* helpers of 10_rls.sql.
begin;
create or replace function t.service() returns void language plpgsql as $$ begin execute 'reset role'; perform set_config('request.jwt.claim.sub', '', true); end $$;
create or replace function t.scan(day int) returns int language sql as $$
  select (public.record_pitch_scan(jsonb_build_object('pitches', jsonb_build_array(jsonb_build_object('resource_id', 101, 'ok', true, 'slots', jsonb_build_array(
    jsonb_build_object('kind', 'free', 'starts_at', date_trunc('hour', now()) + make_interval(days => day), 'ends_at', date_trunc('hour', now()) + make_interval(days => day, hours => 2))))))) ->> 'new')::int $$;
insert into auth.users (id, email, raw_user_meta_data) values ('29100000-0000-0000-0000-000000000001', 'pp-admin@example.test', '{"first_name":"Pp","last_name":"Admin"}');
update profiles set role = 'club_admin', status = 'active' where id = '29100000-0000-0000-0000-000000000001';
insert into pitch_alert_recipients (profile_id) values ('29100000-0000-0000-0000-000000000001');
select t.login('29100000-0000-0000-0000-000000000001');
select t.check('26 weeks ahead is allowed', t.rows($$update pitch_watch_settings set weeks_ahead = 26$$) = 1);
select t.check('27 weeks is refused', t.raises($$update pitch_watch_settings set weeks_ahead = 27$$));
select t.check('a period is saved', t.rows($$update pitch_watch_settings set search_from = '2027-04-01', search_to = '2027-09-29'$$) = 1);
select t.check('a period over 26 weeks is refused', t.raises($$update pitch_watch_settings set search_to = '2027-09-30'$$));
select t.check('an end before the start is refused', t.raises($$update pitch_watch_settings set search_to = '2027-03-31'$$));
select t.check('one date alone is refused', t.raises($$update pitch_watch_settings set search_from = null$$));
select t.service();
select t.scan(100);
select t.check('a later check tells about a new time', t.scan(101) = 1);
select t.check('… by email', (select count(*) from email_outbox where kind = 'pitch_alert') = 1);
select t.login('29100000-0000-0000-0000-000000000001');
update pitch_watch_settings set search_from = '2027-05-01';
select t.service();
select t.check('after a new period the next check tells nobody', t.scan(130) = 0);
select t.check('… the time is listed, without an email', exists (select 1 from pitch_slots where resource_id = 101) and (select count(*) from email_outbox where kind = 'pitch_alert') = 1);
select t.check('… and the one after that tells again', t.scan(131) = 1);
update pitch_watch_settings set enabled = not enabled;
select t.check('switching off and on changes nothing for the alerts', (select last_scanned_at is not null from pitch_watches where resource_id = 101));
rollback;
