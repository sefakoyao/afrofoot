-- 0173 Goalkeeper numbers 1 and 16: only goalkeepers can ask for them; staff can give any number.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('fe000000-0000-0000-0000-000000000001', 'sn-admin@example.test', '{"first_name":"Sn","last_name":"Admin"}'),
 ('fe000000-0000-0000-0000-000000000002', 'sn-coach@example.test', '{"first_name":"Sn","last_name":"Coach"}'),
 ('fe000000-0000-0000-0000-000000000003', 'sn-p1@example.test', '{"first_name":"Kwesi","last_name":"One"}'),
 ('fe000000-0000-0000-0000-000000000004', 'sn-p2@example.test', '{"first_name":"Efua","last_name":"Two"}'),
 ('fe000000-0000-0000-0000-000000000005', 'sn-out@example.test', '{"first_name":"Other","last_name":"Team"}');
update profiles set role = 'club_admin', status = 'active' where id = 'fe000000-0000-0000-0000-000000000001';
update profiles set role = 'coach', status = 'active' where id = 'fe000000-0000-0000-0000-000000000002';
update profiles set role = 'player', status = 'active' where id in ('fe000000-0000-0000-0000-000000000003', 'fe000000-0000-0000-0000-000000000004', 'fe000000-0000-0000-0000-000000000005');
insert into seasons (id, name, starts_on, ends_on) values ('fe200000-0000-0000-0000-000000000001', 'Sn season', '2031-03-01', '2031-10-31');
insert into teams (id, name, slug) values ('fe300000-0000-0000-0000-000000000001', 'Sn A', 'sn-a'), ('fe300000-0000-0000-0000-000000000002', 'Sn B', 'sn-b');
insert into team_seasons (id, team_id, season_id) values ('fe400000-0000-0000-0000-000000000001', 'fe300000-0000-0000-0000-000000000001', 'fe200000-0000-0000-0000-000000000001'),
 ('fe400000-0000-0000-0000-000000000002', 'fe300000-0000-0000-0000-000000000002', 'fe200000-0000-0000-0000-000000000001');
insert into players (id, profile_id, first_name, last_name) values
 ('fe500000-0000-0000-0000-000000000003', 'fe000000-0000-0000-0000-000000000003', 'Kwesi', 'One'),
 ('fe500000-0000-0000-0000-000000000004', 'fe000000-0000-0000-0000-000000000004', 'Efua', 'Two'),
 ('fe500000-0000-0000-0000-000000000005', 'fe000000-0000-0000-0000-000000000005', 'Other', 'Team');
insert into team_players (team_season_id, player_id, jersey_number) values
 ('fe400000-0000-0000-0000-000000000001', 'fe500000-0000-0000-0000-000000000003', null), ('fe400000-0000-0000-0000-000000000001', 'fe500000-0000-0000-0000-000000000004', 7),
 ('fe400000-0000-0000-0000-000000000002', 'fe500000-0000-0000-0000-000000000005', null);
insert into staff_members (id, profile_id, first_name, last_name, type) values ('fe600000-0000-0000-0000-000000000002', 'fe000000-0000-0000-0000-000000000002', 'Sn', 'Coach', 'head_coach');
insert into team_staff (team_season_id, staff_id) values ('fe400000-0000-0000-0000-000000000001', 'fe600000-0000-0000-0000-000000000002');
-- 0079: asking for a number needs a signed contract and the current code of conduct; these players have both
alter table player_contracts disable trigger user;
insert into player_contracts (player_id, title, years, starts_on, ends_on, body, status, sent_at, body_sha256, player_signed_at, player_signed_name, club_signed_at, club_signed_name)
select id, 'Paperwork', 1, current_date - 10, current_date + 300, repeat('Agreement text. ', 5), 'active', now(), repeat('0', 64), now(), first_name || ' ' || last_name, now(), 'Club' from players where id in (select id from players where id::text like 'fe5%');
alter table player_contracts enable trigger user;
insert into conduct_consents (version_id, profile_id) select v.id, p.profile_id from conduct_versions v cross join players p where v.is_current and p.id in (select id from players where id::text like 'fe5%') on conflict do nothing;

update players set position = 'forward' where id = 'fe500000-0000-0000-0000-000000000003';
update players set position = 'goalkeeper' where id = 'fe500000-0000-0000-0000-000000000004';
select t.login('fe000000-0000-0000-0000-000000000003');
select t.check('a forward cannot ask for 1', t.raises($$select request_shirt_number('fe400000-0000-0000-0000-000000000001', 1)$$));
select t.check('…nor 16', t.raises($$select request_shirt_number('fe400000-0000-0000-0000-000000000001', 16)$$));
select t.check('…but can ask for 17', not t.raises($$select request_shirt_number('fe400000-0000-0000-0000-000000000001', 17)$$));
select t.check('…a refused number leaves the open request alone', t.raises($$select request_shirt_number('fe400000-0000-0000-0000-000000000001', 16)$$) and (select string_agg(number || ':' || status, ',') from jersey_requests) = '17:pending');
select t.login('fe000000-0000-0000-0000-000000000004');
select t.check('a goalkeeper can ask for 1', not t.raises($$select request_shirt_number('fe400000-0000-0000-0000-000000000001', 1)$$));
select t.check('…and 16', not t.raises($$select request_shirt_number('fe400000-0000-0000-0000-000000000001', 16)$$));
select t.login('fe000000-0000-0000-0000-000000000001');
update players set position = null where id = 'fe500000-0000-0000-0000-000000000003';
select t.login('fe000000-0000-0000-0000-000000000003');
select t.check('no position on record: refused', t.raises($$select request_shirt_number('fe400000-0000-0000-0000-000000000001', 1)$$));
select t.login('fe000000-0000-0000-0000-000000000001');
update players set position = 'defender', secondary_position = 'goalkeeper' where id = 'fe500000-0000-0000-0000-000000000003';
select t.login('fe000000-0000-0000-0000-000000000003');
select t.check('second position goalkeeper: allowed', not t.raises($$select request_shirt_number('fe400000-0000-0000-0000-000000000001', 1)$$));
select t.login('fe000000-0000-0000-0000-000000000001');
update team_players set jersey_number = 16 where player_id = 'fe500000-0000-0000-0000-000000000003';
select t.check('an admin can still give 16 to anyone', (select jersey_number from team_players where player_id = 'fe500000-0000-0000-0000-000000000003') = 16);
rollback;
