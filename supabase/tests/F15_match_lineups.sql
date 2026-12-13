-- 0098 Club line-ups of Palloliitto games. Uses the t.* helpers of 10_rls.sql.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('f1500000-0000-0000-0000-000000000001', 'ln-admin@example.test', '{"first_name":"Ln","last_name":"Admin"}'),
 ('f1500000-0000-0000-0000-000000000002', 'ln-player@example.test', '{"first_name":"Ln","last_name":"Player"}'),
 ('f1500000-0000-0000-0000-000000000003', 'ln-coach@example.test', '{"first_name":"Ln","last_name":"Coach"}');
update profiles set role = 'club_admin', status = 'active' where id = 'f1500000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id = 'f1500000-0000-0000-0000-000000000002';
update profiles set role = 'coach', status = 'active' where id = 'f1500000-0000-0000-0000-000000000003';
select t.admin();
insert into federation_matches (external_id, competition_external_id, home_name, away_name, status, home_goals, away_goals)
values ('9915001', '1/2/3', 'Afro Foot', 'Rivals', 'played', 2, 0);

select t.login('f1500000-0000-0000-0000-000000000001');
select t.check('an admin (the sync) stores a line-up row', t.rows($$insert into federation_match_lineups (match_external_id, player_external_id, team_external_id, started, goalkeeper) values ('9915001', '901', '35118195', true, true)$$) = 1);
select t.check('a player id that is not a number is refused', t.raises($$insert into federation_match_lineups (match_external_id, player_external_id, team_external_id) values ('9915001', 'abc', '35118195')$$));
select t.check('a team id that is not a number is refused', t.raises($$insert into federation_match_lineups (match_external_id, player_external_id, team_external_id) values ('9915001', '902', '35118195; drop')$$));
select t.check('the same player twice in one game is refused', t.raises($$insert into federation_match_lineups (match_external_id, player_external_id, team_external_id) values ('9915001', '901', '35118195')$$));
select t.check('a line-up for an unknown game is refused', t.raises($$insert into federation_match_lineups (match_external_id, player_external_id, team_external_id) values ('9915999', '903', '35118195')$$));

select t.login('f1500000-0000-0000-0000-000000000003');
select t.check('a coach reads the line-ups', (select count(*) from federation_match_lineups where match_external_id = '9915001') = 1);
select t.check('a coach cannot change them', t.rows($$update federation_match_lineups set started = false where match_external_id = '9915001'$$) = 0);
select t.login('f1500000-0000-0000-0000-000000000002');
select t.check('a player sees no line-ups', (select count(*) from federation_match_lineups where match_external_id = '9915001') = 0);
select t.check('a player cannot add one', t.raises($$insert into federation_match_lineups (match_external_id, player_external_id, team_external_id) values ('9915001', '904', '35118195')$$));
select t.anon();
select t.check('anon cannot read line-ups', t.raises($$select count(*) from federation_match_lineups$$));
select t.admin();
delete from federation_matches where external_id = '9915001';
select t.check('deleting the game deletes its line-up', (select count(*) from federation_match_lineups where match_external_id = '9915001') = 0);
rollback;
