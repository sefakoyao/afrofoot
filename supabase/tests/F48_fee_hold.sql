-- 0174 Overdue fees: signing in works, signing up for trainings, games, events and tasks is paused; "no" always works.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('f7000000-0000-0000-0000-000000000001', 'em-admin@example.test', '{"first_name":"Em","last_name":"Admin"}'),
 ('f7000000-0000-0000-0000-000000000002', 'em-coach@example.test', '{"first_name":"Em","last_name":"Coach"}'),
 ('f7000000-0000-0000-0000-000000000003', 'em-yes@example.test', '{"first_name":"Ada","last_name":"Yes"}'),
 ('f7000000-0000-0000-0000-000000000004', 'em-quiet@example.test', '{"first_name":"Ben","last_name":"Quiet"}'),
 ('f7000000-0000-0000-0000-000000000005', 'em-off@example.test', '{"first_name":"Cy","last_name":"Off"}'),
 ('f7000000-0000-0000-0000-000000000006', 'em-owes@example.test', '{"first_name":"Di","last_name":"Owes"}'),
 ('f7000000-0000-0000-0000-000000000007', 'em-new@example.test', '{"first_name":"Eva","last_name":"New"}');
update profiles set role = 'club_admin', status = 'active' where id = 'f7000000-0000-0000-0000-000000000001';
update profiles set role = 'coach', status = 'active' where id = 'f7000000-0000-0000-0000-000000000002';
update profiles set role = 'player', status = 'active' where id in ('f7000000-0000-0000-0000-000000000003', 'f7000000-0000-0000-0000-000000000004', 'f7000000-0000-0000-0000-000000000005', 'f7000000-0000-0000-0000-000000000006');
update profiles set locale = 'fi' where id = 'f7000000-0000-0000-0000-000000000004';
update profiles set reminder_emails = false where id = 'f7000000-0000-0000-0000-000000000005';
insert into seasons (id, name, starts_on, ends_on, is_current) values ('f7200000-0000-0000-0000-000000000001', 'Em season', current_date - 30, current_date + 300, false);
insert into teams (id, name, slug) values ('f7300000-0000-0000-0000-000000000001', 'Em Team', 'em-team');
insert into team_seasons (id, team_id, season_id) values ('f7400000-0000-0000-0000-000000000001', 'f7300000-0000-0000-0000-000000000001', 'f7200000-0000-0000-0000-000000000001');
insert into staff_members (id, profile_id, first_name, last_name) values ('f7600000-0000-0000-0000-000000000002', 'f7000000-0000-0000-0000-000000000002', 'Em', 'Coach');
insert into team_staff (team_season_id, staff_id) values ('f7400000-0000-0000-0000-000000000001', 'f7600000-0000-0000-0000-000000000002');
insert into players (id, profile_id, first_name, last_name, status) values
 ('f7500000-0000-0000-0000-000000000003', 'f7000000-0000-0000-0000-000000000003', 'Ada', 'Yes', 'active'),
 ('f7500000-0000-0000-0000-000000000004', 'f7000000-0000-0000-0000-000000000004', 'Ben', 'Quiet', 'active'),
 ('f7500000-0000-0000-0000-000000000005', 'f7000000-0000-0000-0000-000000000005', 'Cy', 'Off', 'active'),
 ('f7500000-0000-0000-0000-000000000006', 'f7000000-0000-0000-0000-000000000006', 'Di', 'Owes', 'active');
insert into team_players (team_season_id, player_id) select 'f7400000-0000-0000-0000-000000000001', id from players where id::text like 'f75%';
update fee_policy set enabled = true, grace_days = 14;
insert into payments (player_id, amount_cents, status, due_on) values ('f7500000-0000-0000-0000-000000000006', 24000, 'pending', current_date - 30);
-- a training in 5 days at 18:00 and a game in 6 days at 19:00 (Helsinki)
insert into training_sessions (id, team_season_id, title, starts_at, ends_at) values ('f7700000-0000-0000-0000-000000000001', 'f7400000-0000-0000-0000-000000000001', 'Em training',
  ((current_date + 5)::timestamp + time '18:00') at time zone 'Europe/Helsinki', ((current_date + 5)::timestamp + time '19:30') at time zone 'Europe/Helsinki');
insert into matches (id, team_season_id, opponent, kickoff_at, home_away, division) values ('f7800000-0000-0000-0000-000000000001', 'f7400000-0000-0000-0000-000000000001', 'Em Rivals',
  ((current_date + 6)::timestamp + time '19:00') at time zone 'Europe/Helsinki', 'home', 'Em league');

