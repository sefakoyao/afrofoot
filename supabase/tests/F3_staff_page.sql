-- 0087 Staff page: admins edit staff, staff edit only their own texts/photo/contacts, the website sees public staff only.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('ff600000-0000-0000-0000-000000000001', 'sp-admin@example.test', '{"first_name":"Sp","last_name":"Admin"}'),
 ('ff600000-0000-0000-0000-000000000002', 'sp-coach@example.test', '{"first_name":"Sp","last_name":"Coach"}'),
 ('ff600000-0000-0000-0000-000000000003', 'sp-other@example.test', '{"first_name":"Sp","last_name":"Other"}');
update profiles set role = 'club_admin', status = 'active' where id = 'ff600000-0000-0000-0000-000000000001';
update profiles set role = 'coach', status = 'active' where id in ('ff600000-0000-0000-0000-000000000002', 'ff600000-0000-0000-0000-000000000003');

select t.login('ff600000-0000-0000-0000-000000000001');
insert into staff_members (id, profile_id, first_name, last_name, type, title, is_public, public_email, public_phone) values
 ('ff610000-0000-0000-0000-000000000001', 'ff600000-0000-0000-0000-000000000002', 'Sam', 'Coach', 'head_coach', 'Head coach', true, 'coach@example.test', '+358 40 123 4567'),
 ('ff610000-0000-0000-0000-000000000002', null, 'Hidden', 'Person', 'board', 'Treasurer', false, null, null);
select t.check('an admin adds staff', (select count(*) from staff_members where id::text like 'ff610000%') = 2);
select t.check('a public phone needs the country code', t.raises($$update staff_members set public_phone = '040 123 4567' where id = 'ff610000-0000-0000-0000-000000000002'$$));
select t.check('a public email must look like one', t.raises($$update staff_members set public_email = 'not-an-email' where id = 'ff610000-0000-0000-0000-000000000002'$$));
select t.check('photos live under staff/<id>/', t.raises($$update staff_members set photo_path = 'elsewhere/x.jpg' where id = 'ff610000-0000-0000-0000-000000000002'$$));

select t.login('ff600000-0000-0000-0000-000000000002');
update staff_members set bio = 'UEFA B licence.', title = 'Head coach, men', public_phone = '+358 50 000 0000',
  photo_path = 'staff/ff610000-0000-0000-0000-000000000001/0d3c1b6e-8f7e-4a3e-9d55-4b1f1a2b3c4d.jpg' where id = 'ff610000-0000-0000-0000-000000000001';
select t.check('a staff member updates their own description, title, photo and contact',
  (select bio = 'UEFA B licence.' and title = 'Head coach, men' and public_phone = '+358 50 000 0000' and photo_path like 'staff/%' from staff_members where id = 'ff610000-0000-0000-0000-000000000001'));
select t.check('but not their visibility', t.raises($$update staff_members set is_public = false where id = 'ff610000-0000-0000-0000-000000000001'$$));
select t.check('nor their name or role', t.raises($$update staff_members set last_name = 'Boss', type = 'board' where id = 'ff610000-0000-0000-0000-000000000001'$$));

select t.login('ff600000-0000-0000-0000-000000000003');
update staff_members set bio = 'hacked' where id = 'ff610000-0000-0000-0000-000000000001';
select t.admin();
select t.check('another coach cannot edit someone else''s profile', (select bio from staff_members where id = 'ff610000-0000-0000-0000-000000000001') = 'UEFA B licence.');

select t.admin(); select set_config('request.jwt.claim.sub', '', true);
update staff_members set sort_order = 5 where id = 'ff610000-0000-0000-0000-000000000001';
select t.check('maintenance without a signed-in user is not blocked', (select sort_order from staff_members where id = 'ff610000-0000-0000-0000-000000000001') = 5);

select t.anon();
select t.check('the website sees public staff with their public contacts',
  (select public_email = 'coach@example.test' and public_phone = '+358 50 000 0000' and display_name = 'Sam Coach' from public_staff where id = 'ff610000-0000-0000-0000-000000000001'));
select t.check('hidden staff are not on the website', not exists (select 1 from public_staff where id = 'ff610000-0000-0000-0000-000000000002'));
rollback;
