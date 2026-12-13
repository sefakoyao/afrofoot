-- 0097 Media library: admins only, checks on path and kinds, player link, audit trail. Uses the t.* helpers of 10_rls.sql.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('fe000000-0000-0000-0000-000000000001', 'ml-admin@example.test', '{"first_name":"Ml","last_name":"Admin"}'),
 ('fe000000-0000-0000-0000-000000000002', 'ml-coach@example.test', '{"first_name":"Ml","last_name":"Coach"}'),
 ('fe000000-0000-0000-0000-000000000003', 'ml-player@example.test', '{"first_name":"Ml","last_name":"Player"}');
update profiles set role = 'club_admin', status = 'active' where id = 'fe000000-0000-0000-0000-000000000001';
update profiles set role = 'coach', status = 'active' where id = 'fe000000-0000-0000-0000-000000000002';
update profiles set status = 'active' where id = 'fe000000-0000-0000-0000-000000000003';
delete from players where profile_id::text like 'fe000000%';
insert into players (id, profile_id, first_name, last_name) values ('fe500000-0000-0000-0000-000000000003', 'fe000000-0000-0000-0000-000000000003', 'Ml', 'Player');

select t.login('fe000000-0000-0000-0000-000000000002');
select t.check('a coach cannot add pictures', t.raises($$insert into media_items (path, kinds) values ('media/fe100000-0000-0000-0000-000000000009.jpg', '{welcome}')$$));
select t.login('fe000000-0000-0000-0000-000000000003');
select t.check('a player cannot add pictures', t.raises($$insert into media_items (path, kinds) values ('media/fe100000-0000-0000-0000-000000000009.jpg', '{welcome}')$$));
select t.check('a player cannot see the library', (select count(*) from media_items) = 0);

select t.login('fe000000-0000-0000-0000-000000000001');
insert into media_items (id, path, title, kinds, player_id) values
 ('fe100000-0000-0000-0000-000000000001', 'media/fe100000-0000-0000-0000-000000000001.jpg', 'Kofi in yellow', '{welcome,extension}', 'fe500000-0000-0000-0000-000000000003'),
 ('fe100000-0000-0000-0000-000000000002', 'media/fe100000-0000-0000-0000-000000000002.png', null, '{tryout}', null);
select t.check('an admin adds pictures', (select count(*) from media_items where id::text like 'fe100000%') = 2);
select t.check('pictures by kind', (select count(*) from media_items where id::text like 'fe100000%' and 'extension' = any(kinds)) = 1);
update media_items set kinds = '{welcome,extension,farewell,tryout}' where id = 'fe100000-0000-0000-0000-000000000002';
select t.check('an admin changes the kinds', (select cardinality(kinds) from media_items where id = 'fe100000-0000-0000-0000-000000000002') = 4);
select t.check('unknown kinds are refused', t.raises($$update media_items set kinds = '{matchday}' where id = 'fe100000-0000-0000-0000-000000000002'$$));
select t.check('files live under media/ (or the earlier poster uploads)', t.raises($$insert into media_items (path) values ('sponsors/x.png')$$)
  and t.raises($$insert into media_items (path) values ('media/../x.jpg')$$) and t.raises($$insert into media_items (path) values ('media/fe100000-0000-0000-0000-000000000003.gif')$$));
insert into media_items (path, kinds) values ('posters/player/abc-123.jpg', '{farewell}');
select t.check('earlier poster uploads can be listed', exists (select 1 from media_items where path = 'posters/player/abc-123.jpg'));
select t.check('one row per file', t.raises($$insert into media_items (path) values ('media/fe100000-0000-0000-0000-000000000001.jpg')$$));
select t.check('the title is at most 80 characters', t.raises($$update media_items set title = repeat('x', 81) where id = 'fe100000-0000-0000-0000-000000000001'$$));
delete from media_items where id = 'fe100000-0000-0000-0000-000000000002';
select t.check('an admin removes pictures', not exists (select 1 from media_items where id = 'fe100000-0000-0000-0000-000000000002'));

select t.admin();
delete from players where id = 'fe500000-0000-0000-0000-000000000003';
select t.check('a removed player leaves the picture', (select player_id from media_items where id = 'fe100000-0000-0000-0000-000000000001') is null);
select t.check('the changes are in the audit trail', (select count(*) from audit_log where table_name = 'media_items' and coalesce(new_data, old_data) ->> 'path' like 'media/fe100000%') >= 4);
select t.anon();
select t.check('visitors cannot read the library', t.raises($$select count(*) from media_items$$));
rollback;
