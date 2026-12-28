-- 0154 Photos of places. Uses the t.* helpers of 10_rls.sql.
begin;
create or replace function t.service() returns void language plpgsql as $$ begin execute 'reset role'; perform set_config('request.jwt.claim.sub', '', true); end $$;
insert into auth.users (id, email, raw_user_meta_data) values
 ('3c100000-0000-0000-0000-000000000001', 'pp-admin@example.test', '{"first_name":"Pp","last_name":"Admin"}'),
 ('3c100000-0000-0000-0000-000000000002', 'pp-coach@example.test', '{"first_name":"Pp","last_name":"Coach"}');
update profiles set role = 'club_admin', status = 'active' where id = '3c100000-0000-0000-0000-000000000001';
update profiles set role = 'coach', status = 'active' where id = '3c100000-0000-0000-0000-000000000002';
insert into locations (id, name, city, kind) values ('3c200000-0000-0000-0000-000000000001', 'Pp Hall', 'Helsinki', 'hall');
insert into club_events (id, title, kind, starts_at, ends_at, public, status, location_id) values
 ('3c300000-0000-0000-0000-000000000001', 'Pp Party', 'social', now() + interval '3 days', now() + interval '3 days 2 hours', true, 'scheduled', '3c200000-0000-0000-0000-000000000001');
select t.login('3c100000-0000-0000-0000-000000000002');
select t.check('0154: a coach edits a place but not its photo', not t.raises($$update locations set parking = 'Free' where id = '3c200000-0000-0000-0000-000000000001'$$)
  and t.raises($$update locations set photo_path = 'places/3c200000-0000-0000-0000-000000000001/3c400000-0000-0000-0000-000000000001.jpg' where id = '3c200000-0000-0000-0000-000000000001'$$));
select t.login('3c100000-0000-0000-0000-000000000001');
select t.check('0154: only a file of this place', t.raises($$update locations set photo_path = 'places/other/x.jpg' where id = '3c200000-0000-0000-0000-000000000001'$$)
  and t.raises($$update locations set photo_path = 'https://example.test/x.jpg' where id = '3c200000-0000-0000-0000-000000000001'$$));
update locations set photo_path = 'places/3c200000-0000-0000-0000-000000000001/3c400000-0000-0000-0000-000000000001.jpg' where id = '3c200000-0000-0000-0000-000000000001';
select t.anon();
select t.check('0154: the calendar shows the kind and photo of the place', (select venue_kind = 'hall' and venue_photo like 'places/3c200000%.jpg' from public_schedule where id = '3c300000-0000-0000-0000-000000000001'));
select t.check('0154: visitors cannot read or change places', t.raises($$update locations set photo_path = null$$));
rollback;
