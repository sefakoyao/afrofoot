-- 0109 Squad cards: only admins set the market value and "Open to offers"; the website shows the value only when public;
-- assists from the club's game records; goals and assists typed in after the game survive the recompute.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('f2500000-0000-0000-0000-000000000001', 'sc-admin@example.test', '{"first_name":"Sc","last_name":"Admin"}'),
 ('f2500000-0000-0000-0000-000000000002', 'sc-coach@example.test', '{"first_name":"Sc","last_name":"Coach"}'),
 ('f2500000-0000-0000-0000-000000000003', 'sc-player@example.test', '{"first_name":"Sc","last_name":"Player"}');
update profiles set role = 'club_admin', status = 'active' where id = 'f2500000-0000-0000-0000-000000000001';
update profiles set role = 'coach', status = 'active' where id = 'f2500000-0000-0000-0000-000000000002';
update profiles set role = 'player', status = 'active' where id = 'f2500000-0000-0000-0000-000000000003';
insert into seasons (id, name, starts_on, ends_on) values ('f2510000-0000-0000-0000-000000000001', 'Sc 2026', '2026-01-01', '2026-12-31');
insert into teams (id, name, slug) values ('f2520000-0000-0000-0000-000000000001', 'Sc A', 'sc-a');
insert into team_seasons (id, team_id, season_id) values ('f2530000-0000-0000-0000-000000000001', 'f2520000-0000-0000-0000-000000000001', 'f2510000-0000-0000-0000-000000000001');
insert into players (id, profile_id, first_name, last_name) values
 ('f2540000-0000-0000-0000-000000000001', 'f2500000-0000-0000-0000-000000000003', 'Sc', 'Striker'),
 ('f2540000-0000-0000-0000-000000000002', null, 'Sc', 'Winger');
insert into team_players (team_season_id, player_id) values ('f2530000-0000-0000-0000-000000000001', 'f2540000-0000-0000-0000-000000000001'), ('f2530000-0000-0000-0000-000000000001', 'f2540000-0000-0000-0000-000000000002');
insert into staff_members (id, profile_id, first_name, last_name, type) values ('f2550000-0000-0000-0000-000000000002', 'f2500000-0000-0000-0000-000000000002', 'Sc', 'Coach', 'head_coach');
insert into team_staff (team_season_id, staff_id) values ('f2530000-0000-0000-0000-000000000001', 'f2550000-0000-0000-0000-000000000002');
-- the Palloliitto side: the club's team, a public league of 2026, two roster players linked to the club's players
insert into federation_teams (external_id, name, is_club) values ('sc-club', 'Sc Club', true) on conflict (external_id) do nothing;
insert into federation_competitions (external_id, name, show_publicly, kind, season) values ('sc-league', 'Sc League', true, 'league', 2026);
insert into federation_players (external_id, team_external_id, display_name, shirt_number, position, player_id) values
 ('sc-fp1', 'sc-club', 'Sc Striker', 9, 'forward', 'f2540000-0000-0000-0000-000000000001'),
 ('sc-fp2', 'sc-club', 'Sc Winger', 11, 'forward', 'f2540000-0000-0000-0000-000000000002'),
 ('sc-fp3', 'sc-club', 'Sc Unlinked', 3, 'defender', null);
insert into federation_player_stats (player_external_id, competition_external_id, appearances, goals) values ('sc-fp1', 'sc-league', 18, 14), ('sc-fp2', 'sc-league', 12, 5);
-- two club games of 2026 with the squad
insert into matches (id, team_season_id, opponent, kickoff_at, division) values
 ('f2560000-0000-0000-0000-000000000001', 'f2530000-0000-0000-0000-000000000001', 'Sc Rivals', '2026-05-10 15:00+03', 'M4'),
 ('f2560000-0000-0000-0000-000000000002', 'f2530000-0000-0000-0000-000000000001', 'Sc Others', '2026-06-10 15:00+03', 'M4');
insert into match_squad (match_id, player_id, status) values
 ('f2560000-0000-0000-0000-000000000001', 'f2540000-0000-0000-0000-000000000001', 'starter'), ('f2560000-0000-0000-0000-000000000001', 'f2540000-0000-0000-0000-000000000002', 'starter'),
 ('f2560000-0000-0000-0000-000000000002', 'f2540000-0000-0000-0000-000000000001', 'starter'), ('f2560000-0000-0000-0000-000000000002', 'f2540000-0000-0000-0000-000000000002', 'starter');

