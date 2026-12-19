-- 0106 A player added back to a team gets its upcoming trainings and games to answer; an event moved to another team
-- is offered to that team's players.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('f2200000-0000-0000-0000-000000000001', 'rj-player@example.test', '{"first_name":"Rj","last_name":"Player"}'),
 ('f2200000-0000-0000-0000-000000000002', 'rj-other@example.test', '{"first_name":"Rj","last_name":"Other"}');
update profiles set role = 'player', status = 'active' where id in ('f2200000-0000-0000-0000-000000000001', 'f2200000-0000-0000-0000-000000000002');
insert into seasons (id, name, starts_on, ends_on) values ('f2210000-0000-0000-0000-000000000001', 'Rj season', '2026-01-01', '2027-12-31');
insert into teams (id, name, slug) values ('f2220000-0000-0000-0000-000000000001', 'Rj A', 'rj-a'), ('f2220000-0000-0000-0000-000000000002', 'Rj B', 'rj-b');
insert into team_seasons (id, team_id, season_id) values ('f2230000-0000-0000-0000-000000000001', 'f2220000-0000-0000-0000-000000000001', 'f2210000-0000-0000-0000-000000000001'),
 ('f2230000-0000-0000-0000-000000000002', 'f2220000-0000-0000-0000-000000000002', 'f2210000-0000-0000-0000-000000000001');
insert into players (id, profile_id, first_name, last_name) values
 ('f2240000-0000-0000-0000-000000000001', 'f2200000-0000-0000-0000-000000000001', 'Rj', 'Player'),
 ('f2240000-0000-0000-0000-000000000002', 'f2200000-0000-0000-0000-000000000002', 'Rj', 'Other');
insert into team_players (id, team_season_id, player_id) values
 ('f2250000-0000-0000-0000-000000000001', 'f2230000-0000-0000-0000-000000000001', 'f2240000-0000-0000-0000-000000000001'),
 ('f2250000-0000-0000-0000-000000000002', 'f2230000-0000-0000-0000-000000000002', 'f2240000-0000-0000-0000-000000000002');
-- the player leaves team A; trainings and a game are planned while they are away
update team_players set left_on = current_date where id = 'f2250000-0000-0000-0000-000000000001';
insert into training_sessions (id, team_season_id, title, starts_at, ends_at) values
 ('f2260000-0000-0000-0000-000000000001', 'f2230000-0000-0000-0000-000000000001', 'Rj future', now() + interval '4 days', now() + interval '4 days 90 minutes'),
 ('f2260000-0000-0000-0000-000000000002', 'f2230000-0000-0000-0000-000000000001', 'Rj past', now() - interval '1 day', now() - interval '1 day' + interval '90 minutes'),
 ('f2260000-0000-0000-0000-000000000003', 'f2230000-0000-0000-0000-000000000001', 'Rj off', now() + interval '2 days', now() + interval '2 days 90 minutes');
update training_sessions set status = 'cancelled' where id = 'f2260000-0000-0000-0000-000000000003';
insert into matches (id, team_season_id, opponent, kickoff_at, division) values ('f2270000-0000-0000-0000-000000000001', 'f2230000-0000-0000-0000-000000000001', 'Rj rivals', now() + interval '3 days', 'M4');
select t.check('away from the team: no reply rows', not exists (select 1 from session_attendance where player_id = 'f2240000-0000-0000-0000-000000000001'));

-- added back (the app reopens the old row)
update team_players set left_on = null, joined_on = current_date where id = 'f2250000-0000-0000-0000-000000000001';
select t.check('added back: the upcoming training to answer', exists (select 1 from session_attendance where session_id = 'f2260000-0000-0000-0000-000000000001' and player_id = 'f2240000-0000-0000-0000-000000000001' and availability = 'pending'));
select t.check('…and the upcoming game', exists (select 1 from match_availability where match_id = 'f2270000-0000-0000-0000-000000000001' and player_id = 'f2240000-0000-0000-0000-000000000001'));
select t.check('…not a past or cancelled training', (select count(*) from session_attendance where player_id = 'f2240000-0000-0000-0000-000000000001') = 1);
select t.login('f2200000-0000-0000-0000-000000000001');
select t.check('the player answers "I''m in"', t.rows($$update session_attendance set availability = 'yes' where session_id = 'f2260000-0000-0000-0000-000000000001'$$) = 1);
select t.admin();
update team_players set jersey_number = 7 where id = 'f2250000-0000-0000-0000-000000000001';
select t.check('another change to the roster row keeps the answer', (select availability from session_attendance where session_id = 'f2260000-0000-0000-0000-000000000001' and player_id = 'f2240000-0000-0000-0000-000000000001') = 'yes');

-- the training moves to team B: B's player can answer it, A's answer stays
update training_sessions set team_season_id = 'f2230000-0000-0000-0000-000000000002' where id = 'f2260000-0000-0000-0000-000000000001';
select t.check('a training moved to another team is offered to its players', exists (select 1 from session_attendance where session_id = 'f2260000-0000-0000-0000-000000000001' and player_id = 'f2240000-0000-0000-0000-000000000002'));
select t.check('…and the answers given stay', (select availability from session_attendance where session_id = 'f2260000-0000-0000-0000-000000000001' and player_id = 'f2240000-0000-0000-0000-000000000001') = 'yes');
update matches set team_season_id = 'f2230000-0000-0000-0000-000000000002' where id = 'f2270000-0000-0000-0000-000000000001';
select t.check('a game moved to another team too', exists (select 1 from match_availability where match_id = 'f2270000-0000-0000-0000-000000000001' and player_id = 'f2240000-0000-0000-0000-000000000002'));

-- the one-time repair: a reply row missing from before this migration comes back
delete from session_attendance where session_id = 'f2260000-0000-0000-0000-000000000001' and player_id = 'f2240000-0000-0000-0000-000000000002';
\i migrations/20260101000106_rejoin_replies.sql
select t.check('the migration gives players their missing upcoming events', exists (select 1 from session_attendance where session_id = 'f2260000-0000-0000-0000-000000000001' and player_id = 'f2240000-0000-0000-0000-000000000002'));
rollback;
