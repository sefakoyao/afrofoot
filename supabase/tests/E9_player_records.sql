-- 0084 Player records: admins archive or delete duplicates and test players; history is never lost.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('ff300000-0000-0000-0000-000000000001', 'pr-admin@example.test', '{"first_name":"Pr","last_name":"Admin"}'),
 ('ff300000-0000-0000-0000-000000000002', 'pr-coach@example.test', '{"first_name":"Pr","last_name":"Coach"}'),
 ('ff300000-0000-0000-0000-000000000003', 'pr-player@example.test', '{"first_name":"Kwame","last_name":"Recorded"}');
update profiles set role = 'club_admin', status = 'active' where id = 'ff300000-0000-0000-0000-000000000001';
update profiles set role = 'coach', status = 'active' where id = 'ff300000-0000-0000-0000-000000000002';
update profiles set role = 'player', status = 'active' where id = 'ff300000-0000-0000-0000-000000000003';
insert into seasons (id, name, starts_on, ends_on) values ('ff310000-0000-0000-0000-000000000001', 'Pr season', current_date - 30, current_date + 300);
insert into teams (id, name, slug) values ('ff320000-0000-0000-0000-000000000001', 'Pr A', 'pr-a');
insert into team_seasons (id, team_id, season_id) values ('ff330000-0000-0000-0000-000000000001', 'ff320000-0000-0000-0000-000000000001', 'ff310000-0000-0000-0000-000000000001');
insert into players (id, profile_id, first_name, last_name, status) values
 ('ff340000-0000-0000-0000-000000000001', null, 'Kwame', 'Recorded', 'active'),     -- duplicate without account, no history
 ('ff340000-0000-0000-0000-000000000002', null, 'Test', 'Player', 'active'),         -- no account, but has an invoice
 ('ff340000-0000-0000-0000-000000000003', 'ff300000-0000-0000-0000-000000000003', 'Kwame', 'Recorded', 'active')
 on conflict (profile_id) do update set status = excluded.status;
insert into team_players (team_season_id, player_id) values ('ff330000-0000-0000-0000-000000000001', 'ff340000-0000-0000-0000-000000000001'),
 ('ff330000-0000-0000-0000-000000000001', 'ff340000-0000-0000-0000-000000000002'), ('ff330000-0000-0000-0000-000000000001', 'ff340000-0000-0000-0000-000000000003');
insert into player_private (player_id, phone) values ('ff340000-0000-0000-0000-000000000001', '+358401112222');
insert into payments (player_id, amount_cents, method, status, due_on) values ('ff340000-0000-0000-0000-000000000002', 2000, 'invoice', 'pending', current_date + 9);

select t.login('ff300000-0000-0000-0000-000000000002');
select t.check('a coach cannot archive players', t.raises($$select archive_player('ff340000-0000-0000-0000-000000000002')$$));
select t.check('a coach cannot delete player records', t.raises($$select delete_player_record('ff340000-0000-0000-0000-000000000001')$$));
select t.check('a coach sees no deletable records', (select count(*) from deletable_players()) = 0);

select t.login('ff300000-0000-0000-0000-000000000001');
select t.check('deletable: only the record without account and without history', (select array_agg(x) from deletable_players() x where x::text like 'ff340000%') = array['ff340000-0000-0000-0000-000000000001'::uuid]);
select t.check('a record with history (an invoice) cannot be deleted', t.raises($$select delete_player_record('ff340000-0000-0000-0000-000000000002')$$));
select t.check('a record with an app account cannot be deleted here', t.raises($$select delete_player_record('ff340000-0000-0000-0000-000000000003')$$));
select t.check('the duplicate without history is deleted', not t.raises($$select delete_player_record('ff340000-0000-0000-0000-000000000001')$$));
select t.check('…with its team-list row and private details', not exists (select 1 from players where id = 'ff340000-0000-0000-0000-000000000001') and not exists (select 1 from team_players where player_id = 'ff340000-0000-0000-0000-000000000001') and not exists (select 1 from player_private where player_id = 'ff340000-0000-0000-0000-000000000001'));
select t.check('the test player is archived', not t.raises($$select archive_player('ff340000-0000-0000-0000-000000000002')$$));
select t.check('…off the team list, inactive', (select left_on is not null from team_players where player_id = 'ff340000-0000-0000-0000-000000000002') and (select status::text from players where id = 'ff340000-0000-0000-0000-000000000002') = 'inactive');
select t.check('…and its invoice is kept', (select count(*) from payments where player_id = 'ff340000-0000-0000-0000-000000000002') = 1);
select t.check('restore makes it active again', not t.raises($$select archive_player('ff340000-0000-0000-0000-000000000002', false)$$));
select t.check('…active', (select status::text from players where id = 'ff340000-0000-0000-0000-000000000002') = 'active');
rollback;
