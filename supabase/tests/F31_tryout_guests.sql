-- 0115 Accepted tryout applicants join the training held at the same time. Uses the t.* helpers of 10_rls.sql.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('31100000-0000-0000-0000-000000000001', 'tg-admin@example.test', '{"first_name":"Tg","last_name":"Admin"}'),
 ('31100000-0000-0000-0000-000000000002', 'tg-coach@example.test', '{"first_name":"Tg","last_name":"Coach"}');
update profiles set role = 'club_admin', status = 'active' where id = '31100000-0000-0000-0000-000000000001';
update profiles set role = 'coach', status = 'active' where id = '31100000-0000-0000-0000-000000000002';
insert into seasons (id, name, starts_on, ends_on) values ('31200000-0000-0000-0000-000000000001', 'Tg season', current_date - 30, current_date + 300);
insert into teams (id, name, slug, category) values ('31300000-0000-0000-0000-000000000001', 'Tg A', 'tg-a', 'senior'), ('31300000-0000-0000-0000-000000000002', 'Tg B', 'tg-b', 'senior'),
 ('31300000-0000-0000-0000-000000000003', 'Tg kids', 'tg-kids', 'junior');
insert into team_seasons (id, team_id, season_id) select ('31400000-0000-0000-0000-00000000000' || n)::uuid, ('31300000-0000-0000-0000-00000000000' || n)::uuid, '31200000-0000-0000-0000-000000000001' from generate_series(1, 3) n;
insert into locations (id, name) values ('31a00000-0000-0000-0000-000000000001', 'Tg pitch'), ('31a00000-0000-0000-0000-000000000002', 'Tg other pitch');
insert into staff_members (id, profile_id, first_name, last_name, type) values
 ('31600000-0000-0000-0000-000000000001', '31100000-0000-0000-0000-000000000001', 'Tg', 'Admin', 'manager'),
 ('31600000-0000-0000-0000-000000000002', '31100000-0000-0000-0000-000000000002', 'Tg', 'Coach', 'head_coach');
insert into team_staff (team_season_id, staff_id) select '31400000-0000-0000-0000-000000000001', id from staff_members where id::text like '31600000%';

create or replace function t.noon(d int) returns timestamptz language sql stable as $$ select ((current_date + d) + time '12:00') at time zone 'Europe/Helsinki' $$;
-- training n of a team, d days ahead at 12:00–13:30 (moved by off)
create or replace function t.tr(n int, team int, d int, off interval default '0', loc int default 1) returns void language sql as $$
  insert into training_sessions (id, team_season_id, title, starts_at, ends_at, location_id)
  values (('31800000-0000-0000-0000-00000000000' || n)::uuid, ('31400000-0000-0000-0000-00000000000' || team)::uuid, 'Tg training ' || n, t.noon(d) + off, t.noon(d) + off + interval '90 minutes', ('31a00000-0000-0000-0000-00000000000' || loc)::uuid) $$;
-- the applicants of training n, by first name
create or replace function t.on(n int) returns text language sql stable as $$
  select coalesce(string_agg(split_part(name, ' ', 1), ',' order by name), '') from event_guests where session_id = ('31800000-0000-0000-0000-00000000000' || n)::uuid $$;
create or replace function t.app(n int, st text) returns void language sql as $$ update tryout_requests set status = st::request_status where id = ('31700000-0000-0000-0000-00000000000' || n)::uuid $$;

insert into club_events (id, team_season_id, kind, title, starts_at, ends_at, location_id, signup_open) values
 ('31900000-0000-0000-0000-000000000001', null, 'tryout', 'Tg tryout', t.noon(5), t.noon(5) + interval '90 minutes', '31a00000-0000-0000-0000-000000000001', true),
 ('31900000-0000-0000-0000-000000000002', null, 'tryout', 'Tg later tryout', t.noon(9), t.noon(9) + interval '90 minutes', '31a00000-0000-0000-0000-000000000001', true);
insert into tryout_requests (id, first_name, last_name, email, phone, position, date_of_birth, event_id) values
 ('31700000-0000-0000-0000-000000000001', 'Ada', 'Tg', 'tg-1@example.test', '+358401234561', 'forward', '2000-01-01', '31900000-0000-0000-0000-000000000001'),
 ('31700000-0000-0000-0000-000000000002', 'Bo', 'Tg', 'tg-2@example.test', '+358401234562', 'forward', '2001-01-01', '31900000-0000-0000-0000-000000000001'),
 ('31700000-0000-0000-0000-000000000003', 'Cy', 'Tg', 'tg-3@example.test', '+358401234563', 'forward', '2002-01-01', null);

