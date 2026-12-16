-- 0104 Veo live streams of club games: admins and coaches set them; the website reads the link of public club games only.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('f2100000-0000-0000-0000-000000000001', 'ls-admin@example.test', '{"first_name":"Ls","last_name":"Admin"}'),
 ('f2100000-0000-0000-0000-000000000002', 'ls-coach@example.test', '{"first_name":"Ls","last_name":"Coach"}'),
 ('f2100000-0000-0000-0000-000000000003', 'ls-player@example.test', '{"first_name":"Ls","last_name":"Player"}');
update profiles set role = 'club_admin', status = 'active' where id = 'f2100000-0000-0000-0000-000000000001';
update profiles set role = 'coach', status = 'active' where id = 'f2100000-0000-0000-0000-000000000002';
update profiles set role = 'player', status = 'active' where id = 'f2100000-0000-0000-0000-000000000003';
insert into federation_competitions (external_id, name, show_publicly) values ('ls-c1', 'LS League', true), ('ls-c2', 'LS Hidden', false);
insert into federation_teams (external_id, name, is_club) values ('ls-club', 'Afro Foot Club', true), ('ls-other', 'Other FC', false), ('ls-third', 'Third FC', false)
  on conflict (external_id) do nothing;
insert into federation_matches (external_id, competition_external_id, home_external_id, away_external_id, home_name, away_name, kickoff_at) values
 ('ls-m1', 'ls-c1', 'ls-club', 'ls-other', 'Afro Foot Club', 'Other FC', now() + interval '1 hour'),
 ('ls-m2', 'ls-c2', 'ls-club', 'ls-other', 'Afro Foot Club', 'Other FC', now() + interval '2 hours'),
 ('ls-m3', 'ls-c1', 'ls-other', 'ls-third', 'Other FC', 'Third FC', now() + interval '3 hours');

select t.login('f2100000-0000-0000-0000-000000000003');
select t.check('a player cannot add a stream', t.raises($$insert into match_streams (match_external_id, url) values ('ls-m1', 'https://app.veo.co/matches/abc/')$$));
select t.login('f2100000-0000-0000-0000-000000000002');
select t.check('a coach adds the Veo link of a club game', t.rows($$insert into match_streams (match_external_id, url) values ('ls-m1', 'https://app.veo.co/matches/20270116-afro-foot-other/')$$) = 1);
select t.check('only Veo addresses', t.raises($$insert into match_streams (match_external_id, url) values ('ls-m2', 'https://evil.example.com/veo.co/x')$$));
select t.check('only https', t.raises($$insert into match_streams (match_external_id, url) values ('ls-m2', 'http://app.veo.co/matches/x/')$$));
select t.check('no quotes or tags in the link', t.raises($$insert into match_streams (match_external_id, url) values ('ls-m2', 'https://app.veo.co/x"onload=alert(1)')$$));
select t.check('one stream per game', t.raises($$insert into match_streams (match_external_id, url) values ('ls-m1', 'https://app.veo.co/matches/other/')$$));
select t.check('the coach changes it', t.rows($$update match_streams set url = 'https://app.veo.co/embed/matches/20270116-afro-foot-other/' where match_external_id = 'ls-m1'$$) = 1);
select t.login('f2100000-0000-0000-0000-000000000001');
select t.check('an admin adds a hidden-league game and an other-clubs game', t.rows($$insert into match_streams (match_external_id, url) values ('ls-m2', 'https://app.veo.co/matches/x/'), ('ls-m3', 'https://app.veo.co/matches/y/')$$) = 2);
select t.anon();
select t.check('visitors see the club game''s stream', (select url from public_match_streams where match_external_id = 'ls-m1') = 'https://app.veo.co/embed/matches/20270116-afro-foot-other/');
select t.check('not the stream of a competition hidden from the website', not exists (select 1 from public_match_streams where match_external_id = 'ls-m2'));
select t.check('not the stream of a game without the club', not exists (select 1 from public_match_streams where match_external_id = 'ls-m3'));
select t.check('visitors cannot read the table itself', t.raises($$select count(*) from match_streams$$));
select t.check('the view shows no one who added it', not exists (select 1 from information_schema.columns where table_name = 'public_match_streams' and column_name = 'added_by'));
select t.login('f2100000-0000-0000-0000-000000000002');
select t.check('the coach removes it', t.rows($$delete from match_streams where match_external_id = 'ls-m1'$$) = 1);
select t.admin();
select t.check('changes are in the audit trail', (select count(*) from audit_log where table_name = 'match_streams' and coalesce(new_data, old_data) ->> 'match_external_id' = 'ls-m1') >= 3);
delete from federation_matches where external_id = 'ls-m2';
select t.check('a game removed from the results service takes its stream with it', not exists (select 1 from match_streams where match_external_id = 'ls-m2'));
rollback;
