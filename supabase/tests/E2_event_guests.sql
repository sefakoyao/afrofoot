-- 0077 Guests at trainings and games; staff sign players in and out for them.
begin;
create or replace function t.service() returns void language plpgsql as $$ begin execute 'reset role'; perform set_config('request.jwt.claim.sub', '', true); end $$;
insert into auth.users (id, email, raw_user_meta_data) values
 ('feb00000-0000-0000-0000-000000000001', 'eg-admin@example.test', '{"first_name":"Eg","last_name":"Admin"}'),
 ('feb00000-0000-0000-0000-000000000002', 'eg-coach@example.test', '{"first_name":"Eg","last_name":"Coach"}'),
 ('feb00000-0000-0000-0000-000000000003', 'eg-other@example.test', '{"first_name":"Eg","last_name":"Other"}'),
 ('feb00000-0000-0000-0000-000000000004', 'eg-player@example.test', '{"first_name":"Eg","last_name":"Player"}');
update profiles set role = 'club_admin', status = 'active' where id = 'feb00000-0000-0000-0000-000000000001';
update profiles set role = 'coach', status = 'active' where id in ('feb00000-0000-0000-0000-000000000002', 'feb00000-0000-0000-0000-000000000003');
update profiles set role = 'player', status = 'active' where id = 'feb00000-0000-0000-0000-000000000004';
insert into seasons (id, name, starts_on, ends_on) values ('feb10000-0000-0000-0000-000000000001', 'Eg season', current_date - 30, current_date + 300);
insert into teams (id, name, slug) values ('feb20000-0000-0000-0000-000000000001', 'Eg A', 'eg-a'), ('feb20000-0000-0000-0000-000000000002', 'Eg B', 'eg-b');
insert into team_seasons (id, team_id, season_id) values ('feb30000-0000-0000-0000-000000000001', 'feb20000-0000-0000-0000-000000000001', 'feb10000-0000-0000-0000-000000000001'),
 ('feb30000-0000-0000-0000-000000000002', 'feb20000-0000-0000-0000-000000000002', 'feb10000-0000-0000-0000-000000000001');
insert into staff_members (id, profile_id, first_name, last_name, type) values ('feb40000-0000-0000-0000-000000000002', 'feb00000-0000-0000-0000-000000000002', 'Eg', 'Coach', 'head_coach'),
 ('feb40000-0000-0000-0000-000000000003', 'feb00000-0000-0000-0000-000000000003', 'Eg', 'Other', 'head_coach');
insert into team_staff (team_season_id, staff_id) values ('feb30000-0000-0000-0000-000000000001', 'feb40000-0000-0000-0000-000000000002'), ('feb30000-0000-0000-0000-000000000002', 'feb40000-0000-0000-0000-000000000003');
insert into players (id, profile_id, first_name, last_name, position) values ('feb50000-0000-0000-0000-000000000004', 'feb00000-0000-0000-0000-000000000004', 'Eg', 'Player', 'defender');
insert into training_sessions (id, team_season_id, title, starts_at, ends_at) values
 ('feb60000-0000-0000-0000-000000000001', 'feb30000-0000-0000-0000-000000000001', 'Eg training', now() + interval '2 days', now() + interval '2 days 90 minutes'),
 ('feb60000-0000-0000-0000-000000000002', 'feb30000-0000-0000-0000-000000000001', 'Eg started', now() - interval '10 minutes', now() + interval '80 minutes');
insert into matches (id, team_season_id, opponent, kickoff_at, event_type) values ('feb70000-0000-0000-0000-000000000001', 'feb30000-0000-0000-0000-000000000001', 'Eg Rovers', now() + interval '5 days', 'friendly');
insert into tryout_requests (id, phone, position, first_name, last_name, date_of_birth, email) values ('feb80000-0000-0000-0000-000000000001', '+358401119999', 'forward', 'Eg', 'Tryout', '2000-02-02', 'eg-tryout@example.test');

-- the team's coach adds guests
select t.login('feb00000-0000-0000-0000-000000000002');
select t.check('a coach adds a try-out applicant to a training', t.rows($$insert into event_guests (session_id, tryout_id, name) values ('feb60000-0000-0000-0000-000000000001', 'feb80000-0000-0000-0000-000000000001', 'Eg Tryout')$$) = 1);
select t.check('…signed in by default, added by them', (select availability::text = 'yes' and added_by = auth.uid() from event_guests where tryout_id = 'feb80000-0000-0000-0000-000000000001'));
select t.check('…only once per event', t.raises($$insert into event_guests (session_id, tryout_id, name) values ('feb60000-0000-0000-0000-000000000001', 'feb80000-0000-0000-0000-000000000001', 'Eg Tryout')$$));
select t.check('a walk-in by name to a game', t.rows($$insert into event_guests (match_id, name) values ('feb70000-0000-0000-0000-000000000001', 'Walk In')$$) = 1);
select t.check('a name is needed', t.raises($$insert into event_guests (match_id, name) values ('feb70000-0000-0000-0000-000000000001', ' ')$$));
select t.check('a guest belongs to one event', t.raises($$insert into event_guests (session_id, match_id, name) values ('feb60000-0000-0000-0000-000000000001', 'feb70000-0000-0000-0000-000000000001', 'Both Ways')$$));
select t.check('the coach marks the guest present', t.rows($$update event_guests set attendance = 'present' where tryout_id = 'feb80000-0000-0000-0000-000000000001'$$) = 1);
-- the coach answers for a player, also after the start
select t.check('the coach signs a player in for them', t.rows($$insert into session_attendance (session_id, player_id, availability) values ('feb60000-0000-0000-0000-000000000002', 'feb50000-0000-0000-0000-000000000004', 'yes')$$) = 1);

select t.login('feb00000-0000-0000-0000-000000000003');
select t.check('another team''s coach sees no guests', (select count(*) from event_guests) = 0);
select t.check('…and cannot add one', t.raises($$insert into event_guests (session_id, name) values ('feb60000-0000-0000-0000-000000000001', 'Sneaky')$$));

select t.login('feb00000-0000-0000-0000-000000000004');
select t.check('a player sees no guests', (select count(*) from event_guests) = 0);
select t.check('a player cannot add a guest', t.raises($$insert into event_guests (session_id, name) values ('feb60000-0000-0000-0000-000000000001', 'Friend')$$));
select t.check('a player cannot change their reply after the start (unchanged rule)', t.raises($$update session_attendance set availability = 'no' where session_id = 'feb60000-0000-0000-0000-000000000002'$$));

select t.login('feb00000-0000-0000-0000-000000000001');
select t.check('an admin sees every guest', (select count(*) from event_guests) = 2);
select t.check('an admin signs the player out after the start', t.rows($$update session_attendance set availability = 'no' where session_id = 'feb60000-0000-0000-0000-000000000002' and player_id = 'feb50000-0000-0000-0000-000000000004'$$) = 1);
select t.check('an admin removes a guest', t.rows($$delete from event_guests where name = 'Walk In'$$) = 1);
select t.check('guests are audited (without their names)', exists (select 1 from audit_log where table_name = 'event_guests'));
select t.anon();
select t.check('visitors see nothing', t.raises($$select count(*) from event_guests$$));
rollback;
