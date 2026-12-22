-- 0110 Player cards: website pictures only with the player's agreement and only by admins; all-time numbers and
-- minutes on the website.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('f2600000-0000-0000-0000-000000000001', 'pc-admin@example.test', '{"first_name":"Pc","last_name":"Admin"}'),
 ('f2600000-0000-0000-0000-000000000002', 'pc-coach@example.test', '{"first_name":"Pc","last_name":"Coach"}');
update profiles set role = 'club_admin', status = 'active' where id = 'f2600000-0000-0000-0000-000000000001';
update profiles set role = 'coach', status = 'active' where id = 'f2600000-0000-0000-0000-000000000002';
insert into seasons (id, name, starts_on, ends_on) values ('f2610000-0000-0000-0000-000000000001', 'Pc 2026', '2026-01-01', '2026-12-31');
insert into teams (id, name, slug) values ('f2620000-0000-0000-0000-000000000001', 'Pc A', 'pc-a');
insert into team_seasons (id, team_id, season_id) values ('f2630000-0000-0000-0000-000000000001', 'f2620000-0000-0000-0000-000000000001', 'f2610000-0000-0000-0000-000000000001');
insert into players (id, first_name, last_name) values ('f2640000-0000-0000-0000-000000000001', 'Pc', 'Keeper'), ('f2640000-0000-0000-0000-000000000002', 'Pc', 'Partly');
insert into federation_teams (external_id, name, is_club) values ('990001', 'Pc Club', true), ('990002', 'Pc Rivals', false);
insert into federation_competitions (external_id, name, show_publicly, kind, season) values
 ('pc-l26', 'Pc League', true, 'league', 2026), ('pc-l25', 'Pc League', true, 'league', 2025), ('pc-cup', 'Pc Cup', true, 'cup', 2026), ('pc-fr', 'Pc Friendly', true, 'friendly', 2026);
insert into federation_players (external_id, team_external_id, display_name, shirt_number, position, player_id) values
 ('990011', '990001', 'Pc Keeper', 1, 'goalkeeper', 'f2640000-0000-0000-0000-000000000001'),
 ('990012', '990001', 'Pc Partly', 9, 'forward', 'f2640000-0000-0000-0000-000000000002'),
 ('990013', '990001', 'Pc Old', 3, 'defender', null), ('990014', '990001', 'Pc New', 4, null, null);
insert into federation_player_stats (player_external_id, competition_external_id, appearances, goals) values
 ('990011', 'pc-l26', 2, 0), ('990012', 'pc-l26', 2, 1), ('990012', 'pc-l25', 10, 4), ('990012', 'pc-cup', 1, 2), ('990012', 'pc-fr', 5, 5), ('990013', 'pc-l25', 6, 1);
insert into matches (id, team_season_id, opponent, kickoff_at, division) values
 ('f2660000-0000-0000-0000-000000000001', 'f2630000-0000-0000-0000-000000000001', 'Pc Rivals', '2026-05-10 15:00+03', 'M4'),
 ('f2660000-0000-0000-0000-000000000002', 'f2630000-0000-0000-0000-000000000001', 'Pc Others', '2026-06-10 15:00+03', 'M4');
insert into match_player_stats (match_id, player_id, minutes, clean_sheet) values
 ('f2660000-0000-0000-0000-000000000001', 'f2640000-0000-0000-0000-000000000001', 90, true), ('f2660000-0000-0000-0000-000000000002', 'f2640000-0000-0000-0000-000000000001', 70, false),
 ('f2660000-0000-0000-0000-000000000001', 'f2640000-0000-0000-0000-000000000002', 90, true), ('f2660000-0000-0000-0000-000000000002', 'f2640000-0000-0000-0000-000000000002', 0, false);

select t.login('f2600000-0000-0000-0000-000000000002');
select t.raises($$update federation_players set website_photo = 'squad/990011/f2670000-0000-0000-0000-000000000001.jpg', website_photo_agreed_at = now() where external_id = '990011'$$);
select t.admin();
select t.check('a coach cannot set a website picture', (select website_photo from federation_players where external_id = '990011') is null);
select t.login('f2600000-0000-0000-0000-000000000001');
select t.check('no picture without the player''s agreement', t.raises($$update federation_players set website_photo = 'squad/990011/f2670000-0000-0000-0000-000000000001.jpg' where external_id = '990011'$$));
select t.check('only pictures from the squad folder', t.raises($$update federation_players set website_photo = 'https://example.test/a.jpg', website_photo_agreed_at = now() where external_id = '990011'$$));
select t.check('an admin adds a picture the player agreed to', t.rows($$update federation_players set website_photo = 'squad/990011/f2670000-0000-0000-0000-000000000001.jpg', website_photo_agreed_at = now() where external_id = '990011'$$) = 1);
select t.anon();
select t.check('the picture is on the website', (select photo from public_squad where id = '990011') like 'squad/990011/%');
select t.check('yellow and red cards are not published with the squad', not exists (select 1 from information_schema.columns where table_name = 'public_squad' and column_name ~ 'yellow|red_card|booking'));
select t.check('others have none', (select photo from public_squad where id = '990012') is null);
select t.check('all-time: league and cup, no friendlies', (select all_games || '/' || all_goals from public_squad where id = '990012') = '13/7');
select t.check('minutes when every game is recorded', (select minutes from public_squad where id = '990011') = 160);
select t.check('…with the goalkeeper''s clean sheets', (select clean_sheets from public_squad where id = '990011') = 1);
select t.check('no minutes when the season is recorded in part', (select minutes from public_squad where id = '990012') is null);
select t.check('a new player is listed once, with no numbers', (select count(*) = 1 and bool_and(appearances is null and minutes is null and all_games is null) from public_squad where id = '990014'));
select t.admin();
update federation_players set hidden = true where external_id = '990011';
select t.anon();
select t.check('a hidden player''s card and picture are gone', not exists (select 1 from public_squad where id = '990011'));
rollback;
