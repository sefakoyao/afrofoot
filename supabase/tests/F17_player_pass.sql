-- 0100 Player pass. Uses the t.* helpers of 10_rls.sql.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('f1700000-0000-0000-0000-000000000001', 'pp-admin@example.test', '{"first_name":"Pia","last_name":"Admin"}'),
 ('f1700000-0000-0000-0000-000000000002', 'pp-player@example.test', '{"first_name":"Kofi","last_name":"Mensah"}'),
 ('f1700000-0000-0000-0000-000000000003', 'pp-other@example.test', '{"first_name":"Olli","last_name":"Other"}'),
 ('f1700000-0000-0000-0000-000000000004', 'pp-coach@example.test', '{"first_name":"Cora","last_name":"Coach"}');
update profiles set role = 'club_admin', status = 'active' where id = 'f1700000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id in ('f1700000-0000-0000-0000-000000000002', 'f1700000-0000-0000-0000-000000000003');
update profiles set role = 'coach', status = 'active' where id = 'f1700000-0000-0000-0000-000000000004';
insert into seasons (id, name, starts_on, ends_on, is_current) select 'f1710000-0000-0000-0000-000000000001', 'PP season', '2026-01-01', '2026-12-31', true
  where not exists (select 1 from seasons where is_current);
insert into teams (id, name, slug) values ('f1720000-0000-0000-0000-000000000001', 'PP Team', 'pp-team');
insert into team_seasons (id, team_id, season_id) select 'f1730000-0000-0000-0000-000000000001', 'f1720000-0000-0000-0000-000000000001', id from seasons where is_current;
insert into players (id, profile_id, first_name, last_name, position, nationality, joined_on) values
 ('f1740000-0000-0000-0000-000000000001', 'f1700000-0000-0000-0000-000000000002', 'Kofi', 'Mensah', 'midfielder', '{GH,FI}', '2024-03-01')
 on conflict (profile_id) do update set position = 'midfielder', nationality = '{GH,FI}', joined_on = '2024-03-01';
insert into players (id, first_name, last_name) values ('f1740000-0000-0000-0000-000000000002', 'No', 'Account');
insert into team_players (team_season_id, player_id, jersey_number) select 'f1730000-0000-0000-0000-000000000001', id, 10 from players where profile_id = 'f1700000-0000-0000-0000-000000000002';
update players set fa_id = '35318892' where profile_id = 'f1700000-0000-0000-0000-000000000002';
insert into federation_players (external_id, display_name, player_id) select '7771234', 'Kofi Mensah', id from players where profile_id = 'f1700000-0000-0000-0000-000000000002';
select set_config('pp.kofi', (select id::text from players where profile_id = 'f1700000-0000-0000-0000-000000000002'), true);

-- the player
select t.login('f1700000-0000-0000-0000-000000000002');
select t.check('a player sees their own pass', (select count(*) from public.player_pass()) = 1);
select t.check('the pass has the FA ID from TASO', (select fa_id from public.player_pass()) = '35318892');
select t.check('the pass has the shirt number and team', (select jersey_number = 10 and team_name = 'PP Team' from public.player_pass()));
select t.check('the pass has the season', (select season_name from public.player_pass()) is not null);
select t.check('the pass has the position', (select "position" from public.player_pass()) = 'midfielder');
select t.check('a player may ask for their own record by id', (select count(*) from public.player_pass(current_setting('pp.kofi')::uuid)) = 1);
select t.check('a player cannot see another player''s pass', t.raises($$select * from public.player_pass('f1740000-0000-0000-0000-000000000002')$$));
select t.check('a player still cannot read federation_players', (select count(*) from federation_players) = 0);
-- a player without a TASO link or a team
select t.login('f1700000-0000-0000-0000-000000000003');
select t.check('another player gets their own pass, without a TASO ID yet', (select count(*) from public.player_pass() where fa_id is null) = (select count(*) from public.player_pass()));
-- a coach (not an admin) sees no one else's pass
select t.login('f1700000-0000-0000-0000-000000000004');
select t.check('a coach cannot open a player''s pass', t.raises($$select * from public.player_pass(current_setting('pp.kofi')::uuid)$$));
select t.check('a coach without a player record gets an empty pass', (select count(*) from public.player_pass()) = 0);
-- the admin
select t.login('f1700000-0000-0000-0000-000000000001');
select t.check('an admin sees any player''s pass', (select fa_id from public.player_pass(current_setting('pp.kofi')::uuid)) = '35318892');
select t.check('an admin sees a record without an account', (select has_account from public.player_pass('f1740000-0000-0000-0000-000000000002')) = false);
-- visitors
select t.anon();
select t.check('visitors cannot call it', t.raises($$select * from public.player_pass()$$));
select t.admin();
rollback;

-- 0101 the FA ID on the player record
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('f1800000-0000-0000-0000-000000000001', 'fa-admin@example.test', '{"first_name":"Fa","last_name":"Admin"}'),
 ('f1800000-0000-0000-0000-000000000002', 'fa-player@example.test', '{"first_name":"Fa","last_name":"Player"}');
update profiles set role = 'club_admin', status = 'active' where id = 'f1800000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id = 'f1800000-0000-0000-0000-000000000002';
insert into players (profile_id, first_name, last_name) select 'f1800000-0000-0000-0000-000000000002', 'Fa', 'Player'
  where not exists (select 1 from players where profile_id = 'f1800000-0000-0000-0000-000000000002');
insert into players (id, first_name, last_name, fa_id) values ('f1840000-0000-0000-0000-000000000001', 'Other', 'Holder', '35103995');
select set_config('fa.player', (select id::text from players where profile_id = 'f1800000-0000-0000-0000-000000000002'), true);
select t.check('an FA ID has digits only', t.raises($$update players set fa_id = '35-31' where id = current_setting('fa.player')::uuid$$));
select t.check('an FA ID is not too short', t.raises($$update players set fa_id = '123' where id = current_setting('fa.player')::uuid$$));
select t.check('one record per FA ID', t.raises($$update players set fa_id = '35103995' where id = current_setting('fa.player')::uuid$$));
select t.login('f1800000-0000-0000-0000-000000000002');
select t.check('a player cannot set their own FA ID', t.raises($$update players set fa_id = '35318892' where profile_id = auth.uid()$$));
select t.check('a player still edits their own photo fields', t.rows($$update players set height_cm = 180 where profile_id = auth.uid()$$) = 1);
select t.login('f1800000-0000-0000-0000-000000000001');
select t.check('an admin sets a player''s FA ID', t.rows($$update players set fa_id = '35318892' where id = current_setting('fa.player')::uuid$$) = 1);
select t.login('f1800000-0000-0000-0000-000000000002');
select t.check('the player''s pass shows it', (select fa_id from public.player_pass()) = '35318892');
select t.admin();
select t.check('the change is in the audit trail', exists (select 1 from audit_log where table_name = 'players' and record_id = current_setting('fa.player')::uuid and new_data ? 'fa_id'));
rollback;
