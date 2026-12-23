-- 0111 Turn an event into a training (public.event_to_training). Uses the t.* helpers of 10_rls.sql.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('27100000-0000-0000-0000-000000000001', 'et-admin@example.test', '{"first_name":"Et","last_name":"Admin"}'),
 ('27100000-0000-0000-0000-000000000002', 'et-coach@example.test', '{"first_name":"Et","last_name":"Coach"}'),
 ('27100000-0000-0000-0000-000000000003', 'et-player@example.test', '{"first_name":"Et","last_name":"Player"}');
update profiles set role = 'club_admin', status = 'active' where id = '27100000-0000-0000-0000-000000000001';
update profiles set role = 'coach', status = 'active' where id = '27100000-0000-0000-0000-000000000002';
update profiles set role = 'player', status = 'active' where id = '27100000-0000-0000-0000-000000000003';
insert into seasons (id, name, starts_on, ends_on) values ('27200000-0000-0000-0000-000000000001', 'Et season', current_date - 30, current_date + 300);
insert into teams (id, name, slug) values ('27300000-0000-0000-0000-000000000001', 'Et A', 'et-a'), ('27300000-0000-0000-0000-000000000002', 'Et B', 'et-b');
insert into team_seasons (id, team_id, season_id) values
 ('27400000-0000-0000-0000-000000000001', '27300000-0000-0000-0000-000000000001', '27200000-0000-0000-0000-000000000001'),
 ('27400000-0000-0000-0000-000000000002', '27300000-0000-0000-0000-000000000002', '27200000-0000-0000-0000-000000000001');
insert into staff_members (id, profile_id, first_name, last_name, type) values ('27600000-0000-0000-0000-000000000002', '27100000-0000-0000-0000-000000000002', 'Et', 'Coach', 'head_coach');
insert into team_staff (team_season_id, staff_id) values ('27400000-0000-0000-0000-000000000001', '27600000-0000-0000-0000-000000000002');
delete from players where profile_id = '27100000-0000-0000-0000-000000000003';
insert into players (id, profile_id, first_name, last_name) values
 ('27500000-0000-0000-0000-000000000001', '27100000-0000-0000-0000-000000000003', 'Et', 'Player'),
 ('27500000-0000-0000-0000-000000000002', null, 'Et', 'Quiet');
insert into team_players (team_season_id, player_id) values
 ('27400000-0000-0000-0000-000000000001', '27500000-0000-0000-0000-000000000001'),
 ('27400000-0000-0000-0000-000000000001', '27500000-0000-0000-0000-000000000002');
insert into club_events (id, team_season_id, kind, title, starts_at, ends_at, signup_open, status)
select ('27900000-0000-0000-0000-00000000000' || n)::uuid, team::uuid, kind, title, now() + d, now() + d + interval '1 hour', true, st from (values
 (1, '27400000-0000-0000-0000-000000000001', 'meeting', 'Et indoor', interval '2 days', 'scheduled'),
 (2, '27400000-0000-0000-0000-000000000002', 'meeting', 'Et other team', interval '2 days', 'scheduled'),
 (3, null, 'social', 'Et whole club', interval '2 days', 'scheduled'),
 (4, '27400000-0000-0000-0000-000000000001', 'tryout', 'Et tryout', interval '3 days', 'scheduled'),
 (5, '27400000-0000-0000-0000-000000000001', 'social', 'Et party', interval '3 days', 'scheduled'),
 (6, '27400000-0000-0000-0000-000000000001', 'meeting', 'Et off', interval '3 days', 'cancelled'),
 (7, '27400000-0000-0000-0000-000000000001', 'meeting', 'Et past', interval '-3 days', 'scheduled')) x(n, team, kind, title, d, st);
-- one call with the event's own times
create or replace function t.to_training(n int, team int default 1, len interval default '1 hour') returns uuid language sql as $$
  select public.event_to_training(('27900000-0000-0000-0000-00000000000' || n)::uuid, ('27400000-0000-0000-0000-00000000000' || team)::uuid, 'Et training', 'Myllypuro',
    now() + interval '2 days', now() + interval '2 days' + len, now() + interval '2 days' - interval '45 minutes', 'Door B', null, true) $$;