select t.tr(1, 1, 5);
select t.check('an application that is not accepted is not in the training', t.on(1) = '');
select t.login('31100000-0000-0000-0000-000000000001');
select t.app(1, 'accepted');
select t.check('accepting adds the applicant to the training at the same time', t.on(1) = 'Ada');
select t.check('… signed in, marked as added automatically', (select availability = 'yes' and auto from event_guests where tryout_id = '31700000-0000-0000-0000-000000000001'));
update tryout_requests set status = 'accepted', tryout_on = current_date + 5 where id = '31700000-0000-0000-0000-000000000003';
select t.check('someone invited for the day without choosing a date is added too', t.on(1) = 'Ada,Cy');
select t.tr(2, 2, 5, '30 minutes');
select t.check('a training added later that overlaps gets them', t.on(2) = 'Ada,Cy');
select t.tr(3, 1, 5, '90 minutes');
select t.check('a training that starts when the tryout ends does not', t.on(3) = '');
select t.tr(4, 1, 5, '0', 2);
select t.check('a whole-club tryout does not reach a training at another place', t.on(4) = '');
select t.tr(5, 3, 5);
select t.check('adults are never added to a junior training', t.on(5) = '');
update training_sessions set starts_at = starts_at + interval '3 hours', ends_at = ends_at + interval '3 hours' where id = '31800000-0000-0000-0000-000000000002';
select t.check('moving the training away takes them off', t.on(2) = '');
update club_events set team_season_id = '31400000-0000-0000-0000-000000000002' where id = '31900000-0000-0000-0000-000000000001';
select t.check('a tryout of another team is not for this training', t.on(1) = '');
update club_events set team_season_id = '31400000-0000-0000-0000-000000000001' where id = '31900000-0000-0000-0000-000000000001';
select t.check('a tryout of this team is, at any place', t.on(1) = 'Ada,Cy' and t.on(4) = 'Ada,Cy');
select t.app(1, 'declined');
select t.check('declining takes them off', t.on(1) = 'Cy');
select t.app(1, 'accepted');
select t.check('accepting again puts them back', t.on(1) = 'Ada,Cy');

-- by hand
select t.login('31100000-0000-0000-0000-000000000002');
delete from event_guests where session_id = '31800000-0000-0000-0000-000000000001' and tryout_id = '31700000-0000-0000-0000-000000000003';
select t.check('a coach takes someone off', t.on(1) = 'Ada');
insert into event_guests (session_id, tryout_id, name) values ('31800000-0000-0000-0000-000000000001', '31700000-0000-0000-0000-000000000002', 'Bo Tg');
select t.check('the coach cannot read who was taken off', t.raises($$select * from event_guest_removed$$));
select t.login('31100000-0000-0000-0000-000000000001');
update training_sessions set starts_at = starts_at + interval '5 minutes' where id = '31800000-0000-0000-0000-000000000001';
select t.check('… and they are not put back; someone added by hand stays', t.on(1) = 'Ada,Bo');
update event_guests set attendance = 'present' where session_id = '31800000-0000-0000-0000-000000000001' and tryout_id = '31700000-0000-0000-0000-000000000001';
update tryout_requests set tryout_on = current_date + 9 where id = '31700000-0000-0000-0000-000000000001';
select t.check('someone marked present stays when the day changes', t.on(1) = 'Ada,Bo');
select t.check('… but leaves a training without attendance', t.on(4) = 'Cy');
select t.tr(6, 1, 9);
select t.check('an invitation for another day counts, not the date applied for', t.on(6) = 'Ada');

-- cancelling
update training_sessions set status = 'cancelled' where id = '31800000-0000-0000-0000-000000000004';
select t.check('a cancelled training keeps its list', t.on(4) = 'Cy');
select t.admin();
select t.check('… the applicant is not emailed about the training', not exists (select 1 from email_outbox where kind = 'event_cancelled' and to_email = 'tg-3@example.test'));
select t.check('… the coach is', exists (select 1 from email_outbox where kind = 'event_cancelled' and to_email = 'tg-coach@example.test'));
select t.login('31100000-0000-0000-0000-000000000001');
update training_sessions set status = 'cancelled' where id = '31800000-0000-0000-0000-000000000001';
select t.admin();
select t.check('an applicant added by hand is still emailed', exists (select 1 from email_outbox where kind = 'event_cancelled' and to_email = 'tg-2@example.test'));
select t.login('31100000-0000-0000-0000-000000000001');
update training_sessions set status = 'scheduled' where id = '31800000-0000-0000-0000-000000000004';
select t.check('restored: they are still on it', t.on(4) = 'Cy');
update club_events set status = 'cancelled' where id = '31900000-0000-0000-0000-000000000001';
select t.check('cancelling the tryout takes them off the training', t.on(4) = '');
update club_events set status = 'scheduled' where id = '31900000-0000-0000-0000-000000000001';
select t.check('restoring it puts them back', t.on(4) = 'Cy');
delete from training_sessions where id = '31800000-0000-0000-0000-000000000006';
select t.check('a training with applicants can be deleted', not exists (select 1 from training_sessions where id = '31800000-0000-0000-0000-000000000006'));
delete from club_events where id = '31900000-0000-0000-0000-000000000002';
select t.check('a tryout can be deleted', not exists (select 1 from club_events where id = '31900000-0000-0000-0000-000000000002'));

-- an admin on the team's staff answers like the coaches
insert into coach_replies (event_kind, event_id, profile_id, availability) values ('practice', '31800000-0000-0000-0000-000000000004', '31100000-0000-0000-0000-000000000001', 'yes');
select t.login('31100000-0000-0000-0000-000000000002');
select t.check('the coach sees the answer of an admin on the staff', exists (select 1 from coach_replies where profile_id = '31100000-0000-0000-0000-000000000001' and availability = 'yes'));
rollback;
