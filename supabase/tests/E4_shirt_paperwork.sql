-- 0079 A player asks for a shirt number only after signing their contract and agreeing to the code of conduct.
begin;
create or replace function t.service() returns void language plpgsql as $$ begin execute 'reset role'; perform set_config('request.jwt.claim.sub', '', true); end $$;
insert into auth.users (id, email, raw_user_meta_data) values
 ('fed00000-0000-0000-0000-000000000001', 'sp-coach@example.test', '{"first_name":"Sp","last_name":"Coach"}'),
 ('fed00000-0000-0000-0000-000000000002', 'sp-player@example.test', '{"first_name":"Sp","last_name":"Player"}');
update profiles set role = 'coach', status = 'active' where id = 'fed00000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id = 'fed00000-0000-0000-0000-000000000002';
delete from site_settings where key = 'shirts';
insert into seasons (id, name, starts_on, ends_on) values ('fed10000-0000-0000-0000-000000000001', 'Sp season', current_date - 30, current_date + 300);
insert into teams (id, name, slug) values ('fed20000-0000-0000-0000-000000000001', 'Sp A', 'sp-a');
insert into team_seasons (id, team_id, season_id) values ('fed30000-0000-0000-0000-000000000001', 'fed20000-0000-0000-0000-000000000001', 'fed10000-0000-0000-0000-000000000001');
insert into players (id, profile_id, first_name, last_name, date_of_birth) values ('fed50000-0000-0000-0000-000000000002', 'fed00000-0000-0000-0000-000000000002', 'Sp', 'Player', '1999-01-01');
insert into team_players (team_season_id, player_id) values ('fed30000-0000-0000-0000-000000000001', 'fed50000-0000-0000-0000-000000000002');
insert into staff_members (id, profile_id, first_name, last_name, type) values ('fed40000-0000-0000-0000-000000000001', 'fed00000-0000-0000-0000-000000000001', 'Sp', 'Coach', 'head_coach');
insert into team_staff (team_season_id, staff_id) values ('fed30000-0000-0000-0000-000000000001', 'fed40000-0000-0000-0000-000000000001');
-- a current code of conduct
update conduct_versions set is_current = false where is_current;
insert into conduct_versions (id, version, title, body, is_current) values ('fed60000-0000-0000-0000-000000000001', 'sp-1', 'Sp code of conduct', 'Respect everyone on and off the pitch.', true);
-- a contract sent, not signed yet
insert into player_contracts (id, player_id, title, years, starts_on, ends_on, body) values
 ('fed70000-0000-0000-0000-000000000001', 'fed50000-0000-0000-0000-000000000002', 'Sp contract', 1, current_date, current_date + 300, repeat('Agreement text. ', 5));
update player_contracts set status = 'sent' where id = 'fed70000-0000-0000-0000-000000000001';

select t.login('fed00000-0000-0000-0000-000000000002');
select t.check('nothing done: both missing', my_shirt_paperwork() = array['contract', 'conduct']);
select t.check('…asking for a number is refused (contract first)', t.raises($$select request_shirt_number('fed30000-0000-0000-0000-000000000001', 10)$$));
select t.check('a sent contract is not enough', t.raises($$select request_shirt_number('fed30000-0000-0000-0000-000000000001', 10)$$) and 'contract' = any (my_shirt_paperwork()));
select sign_contract('fed70000-0000-0000-0000-000000000001', 'Sp Player');
select t.check('signed by the player: only the code of conduct is missing', my_shirt_paperwork() = array['conduct']);
select t.check('…still refused', t.raises($$select request_shirt_number('fed30000-0000-0000-0000-000000000001', 10)$$));
insert into conduct_consents (version_id, profile_id) values ('fed60000-0000-0000-0000-000000000001', 'fed00000-0000-0000-0000-000000000002');
select t.check('both done: nothing missing', my_shirt_paperwork() = '{}');
select t.check('…the request goes through', not t.raises($$select request_shirt_number('fed30000-0000-0000-0000-000000000001', 10)$$));
select t.check('…and is stored', (select count(*) from jersey_requests where player_id = 'fed50000-0000-0000-0000-000000000002' and status = 'pending') = 1);

-- a new code of conduct version asks again
select t.service();
update conduct_versions set is_current = false where id = 'fed60000-0000-0000-0000-000000000001';
insert into conduct_versions (id, version, title, body, is_current) values ('fed60000-0000-0000-0000-000000000002', 'sp-2', 'Sp code of conduct v2', 'Respect everyone on and off the pitch, always.', true);
select t.login('fed00000-0000-0000-0000-000000000002');
select t.check('a new code of conduct version: missing again', my_shirt_paperwork() = array['conduct']);
-- an ended contract does not count
select t.service();
alter table player_contracts disable trigger user;
update player_contracts set starts_on = current_date - 300, ends_on = current_date - 1 where id = 'fed70000-0000-0000-0000-000000000001';
alter table player_contracts enable trigger user;
select t.login('fed00000-0000-0000-0000-000000000002');
select t.check('an ended contract does not count', 'contract' = any (my_shirt_paperwork()));
rollback;
