-- 0094 Pitch watch. Uses the t.* helpers of 10_rls.sql.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('fb000000-0000-0000-0000-000000000001', 'pw-admin@example.test', '{"first_name":"Pw","last_name":"Admin"}'),
 ('fb000000-0000-0000-0000-000000000002', 'pw-player@example.test', '{"first_name":"Pw","last_name":"Player"}'),
 ('fb000000-0000-0000-0000-000000000003', 'pw-admin2@example.test', '{"first_name":"Pw","last_name":"Two"}');
update profiles set role = 'club_admin', status = 'active', phone = '+358 40 1234567', locale = 'fi' where id = 'fb000000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id = 'fb000000-0000-0000-0000-000000000002';
update profiles set role = 'club_admin', status = 'active' where id = 'fb000000-0000-0000-0000-000000000003';

select t.check('the default pitches are there', (select count(*) from pitch_watches where resource_id in (100, 101, 102, 301)) = 4);
select t.check('the default windows are there', (select windows -> 'sat' -> 0 ->> 0 = '09:00' from pitch_watch_settings));

-- the public and players see nothing and change nothing
select t.anon();
select t.check('the public cannot read pitches', t.raises($$select * from pitch_watches$$));
select t.check('the public cannot run a check', t.raises($$select public.record_pitch_scan('{"pitches":[]}')$$));
select t.login('fb000000-0000-0000-0000-000000000002');
select t.check('a player sees no settings', (select count(*) from pitch_watch_settings) = 0);
select t.check('a player sees no pitches', (select count(*) from pitch_watches) = 0);
select t.check('a player cannot add a pitch', t.raises($$insert into pitch_watches (location_id, resource_id, name) values (1, 9001, 'x')$$));
select t.check('a player cannot add themself as recipient', t.raises($$insert into pitch_alert_recipients (profile_id) values ('fb000000-0000-0000-0000-000000000002')$$));
select t.check('a player cannot run a check', t.raises($$select public.record_pitch_scan('{"pitches":[]}')$$));

-- an admin manages the watch
select t.login('fb000000-0000-0000-0000-000000000001');
select t.check('an admin changes the windows', t.rows($$update pitch_watch_settings set windows = '{"mon":[["17:00","22:30"]],"sun":[["09:00","24:00"]]}', min_minutes = 60$$) = 1);
select t.check('a bad time is refused', t.raises($$update pitch_watch_settings set windows = '{"mon":[["25:00","26:00"]]}'$$));
select t.check('a window ending before it starts is refused', t.raises($$update pitch_watch_settings set windows = '{"mon":[["20:00","18:00"]]}'$$));
select t.check('an unknown day is refused', t.raises($$update pitch_watch_settings set windows = '{"xyz":[]}'$$));
select t.check('too short a minimum is refused', t.raises($$update pitch_watch_settings set min_minutes = 10$$));
select t.check('too many weeks are refused', t.raises($$update pitch_watch_settings set weeks_ahead = 20$$));
select t.check('a second settings row is refused', t.raises($$insert into pitch_watch_settings (singleton) values (true)$$));
select t.check('an admin adds a pitch', t.rows($$insert into pitch_watches (location_id, location_name, resource_id, name) values (5, 'Test', 9001, 'Test pitch')$$) = 1);
select t.check('the same pitch twice is refused', t.raises($$insert into pitch_watches (location_id, resource_id, name) values (5, 9001, 'Again')$$));
select t.check('an empty name is refused', t.raises($$insert into pitch_watches (location_id, resource_id, name) values (5, 9002, '')$$));
select t.check('an admin adds themself as recipient', t.rows($$insert into pitch_alert_recipients (profile_id, by_sms) values ('fb000000-0000-0000-0000-000000000001', true)$$) = 1);
select t.check('a player cannot be made a recipient', t.raises($$insert into pitch_alert_recipients (profile_id) values ('fb000000-0000-0000-0000-000000000002')$$));
select t.check('an admin cannot write slots', t.raises($$insert into pitch_slots (resource_id, kind, starts_at, ends_at) values (9001, 'free', now() + interval '1 day', now() + interval '25 hours')$$));
select t.check('an admin cannot run a check', t.raises($$select public.record_pitch_scan('{"pitches":[]}')$$));
select t.admin();
select t.check('the changes are in the audit trail', exists (select 1 from audit_log where table_name = 'pitch_watches' and (new_data ->> 'resource_id') = '9001')
  and exists (select 1 from audit_log where table_name = 'pitch_watch_settings'));

-- the server's checks
set local role service_role;
select t.check('a scan without pitches is refused', t.raises($$select public.record_pitch_scan('{}')$$));
-- first check of 9001: slots kept, no alert
select public.record_pitch_scan(jsonb_build_object('pitches', jsonb_build_array(
  jsonb_build_object('resource_id', 9001, 'ok', true, 'slots', jsonb_build_array(
    jsonb_build_object('kind', 'free', 'starts_at', date_trunc('hour', now()) + interval '2 days', 'ends_at', date_trunc('hour', now()) + interval '2 days 2 hours'),
    jsonb_build_object('kind', 'free', 'starts_at', now() - interval '3 hours', 'ends_at', now() - interval '1 hour'))))));
