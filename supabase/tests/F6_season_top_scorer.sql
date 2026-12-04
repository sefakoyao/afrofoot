-- 0090 Top scorer of the season (view public_season_top_scorers). Uses the t.* helpers of 10_rls.sql.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('fe000000-0000-0000-0000-000000000001', 'ss-admin@example.test', '{"first_name":"Ss","last_name":"Admin"}'),
 ('fe000000-0000-0000-0000-000000000003', 'ss-one@example.test', '{"first_name":"Ss","last_name":"One"}');
update profiles set role = 'club_admin', status = 'active' where id = 'fe000000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id = 'fe000000-0000-0000-0000-000000000003';
insert into players (id, profile_id, first_name, last_name, status) values ('fe500000-0000-0000-0000-000000000003', 'fe000000-0000-0000-0000-000000000003', 'Ss', 'One', 'active');
-- other test files may leave club teams behind: this file's numbers are only about its own players
update federation_teams set is_club = false;
insert into federation_teams (external_id, name, is_club) values ('7900001', 'Ss Club', true), ('7900002', 'Ss Rivals', false)
  on conflict (external_id) do update set is_club = excluded.is_club;
insert into federation_competitions (external_id, name, category, season, kind) values
 ('ss25/M5/6', 'Ss 2025', 'Miesten Vitonen', 2025, 'league'), ('ss26/M4/4', 'Ss 2026', 'Miesten Nelonen', 2026, 'league'),
 ('sscup26/MSC/1', 'Ss Cup 2026', 'Suomen Cup', 2026, 'cup'), ('ssfr26/H/1', 'Ss Friendlies', 'Harjoitus', 2026, 'friendly'),
 ('ss27/M4/4', 'Ss 2027', 'Miesten Nelonen', 2027, 'league');
insert into federation_players (external_id, team_external_id, display_name, on_roster, player_id) values
 ('7801', '7900001', 'Ss Striker', true, 'fe500000-0000-0000-0000-000000000003'),
 ('7802', '7900001', 'Ss Old Legend', false, null),
 ('7803', '7900001', 'Ss Winger', true, null),
 ('7804', '7900001', 'Ss Left Back', false, null),
 ('7805', '7900001', 'Ss Friendly Hero', true, null),
 ('7899', '7900002', 'Ss Rival', true, null);
insert into federation_player_stats (player_external_id, competition_external_id, appearances, goals) values
 ('7802', 'ss25/M5/6', 20, 30),                                         -- the all-time record, last season
 ('7801', 'ss26/M4/4', 18, 7), ('7801', 'sscup26/MSC/1', 2, 2),          -- 9 this season, league and cup
 ('7803', 'ss26/M4/4', 20, 9),                                           -- 9: level with the striker
 ('7804', 'ss26/M4/4', 12, 5),                                           -- 5, has left the club since
 ('7805', 'ssfr26/H/1', 5, 40), ('7805', 'ss26/M4/4', 3, 1),             -- friendlies do not count: 1, fourth
 ('7899', 'ss26/M4/4', 20, 50),                                          -- another club's player
 ('7801', 'ss27/M4/4', 1, 0);                                            -- next season started, nobody has scored yet

select t.anon();
select t.check('season: the latest season with a goal, not one without goals yet', (select bool_and(season = 2026) from public_season_top_scorers));
select t.check('the season''s top three, league and cup together, levels share the rank',
  (select string_agg(rank || ':' || display_name || ':' || goals, ',' order by rank, appearances, display_name) from public_season_top_scorers)
  = '1:Ss Striker:9,1:Ss Winger:9,3:Ss Left Back:5');
select t.check('a player who has left still counts, flagged', (select not current_player from public_season_top_scorers where display_name = 'Ss Left Back'));
select t.check('the view shows no ids, birth or nationality', not exists (select 1 from information_schema.columns where table_name = 'public_season_top_scorers'
  and column_name in ('external_id', 'player_external_id', 'player_id', 'id', 'date_of_birth', 'birthyear', 'nationality')));
select t.login('fe000000-0000-0000-0000-000000000003');
select t.check('a player removes themselves from the website', t.rows($$update players set website_hidden = true where profile_id = 'fe000000-0000-0000-0000-000000000003'$$) = 1);
select t.anon();
select t.check('then they are not listed', (select string_agg(display_name, ',' order by rank, display_name) from public_season_top_scorers) = 'Ss Winger,Ss Left Back,Ss Friendly Hero');
select t.login('fe000000-0000-0000-0000-000000000001');
select t.check('an admin hides a player', t.rows($$update federation_players set hidden = true where external_id = '7803'$$) = 1);
select t.anon();
select t.check('a hidden player is not listed', not exists (select 1 from public_season_top_scorers where display_name = 'Ss Winger'));
select t.admin();
update federation_competitions set show_publicly = false where external_id in ('ss26/M4/4', 'sscup26/MSC/1');
select t.anon();
select t.check('competitions hidden by the club: the season falls back to the last public one', (select string_agg(season || ':' || display_name || ':' || goals, ',') from public_season_top_scorers) = '2025:Ss Old Legend:30');
select t.admin();
select t.check('release 0.98.1 present', exists (select 1 from app_releases where version = '0.98.1'));
rollback;