insert into coach_replies (event_kind, event_id, profile_id, availability, note) values ('event', '27900000-0000-0000-0000-000000000001', '27100000-0000-0000-0000-000000000002', 'yes', 'With balls');
insert into event_signups (event_id, source, answer, first_name, last_name, email) values ('27900000-0000-0000-0000-000000000005', 'website', 'yes', 'Vi', 'Sitor', 'et-visitor@example.test');
insert into tryout_requests (first_name, last_name, email, phone, position, date_of_birth, event_id)
 values ('Ap', 'Plicant', 'et-applicant@example.test', '+358401234567', 'forward', '2000-01-01', '27900000-0000-0000-0000-000000000004');

select t.login('27100000-0000-0000-0000-000000000003');
insert into event_signups (event_id, source, profile_id, answer, note) values ('27900000-0000-0000-0000-000000000001', 'member', '27100000-0000-0000-0000-000000000003', 'no', 'Working');
select t.check('a player cannot turn an event into a training', t.raises($$select t.to_training(1)$$));

select t.login('27100000-0000-0000-0000-000000000002');
select t.check('a coach cannot take another team''s event', t.raises($$select t.to_training(2)$$));
select t.check('…or move their event to a team they do not coach', t.raises($$select t.to_training(1, 2)$$));
select t.check('…or take a club-wide event', t.raises($$select t.to_training(3)$$));
select t.check('an event with website sign-ups stays an event', t.raises($$select t.to_training(5)$$));
select t.check('a tryout with applications stays a tryout', t.raises($$select t.to_training(4)$$));
select t.check('a training that ends before it starts is refused', t.raises($$select t.to_training(1, 1, '-1 hour')$$));
select t.check('…and then the event is still there', exists (select 1 from club_events where id = '27900000-0000-0000-0000-000000000001'));
select t.check('a coach turns their team''s event into a training', t.to_training(1) = '27900000-0000-0000-0000-000000000001');
select t.check('the event is gone', not exists (select 1 from club_events where id = '27900000-0000-0000-0000-000000000001'));
select t.check('the training has the new details', exists (select 1 from training_sessions where id = '27900000-0000-0000-0000-000000000001'
  and title = 'Et training' and focus = 'Myllypuro' and meeting_point = 'Door B' and meet_at is not null and status = 'scheduled' and public));
select t.check('every player of the team can reply', (select count(*) from session_attendance where session_id = '27900000-0000-0000-0000-000000000001') = 2);
select t.check('a player''s answer comes along', (select availability::text = 'no' and note = 'Working' from session_attendance
  where session_id = '27900000-0000-0000-0000-000000000001' and player_id = '27500000-0000-0000-0000-000000000001'));
select t.check('…others are still waiting', (select availability::text from session_attendance
  where session_id = '27900000-0000-0000-0000-000000000001' and player_id = '27500000-0000-0000-0000-000000000002') = 'pending');
select t.check('the coach''s answer comes along', (select array_agg(event_kind || ' ' || availability || ' ' || note) from coach_replies
  where event_id = '27900000-0000-0000-0000-000000000001') = array['practice yes With balls']);
select t.check('it is in the team''s calendar once, as a training', (select array_agg(event_type) from team_schedule where id = '27900000-0000-0000-0000-000000000001') = array['practice']);
select t.check('a second try finds no event', t.raises($$select t.to_training(1)$$));
select t.to_training(6);
select t.check('a cancelled event becomes a cancelled training', (select status::text from training_sessions where id = '27900000-0000-0000-0000-000000000006') = 'cancelled');
select t.check('a past event can be corrected too', public.event_to_training('27900000-0000-0000-0000-000000000007', '27400000-0000-0000-0000-000000000001', 'Et past', null,
  now() - interval '3 days', now() - interval '3 days' + interval '1 hour', null, null, null, true) is not null);

select t.login('27100000-0000-0000-0000-000000000003');
select t.check('the player changes the answer on the training', t.rows($$update session_attendance set availability = 'yes' where session_id = '27900000-0000-0000-0000-000000000001'$$) = 1);

select t.login('27100000-0000-0000-0000-000000000001');
select t.check('an admin turns a club-wide event into a team''s training', t.to_training(3) is not null);
select t.check('an event needs a team to become a training', t.raises($$select public.event_to_training('27900000-0000-0000-0000-000000000002', null, 'Et x', null, now() + interval '1 day', now() + interval '1 day 1 hour', null, null, null, true)$$));
select t.check('visitors cannot call it', not has_function_privilege('anon', 'public.event_to_training(uuid, uuid, text, text, timestamptz, timestamptz, timestamptz, text, uuid, boolean)', 'execute'));
rollback;
