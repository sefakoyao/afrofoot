-- 0103 The pass photo's framing: the player sets their own, within the limits; not someone else's; admins any.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('f2000000-0000-0000-0000-000000000001', 'pf-admin@example.test', '{"first_name":"Pf","last_name":"Admin"}'),
 ('f2000000-0000-0000-0000-000000000002', 'pf-player@example.test', '{"first_name":"Pf","last_name":"Player"}'),
 ('f2000000-0000-0000-0000-000000000003', 'pf-other@example.test', '{"first_name":"Pf","last_name":"Other"}');
update profiles set role = 'club_admin', status = 'active' where id = 'f2000000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id in ('f2000000-0000-0000-0000-000000000002', 'f2000000-0000-0000-0000-000000000003');
insert into players (profile_id, first_name, last_name) select x.id, 'Pf', 'Player' from (values ('f2000000-0000-0000-0000-000000000002'::uuid), ('f2000000-0000-0000-0000-000000000003'::uuid)) x(id)
  where not exists (select 1 from players where profile_id = x.id);
select t.login('f2000000-0000-0000-0000-000000000002');
select t.check('a player frames their own pass photo', t.rows($$update players set photo_zoom = 140, photo_x = 30, photo_y = 20, photo_opacity = 80, photo_vivid = 60, photo_tone = 'mono' where profile_id = auth.uid()$$) = 1);
select t.check('zoom stays within 100–200 %', t.raises($$update players set photo_zoom = 300 where profile_id = auth.uid()$$));
select t.check('opacity stays within 30–100 %', t.raises($$update players set photo_opacity = 5 where profile_id = auth.uid()$$));
select t.check('the position stays within 0–100 %', t.raises($$update players set photo_x = 120 where profile_id = auth.uid()$$));
select t.check('only the known tones', t.raises($$update players set photo_tone = 'sepia' where profile_id = auth.uid()$$));
select t.check('the player still cannot set their FA ID', t.raises($$update players set fa_id = '35318892' where profile_id = auth.uid()$$));
select t.check('another player''s framing is out of reach', t.rows($$update players set photo_zoom = 150 where profile_id = 'f2000000-0000-0000-0000-000000000003'$$) = 0);
select t.login('f2000000-0000-0000-0000-000000000001');
select t.check('an admin frames any player''s photo', t.rows($$update players set photo_zoom = 120, photo_tone = 'green' where profile_id = 'f2000000-0000-0000-0000-000000000003'$$) = 1);
select t.check('empty values go back to the defaults', t.rows($$update players set photo_zoom = null, photo_x = null, photo_y = null, photo_opacity = null, photo_vivid = null, photo_tone = null where profile_id = 'f2000000-0000-0000-0000-000000000003'$$) = 1);
select t.admin();
rollback;
