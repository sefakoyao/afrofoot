-- 0088 Club awards: admins only, checks, and the website sees public awards only.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('ff700000-0000-0000-0000-000000000001', 'aw-admin@example.test', '{"first_name":"Aw","last_name":"Admin"}'),
 ('ff700000-0000-0000-0000-000000000002', 'aw-coach@example.test', '{"first_name":"Aw","last_name":"Coach"}');
update profiles set role = 'club_admin', status = 'active' where id = 'ff700000-0000-0000-0000-000000000001';
update profiles set role = 'coach', status = 'active' where id = 'ff700000-0000-0000-0000-000000000002';

select t.login('ff700000-0000-0000-0000-000000000002');
select t.check('a coach cannot add awards', t.raises($$insert into club_awards (title, year) values ('Coach cup', 2025)$$));

select t.login('ff700000-0000-0000-0000-000000000001');
insert into club_awards (id, kind, title, awarded_by, year, featured, translations) values
 ('ff710000-0000-0000-0000-000000000001', 'club', 'Sports Achievement', 'FADA Awards', 2023, true, '{"fi":{"title":"Urheilusaavutus"}}'),
 ('ff710000-0000-0000-0000-000000000002', 'player', 'Golden Boot', null, 2025, false, '{}'),
 ('ff710000-0000-0000-0000-000000000003', 'player', 'Draft award', null, 2025, false, '{}');
update club_awards set is_public = false where id = 'ff710000-0000-0000-0000-000000000003';
select t.check('an admin adds and hides awards', (select count(*) from club_awards where id::text like 'ff710000%') = 3);
select t.check('the year must be sensible', t.raises($$insert into club_awards (title, year) values ('Old cup', 1800)$$));
select t.check('the kind is club, player or team', t.raises($$insert into club_awards (title, year, kind) values ('Odd', 2025, 'coach')$$));
select t.check('photos live under awards/<id>/', t.raises($$update club_awards set photo_path = 'posters/x.jpg' where id = 'ff710000-0000-0000-0000-000000000002'$$));
select t.check('translations only fi/fr', t.raises($$update club_awards set translations = '{"de":{"title":"x"}}' where id = 'ff710000-0000-0000-0000-000000000002'$$));

select t.anon();
select t.check('the website sees public awards', (select count(*) from public_awards where id::text like 'ff710000%') = 2);
select t.check('hidden awards stay hidden', not exists (select 1 from public_awards where id = 'ff710000-0000-0000-0000-000000000003'));
select t.check('visitors cannot read the table itself', t.raises($$select count(*) from club_awards$$));
rollback;
