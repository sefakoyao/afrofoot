-- 0089 Sponsors: admins only, checks, one main sponsor per year, visitors see active sponsors only.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('ff800000-0000-0000-0000-000000000001', 'sp-admin@example.test', '{"first_name":"Sp","last_name":"Admin"}'),
 ('ff800000-0000-0000-0000-000000000002', 'sp-coach@example.test', '{"first_name":"Sp","last_name":"Coach"}');
update profiles set role = 'club_admin', status = 'active' where id = 'ff800000-0000-0000-0000-000000000001';
update profiles set role = 'coach', status = 'active' where id = 'ff800000-0000-0000-0000-000000000002';

select t.login('ff800000-0000-0000-0000-000000000002');
select t.check('a coach cannot add sponsors', t.raises($$insert into sponsors (name) values ('Coach Oy')$$));

select t.login('ff800000-0000-0000-0000-000000000001');
insert into sponsors (id, name, tier, main_year, website_url) values
 ('ff810000-0000-0000-0000-000000000001', 'Main Co', 'main', 2026, 'https://example.com'),
 ('ff810000-0000-0000-0000-000000000002', 'Partner Co', 'partner', null, null),
 ('ff810000-0000-0000-0000-000000000003', 'Old Partner', 'partner', null, null);
update sponsors set active = false where id = 'ff810000-0000-0000-0000-000000000003';
select t.check('an admin adds and deactivates sponsors', (select count(*) from sponsors where id::text like 'ff810000%') = 3);
select t.check('one active main sponsor per year', t.raises($$insert into sponsors (name, tier, main_year) values ('Second Main', 'main', 2026)$$));
insert into sponsors (id, name, tier, main_year) values ('ff810000-0000-0000-0000-000000000004', 'Next Main', 'main', 2027);
select t.check('another year may have another main sponsor', exists (select 1 from sponsors where id = 'ff810000-0000-0000-0000-000000000004'));
select t.check('only a main sponsor has a main year', t.raises($$update sponsors set main_year = 2025 where id = 'ff810000-0000-0000-0000-000000000002'$$));
select t.check('the year must be sensible', t.raises($$update sponsors set main_year = 1800 where id = 'ff810000-0000-0000-0000-000000000001'$$));
select t.check('logos live under sponsors/<id>/', t.raises($$update sponsors set logo_path = 'posters/x.png' where id = 'ff810000-0000-0000-0000-000000000001'$$));
select t.check('the website link must be https', t.raises($$update sponsors set website_url = 'http://example.com' where id = 'ff810000-0000-0000-0000-000000000001'$$));
select t.check('the name has 2 to 120 characters', t.raises($$update sponsors set name = 'x' where id = 'ff810000-0000-0000-0000-000000000001'$$));

select t.anon();
select t.check('visitors see active sponsors', (select count(*) from sponsors where id::text like 'ff810000%') = 3);
select t.check('inactive sponsors stay hidden', not exists (select 1 from sponsors where id = 'ff810000-0000-0000-0000-000000000003'));
select t.check('visitors cannot add sponsors', t.raises($$insert into sponsors (name) values ('Anon Oy')$$));
rollback;