reset role;
select t.check('the first check stores the times', (select count(*) from pitch_slots where resource_id = 9001) = 1);
select t.check('times already over are not stored', not exists (select 1 from pitch_slots where resource_id = 9001 and ends_at < now()));
select t.check('the first check sends nothing', not exists (select 1 from email_outbox where kind = 'pitch_alert'));
select t.check('the pitch is marked checked', (select last_scanned_at is not null from pitch_watches where resource_id = 9001));
-- second check: one new free, one later; 9002 unknown is ignored; 301 failed
set local role service_role;
select t.check('the second check finds two new times', (public.record_pitch_scan(jsonb_build_object('pitches', jsonb_build_array(
  jsonb_build_object('resource_id', 9001, 'ok', true, 'slots', jsonb_build_array(
    jsonb_build_object('kind', 'free', 'starts_at', date_trunc('hour', now()) + interval '2 days', 'ends_at', date_trunc('hour', now()) + interval '2 days 2 hours'),
    jsonb_build_object('kind', 'free', 'starts_at', date_trunc('hour', now()) + interval '3 days', 'ends_at', date_trunc('hour', now()) + interval '3 days 1 hour'),
    jsonb_build_object('kind', 'later', 'starts_at', date_trunc('hour', now()) + interval '4 days', 'ends_at', date_trunc('hour', now()) + interval '4 days 3 hours'))),
  jsonb_build_object('resource_id', 424242, 'ok', true, 'slots', '[]'::jsonb),
  jsonb_build_object('resource_id', 301, 'ok', false, 'error', 'timeout')))) ->> 'new')::int = 2);
reset role;
select t.check('the recipient gets one email', (select count(*) from email_outbox where kind = 'pitch_alert' and to_email = 'pw-admin@example.test') = 1);
select t.check('… in their language, listing both times', (select subject like 'Kenttävahti: 2 %' and body_text like '%jaetaan myöhemmin%' from email_outbox where kind = 'pitch_alert' and to_email = 'pw-admin@example.test'));
select t.check('admins who are not recipients get nothing', not exists (select 1 from email_outbox where kind = 'pitch_alert' and to_email = 'pw-admin2@example.test'));
select t.check('new times are marked as told', not exists (select 1 from pitch_slots where alerted_at is null));
select t.check('a failed pitch is reported', (select last_error like '%timeout%' from pitch_watch_settings) and (select last_error = 'timeout' from pitch_watches where resource_id = 301));
-- third check: the same times again, nothing new; the SMS list
set local role service_role;
select t.check('the same times again are not new', (public.record_pitch_scan(jsonb_build_object('pitches', jsonb_build_array(
  jsonb_build_object('resource_id', 9001, 'ok', true, 'slots', jsonb_build_array(
    jsonb_build_object('kind', 'free', 'starts_at', date_trunc('hour', now()) + interval '3 days', 'ends_at', date_trunc('hour', now()) + interval '3 days 1 hour')))))) ->> 'new')::int = 0);
reset role;
select t.check('times no longer free are dropped', (select count(*) from pitch_slots where resource_id = 9001) = 1);
select t.check('a check without failures clears the error', (select last_error is null and last_ok_at is not null from pitch_watch_settings));
select t.check('only one email in all', (select count(*) from email_outbox where kind = 'pitch_alert') = 1);
-- a failed pitch keeps its times
update pitch_watches set last_scanned_at = now() - interval '1 hour' where resource_id = 301;
insert into pitch_slots (resource_id, kind, starts_at, ends_at) values (301, 'free', now() + interval '5 days', now() + interval '5 days 1 hour');
set local role service_role;
select t.check('SMS goes to recipients who want it, with the country code', (public.record_pitch_scan(jsonb_build_object('pitches', jsonb_build_array(
  jsonb_build_object('resource_id', 301, 'ok', false, 'error', 'x'),
  jsonb_build_object('resource_id', 9001, 'ok', true, 'slots', jsonb_build_array(
    jsonb_build_object('kind', 'free', 'starts_at', date_trunc('hour', now()) + interval '6 days', 'ends_at', date_trunc('hour', now()) + interval '6 days 1 hour')))))) -> 'sms' -> 0 ->> 'phone') = '+358401234567');
reset role;
select t.check('a pitch that failed keeps its times', (select count(*) from pitch_slots where resource_id = 301) = 1);
set local role service_role;
select public.record_pitch_scan_failure('city did not answer');
reset role;
select t.check('a check that could not run is reported', (select last_error = 'city did not answer' from pitch_watch_settings));

-- a former admin is no longer told
select set_config('request.jwt.claim.sub', '', true);
update profiles set role = 'player' where id = 'fb000000-0000-0000-0000-000000000001';
set local role service_role;
select t.check('a former admin gets nothing', (public.record_pitch_scan(jsonb_build_object('pitches', jsonb_build_array(
  jsonb_build_object('resource_id', 9001, 'ok', true, 'slots', jsonb_build_array(
    jsonb_build_object('kind', 'free', 'starts_at', date_trunc('hour', now()) + interval '7 days', 'ends_at', date_trunc('hour', now()) + interval '7 days 1 hour')))))) ->> 'emails')::int = 0);
reset role;
select t.login('fb000000-0000-0000-0000-000000000003');
select t.check('an admin reads the times', (select count(*) from pitch_slots) >= 2);
select t.check('an admin removes a pitch with its times', t.rows($$delete from pitch_watches where resource_id = 9001$$) = 1);
select t.admin();
select t.check('… and its times are gone', not exists (select 1 from pitch_slots where resource_id = 9001));
rollback;
