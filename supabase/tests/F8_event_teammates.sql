-- 0091 Who's coming (event_teammates) and Remind now (remind_no_replies). Uses the t.* helpers of 10_rls.sql.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('f8000000-0000-0000-0000-000000000001', 'wc-admin@example.test', '{"first_name":"Wc","last_name":"Admin"}'),
 ('f8000000-0000-0000-0000-000000000002', 'wc-coach@example.test', '{"first_name":"Wc","last_name":"Coach"}'),
 ('f8000000-0000-0000-0000-000000000003', 'wc-ada@example.test', '{"first_name":"Ada","last_name":"In"}'),
 ('f8000000-0000-0000-0000-000000000004', 'wc-ben@example.test', '{"first_name":"Ben","last_name":"Quiet"}'),
 ('f8000000-0000-0000-0000-000000000005', 'wc-cy@example.test', '{"first_name":"Cy","last_name":"Out"}'),
 ('f8000000-0000-0000-0000-000000000006', 'wc-other@example.test', '{"first_name":"Ole","last_name":"Other"}'),
 ('f8000000-0000-0000-0000-000000000007', 'wc-coach2@example.test', '{"first_name":"Wc","last_name":"Coach2"}');
update profiles set role = 'club_admin', status = 'active' where id = 'f8000000-0000-0000-0000-000000000001';
update profiles set role = 'coach', status = 'active' where id in ('f8000000-0000-0000-0000-000000000002', 'f8000000-0000-0000-0000-000000000007');
update profiles set role = 'player', status = 'active' where id in ('f8000000-0000-0000-0000-000000000003', 'f8000000-0000-0000-0000-000000000004', 'f8000000-0000-0000-0000-000000000005', 'f8000000-0000-0000-0000-000000000006');
insert into seasons (id, name, starts_on, ends_on, is_current) values ('f8200000-0000-0000-0000-000000000001', 'Wc season', current_date - 30, current_date + 300, false);
insert into teams (id, name, slug) values ('f8300000-0000-0000-0000-000000000001', 'Wc Team', 'wc-team'), ('f8300000-0000-0000-0000-000000000002', 'Wc Other', 'wc-other');
insert into team_seasons (id, team_id, season_id) values ('f8400000-0000-0000-0000-000000000001', 'f8300000-0000-0000-0000-000000000001', 'f8200000-0000-0000-0000-000000000001'),
 ('f8400000-0000-0000-0000-000000000002', 'f8300000-0000-0000-0000-000000000002', 'f8200000-0000-0000-0000-000000000001');
insert into staff_members (id, profile_id, first_name, last_name) values ('f8600000-0000-0000-0000-000000000002', 'f8000000-0000-0000-0000-000000000002', 'Wc', 'Coach'),
 ('f8600000-0000-0000-0000-000000000007', 'f8000000-0000-0000-0000-000000000007', 'Wc', 'Coach2');
insert into team_staff (team_season_id, staff_id) values ('f8400000-0000-0000-0000-000000000001', 'f8600000-0000-0000-0000-000000000002'),
 ('f8400000-0000-0000-0000-000000000002', 'f8600000-0000-0000-0000-000000000007');
insert into players (id, profile_id, first_name, last_name, status) values
 ('f8500000-0000-0000-0000-000000000003', 'f8000000-0000-0000-0000-000000000003', 'Ada', 'In', 'active'),
 ('f8500000-0000-0000-0000-000000000004', 'f8000000-0000-0000-0000-000000000004', 'Ben', 'Quiet', 'active'),
 ('f8500000-0000-0000-0000-000000000005', 'f8000000-0000-0000-0000-000000000005', 'Cy', 'Out', 'active'),
 ('f8500000-0000-0000-0000-000000000006', 'f8000000-0000-0000-0000-000000000006', 'Ole', 'Other', 'active');
insert into team_players (team_season_id, player_id) values
 ('f8400000-0000-0000-0000-000000000001', 'f8500000-0000-0000-0000-000000000003'),
 ('f8400000-0000-0000-0000-000000000001', 'f8500000-0000-0000-0000-000000000004'),
 ('f8400000-0000-0000-0000-000000000001', 'f8500000-0000-0000-0000-000000000005'),
 ('f8400000-0000-0000-0000-000000000002', 'f8500000-0000-0000-0000-000000000006');
insert into training_sessions (id, team_season_id, title, starts_at, ends_at) values ('f8700000-0000-0000-0000-000000000001', 'f8400000-0000-0000-0000-000000000001', 'Wc training',
  ((current_date + 5)::timestamp + time '18:00') at time zone 'Europe/Helsinki', ((current_date + 5)::timestamp + time '19:30') at time zone 'Europe/Helsinki');
insert into matches (id, team_season_id, opponent, kickoff_at, home_away, division) values ('f8800000-0000-0000-0000-000000000001', 'f8400000-0000-0000-0000-000000000001', 'Wc Rivals',
  ((current_date + 6)::timestamp + time '19:00') at time zone 'Europe/Helsinki', 'home', 'Wc league');
update session_attendance set availability = 'yes', note = 'secret knee' where session_id = 'f8700000-0000-0000-0000-000000000001' and player_id = 'f8500000-0000-0000-0000-000000000003';
update session_attendance set availability = 'no', note = 'secret trip' where session_id = 'f8700000-0000-0000-0000-000000000001' and player_id = 'f8500000-0000-0000-0000-000000000005';