insert into club_events (id, kind, title, starts_at, ends_at, signup_open) values ('f7900000-0000-0000-0000-000000000001', 'other', 'Em event', now() + interval '5 days', now() + interval '5 days 2 hours', true);
insert into event_tasks (id, session_id, task_type_id) select 'f7a00000-0000-0000-0000-000000000001', 'f7700000-0000-0000-0000-000000000001', id from task_types limit 1;
select t.check('the sign-in hook lets a player with overdue fees in', not (public.custom_access_token_hook('{"user_id":"f7000000-0000-0000-0000-000000000006","claims":{}}'::jsonb) ? 'error'));
select t.login('f7000000-0000-0000-0000-000000000006');
select t.check('their page knows sign-ups are paused', my_fee_hold());
select t.check('they see their trainings', exists (select 1 from team_schedule));
select t.check('training: yes refused', t.raises($$update session_attendance set availability = 'yes' where session_id = 'f7700000-0000-0000-0000-000000000001' and player_id = 'f7500000-0000-0000-0000-000000000006' returning 1$$));
select t.check('training: maybe refused', t.raises($$update session_attendance set availability = 'maybe' where session_id = 'f7700000-0000-0000-0000-000000000001' and player_id = 'f7500000-0000-0000-0000-000000000006' returning 1$$));
select t.check('training: no works', t.rows($$update session_attendance set availability = 'no' where session_id = 'f7700000-0000-0000-0000-000000000001' and player_id = 'f7500000-0000-0000-0000-000000000006' returning 1$$) = 1);
select t.check('game: yes refused', t.raises($$update match_availability set availability = 'yes' where match_id = 'f7800000-0000-0000-0000-000000000001' and player_id = 'f7500000-0000-0000-0000-000000000006' returning 1$$));
select t.check('game: no works', t.rows($$update match_availability set availability = 'no' where match_id = 'f7800000-0000-0000-0000-000000000001' and player_id = 'f7500000-0000-0000-0000-000000000006' returning 1$$) = 1);
select t.check('event: yes refused', t.raises($$insert into event_signups (event_id, source, profile_id, answer) values ('f7900000-0000-0000-0000-000000000001', 'member', 'f7000000-0000-0000-0000-000000000006', 'yes') returning 1$$));
select t.check('event: no works', t.rows($$insert into event_signups (event_id, source, profile_id, answer) values ('f7900000-0000-0000-0000-000000000001', 'member', 'f7000000-0000-0000-0000-000000000006', 'no') returning 1$$) = 1);
select t.check('event: no to yes refused', t.raises($$update event_signups set answer = 'yes' where profile_id = 'f7000000-0000-0000-0000-000000000006' returning 1$$));
select t.check('taking a task refused', t.raises($$select claim_event_task('f7a00000-0000-0000-0000-000000000001')$$));
select t.login('f7000000-0000-0000-0000-000000000002');
select t.check('the coach can still put them in', t.rows($$update match_availability set availability = 'yes' where match_id = 'f7800000-0000-0000-0000-000000000001' and player_id = 'f7500000-0000-0000-0000-000000000006' returning 1$$) = 1);
select t.login('f7000000-0000-0000-0000-000000000006');
select t.check('an earlier yes stays when only the note changes', t.rows($$update match_availability set note = 'Late' where match_id = 'f7800000-0000-0000-0000-000000000001' and player_id = 'f7500000-0000-0000-0000-000000000006' returning 1$$) = 1);
select t.check('yes to maybe works', t.rows($$update match_availability set availability = 'maybe' where match_id = 'f7800000-0000-0000-0000-000000000001' and player_id = 'f7500000-0000-0000-0000-000000000006' returning 1$$) = 1);
select t.check('back to yes refused', t.raises($$update match_availability set availability = 'yes' where match_id = 'f7800000-0000-0000-0000-000000000001' and player_id = 'f7500000-0000-0000-0000-000000000006' returning 1$$));
select t.login('f7000000-0000-0000-0000-000000000003');
select t.check('a paid-up player is not affected', not my_fee_hold());
select t.check('...and says yes', t.rows($$update session_attendance set availability = 'yes' where session_id = 'f7700000-0000-0000-0000-000000000001' and player_id = 'f7500000-0000-0000-0000-000000000003' returning 1$$) = 1);
select t.login('f7000000-0000-0000-0000-000000000001');
select set_fee_exemption('f7500000-0000-0000-0000-000000000006', current_date + 7, 'Pays this week');
select t.login('f7000000-0000-0000-0000-000000000006');
select t.check('allowed by an admin: not paused', not my_fee_hold());
select t.check('...training: yes works', t.rows($$update session_attendance set availability = 'yes' where session_id = 'f7700000-0000-0000-0000-000000000001' and player_id = 'f7500000-0000-0000-0000-000000000006' returning 1$$) = 1);
select t.check('...event: yes works', t.rows($$update event_signups set answer = 'yes' where profile_id = 'f7000000-0000-0000-0000-000000000006' returning 1$$) = 1);
select t.check('...takes a task', not t.raises($$select claim_event_task('f7a00000-0000-0000-0000-000000000001')$$));
select t.admin();
select t.check('invoice emails no longer speak of signing in', (select count(*) from email_templates where kind in ('invoice_due_today', 'invoice_overdue')
  and (body like '%signing in%' or body like '%kirjautuminen%' or body like '%connexion%' or body like '%تسجيل الدخول%')) = 0);
select t.anon();
select t.check('anon: nothing', t.raises($$select my_fee_hold()$$));
rollback;