-- market value and "Open to offers"
select t.login('f2500000-0000-0000-0000-000000000003');
select t.check('a player cannot set their own market value', t.raises($$update players set market_value_eur = 999999 where id = 'f2540000-0000-0000-0000-000000000001'$$));
select t.check('…nor mark themselves open to offers', t.raises($$update players set open_to_offers = true where id = 'f2540000-0000-0000-0000-000000000001'$$));
select t.check('…but still edits their own bio', t.rows($$update players set bio = 'Fast' where id = 'f2540000-0000-0000-0000-000000000001'$$) = 1);
select t.login('f2500000-0000-0000-0000-000000000002');
select t.raises($$update players set market_value_eur = 5000 where id = 'f2540000-0000-0000-0000-000000000002'$$);
select t.admin();
select t.check('a coach cannot set a market value', (select market_value_eur from players where id = 'f2540000-0000-0000-0000-000000000002') is null);
select t.login('f2500000-0000-0000-0000-000000000001');
select t.check('an admin sets a value, kept private', t.rows($$update players set market_value_eur = 25000 where id = 'f2540000-0000-0000-0000-000000000001'$$) = 1);
select t.check('a value cannot be negative', t.raises($$update players set market_value_eur = -1 where id = 'f2540000-0000-0000-0000-000000000001'$$));
select t.anon();
select t.check('a private value is not on the website', (select market_value from public_squad where id = 'sc-fp1') is null);
select t.login('f2500000-0000-0000-0000-000000000001');
update players set market_value_public = true, open_to_offers = true where id = 'f2540000-0000-0000-0000-000000000001';
select t.anon();
select t.check('a public value is on the website', (select market_value from public_squad where id = 'sc-fp1') = 25000);
select t.check('…with "Open to offers"', (select open_to_offers from public_squad where id = 'sc-fp1'));
select t.check('others are not open to offers', not (select open_to_offers from public_squad where id = 'sc-fp2'));
select t.check('visitors cannot read the players table (the value is only in the website''s view)', t.raises($$select count(*) from players$$));

-- assists: the events of a game, and numbers typed in after it
select t.login('f2500000-0000-0000-0000-000000000002');
select t.check('the coach records a goal with an assist', t.rows($$insert into match_events (match_id, type, minute, side, player_id, assist_player_id) values ('f2560000-0000-0000-0000-000000000001', 'goal', 12, 'us', 'f2540000-0000-0000-0000-000000000001', 'f2540000-0000-0000-0000-000000000002')$$) = 1);
select app.finalize_match_stats('f2560000-0000-0000-0000-000000000001');
select t.check('the stats count the assist', (select assists from match_player_stats where match_id = 'f2560000-0000-0000-0000-000000000001' and player_id = 'f2540000-0000-0000-0000-000000000002') = 1);
select t.check('…and the recompute does not mark them as typed in', (select bool_and(edited_at is null) from match_player_stats where match_id = 'f2560000-0000-0000-0000-000000000001'));
select t.check('after the game the coach types in goals and assists for a player', t.rows($$insert into match_player_stats (match_id, player_id, goals, assists) values ('f2560000-0000-0000-0000-000000000002', 'f2540000-0000-0000-0000-000000000002', 1, 2)
  on conflict (match_id, player_id) do update set goals = excluded.goals, assists = excluded.assists$$) = 1);
select t.check('…marked as typed in', (select edited_at is not null from match_player_stats where match_id = 'f2560000-0000-0000-0000-000000000002' and player_id = 'f2540000-0000-0000-0000-000000000002'));
select app.finalize_match_stats('f2560000-0000-0000-0000-000000000002');
select t.check('the typed-in numbers survive a recompute', (select goals || '/' || assists from match_player_stats where match_id = 'f2560000-0000-0000-0000-000000000002' and player_id = 'f2540000-0000-0000-0000-000000000002') = '1/2');
select t.check('assists cannot be negative', t.raises($$update match_player_stats set assists = -1 where match_id = 'f2560000-0000-0000-0000-000000000002'$$));
select t.login('f2500000-0000-0000-0000-000000000003');
select t.check('a player cannot type in stats', t.rows($$update match_player_stats set assists = 9 where player_id = 'f2540000-0000-0000-0000-000000000001'$$) = 0);
select t.anon();
select t.check('the website shows the season''s assists (1 + 2)', (select assists from public_squad where id = 'sc-fp2') = 3);
select t.check('games and goals stay Palloliitto''s', (select appearances || '/' || goals from public_squad where id = 'sc-fp2') = '12/5');
select t.check('a player not linked to the club has no assists', (select assists from public_squad where id = 'sc-fp3') is null);
rollback;