-- ---------- who's coming ----------
select t.check('the function returns no notes or ids', not exists (select 1 from pg_proc where proname = 'event_teammates' and pg_get_function_result(oid) ~ '(note|player_id|profile_id|email|phone)'));
select t.login('f8000000-0000-0000-0000-000000000004');
select t.check('a teammate sees the roster''s answers', (select string_agg(display_name || '=' || availability, ',' order by display_name) from public.event_teammates(array['f8700000-0000-0000-0000-000000000001'::uuid]))
  = 'Ada In=yes,Ben Quiet=pending,Cy Out=no');
select t.check('…and which row is theirs', (select display_name from public.event_teammates(array['f8700000-0000-0000-0000-000000000001'::uuid]) where is_me) = 'Ben Quiet');
select t.check('…for games too', (select count(*) from public.event_teammates(array['f8800000-0000-0000-0000-000000000001'::uuid])) = 3);
select t.check('several events in one call', (select count(distinct event_id) from public.event_teammates(array['f8700000-0000-0000-0000-000000000001'::uuid, 'f8800000-0000-0000-0000-000000000001'])) = 2);
select t.check('an unknown id gives nothing', (select count(*) from public.event_teammates(array[gen_random_uuid()])) = 0);
select t.login('f8000000-0000-0000-0000-000000000006');
select t.check('a player of another team gets nothing', (select count(*) from public.event_teammates(array['f8700000-0000-0000-0000-000000000001'::uuid])) = 0);
select t.login('f8000000-0000-0000-0000-000000000002');
select t.check('the team''s coach sees the answers', (select count(*) from public.event_teammates(array['f8700000-0000-0000-0000-000000000001'::uuid])) = 3);
select t.login('f8000000-0000-0000-0000-000000000007');
select t.check('another team''s coach gets nothing', (select count(*) from public.event_teammates(array['f8700000-0000-0000-0000-000000000001'::uuid])) = 0);
select t.admin();
update team_players set left_on = current_date where player_id = 'f8500000-0000-0000-0000-000000000005';
select t.login('f8000000-0000-0000-0000-000000000005');
select t.check('a player who left the team gets nothing', (select count(*) from public.event_teammates(array['f8700000-0000-0000-0000-000000000001'::uuid])) = 0);
select t.login('f8000000-0000-0000-0000-000000000004');
select t.check('…and is no longer listed', (select count(*) from public.event_teammates(array['f8700000-0000-0000-0000-000000000001'::uuid])) = 2);
select t.admin();
update team_players set left_on = null where player_id = 'f8500000-0000-0000-0000-000000000005';
select t.anon();
select t.check('anon may not call it', t.raises($$select * from public.event_teammates(array['f8700000-0000-0000-0000-000000000001'::uuid])$$));

-- ---------- remind now ----------
select t.login('f8000000-0000-0000-0000-000000000004');
select t.check('a player may not send reminders', t.raises($$select public.remind_no_replies('training', 'f8700000-0000-0000-0000-000000000001')$$));
select t.login('f8000000-0000-0000-0000-000000000007');
select t.check('another team''s coach may not send reminders', t.raises($$select public.remind_no_replies('training', 'f8700000-0000-0000-0000-000000000001')$$));
select t.anon();
select t.check('anon may not send reminders', t.raises($$select public.remind_no_replies('training', 'f8700000-0000-0000-0000-000000000001')$$));
select t.login('f8000000-0000-0000-0000-000000000002');
select t.check('the coach reminds the players who have not replied', public.remind_no_replies('training', 'f8700000-0000-0000-0000-000000000001') = 1);
select t.admin();
select t.check('…only the quiet player, with a link to the event', (select string_agg(to_email::text, ',') from email_outbox where kind = 'reminder_now' and ref_id = 'f8700000-0000-0000-0000-000000000001') = 'wc-ben@example.test'
  and (select body_text like '%Wc training%#ev-f8700000-0000-0000-0000-000000000001%' from email_outbox where kind = 'reminder_now' and ref_id = 'f8700000-0000-0000-0000-000000000001'));
select t.login('f8000000-0000-0000-0000-000000000002');
select t.check('pressing again sends nothing twice', public.remind_no_replies('training', 'f8700000-0000-0000-0000-000000000001') = 0);
select t.login('f8000000-0000-0000-0000-000000000001');
select t.check('an admin may remind for a game', public.remind_no_replies('game', 'f8800000-0000-0000-0000-000000000001') = 3);
select t.admin();
select t.check('game reminders name the opponent', (select subject from email_outbox where kind = 'reminder_now' and ref_id = 'f8800000-0000-0000-0000-000000000001' and to_email = 'wc-ada@example.test') like '%Wc Rivals%');
update training_sessions set status = 'cancelled' where id = 'f8700000-0000-0000-0000-000000000001';
update session_attendance set availability = 'pending' where session_id = 'f8700000-0000-0000-0000-000000000001';
select t.login('f8000000-0000-0000-0000-000000000002');
select t.check('a cancelled event sends nothing', public.remind_no_replies('training', 'f8700000-0000-0000-0000-000000000001') = 0);
rollback;
