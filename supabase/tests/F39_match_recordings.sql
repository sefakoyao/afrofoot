-- 0149 The live video of a club game is kept as its recording. Uses the t.* helpers of 10_rls.sql.
begin;
create or replace function t.service() returns void language plpgsql as $$ begin execute 'reset role'; perform set_config('request.jwt.claim.sub', '', true); end $$;
insert into auth.users (id, email, raw_user_meta_data) values
 ('39100000-0000-0000-0000-000000000001', 'mr-admin@example.test', '{"first_name":"Mr","last_name":"Admin"}'),
 ('39100000-0000-0000-0000-000000000002', 'mr-player@example.test', '{"first_name":"Mr","last_name":"Player"}');
update profiles set role = 'club_admin', status = 'active' where id = '39100000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id = '39100000-0000-0000-0000-000000000002';
delete from federation_matches where kickoff_at between now() - interval '4 hours' and now() + interval '4 hours';
insert into federation_competitions (external_id, name, show_publicly) values ('mr-c1', 'MR League', true), ('mr-c2', 'MR Hidden', false);
insert into federation_teams (external_id, name, is_club) values ('mr-club', 'Afro Foot Club', true), ('mr-other', 'Other FC', false), ('mr-third', 'Third FC', false);
insert into federation_matches (external_id, competition_external_id, home_external_id, away_external_id, home_name, away_name, kickoff_at, status) values
 ('mr-m1', 'mr-c1', 'mr-club', 'mr-other', 'Afro Foot Club', 'Other FC', now() + interval '20 minutes', 'fixture'),
 ('mr-m2', 'mr-c1', 'mr-other', 'mr-third', 'Other FC', 'Third FC', now() - interval '10 minutes', 'fixture'),
 ('mr-m3', 'mr-c2', 'mr-club', 'mr-other', 'Afro Foot Club', 'Other FC', now() - interval '10 minutes', 'fixture'),
 ('mr-m4', 'mr-c1', 'mr-club', 'mr-other', 'Afro Foot Club', 'Other FC', now() - interval '3 hours', 'played');
delete from site_settings where key = 'live';
insert into site_settings (key, value, is_public) values ('live', '{"youtube_channel": "UCBR8-60-B28hp2BmDPdntcQ"}', true);
select t.service();
select t.check('0149: before kick-off (a test stream), other clubs, hidden leagues, long over: no game is on', public.match_on_now() is null);
select t.check('0149: nothing is kept then', record_match_video('aaaaaaaaaa1') is null and not exists (select 1 from match_recordings));
update federation_matches set kickoff_at = now() - interval '5 minutes' where external_id = 'mr-m1';
select t.check('0149: the game is on: its video is kept', record_match_video('aaaaaaaaaa1') = 'mr-m1');
select t.check('0149: the next run adds nothing', record_match_video('aaaaaaaaaa1') is null and (select count(*) = 1 from match_recordings));
select t.check('0149: a stream started again is a second part', record_match_video('aaaaaaaaaa2') = 'mr-m1');
select t.check('0149: only a video id', t.raises($$select record_match_video('https://x.test')$$));
update federation_matches set kickoff_at = now() - interval '110 minutes' where external_id = 'mr-m1';
insert into federation_matches (external_id, competition_external_id, home_external_id, away_external_id, home_name, away_name, kickoff_at, status) values
 ('mr-m5', 'mr-c1', 'mr-third', 'mr-club', 'Third FC', 'Afro Foot Club', now() - interval '1 minute', 'fixture');
select t.check('0149: two games in a row: the old video stays with the first, a new one goes to the second',
  record_match_video('aaaaaaaaaa2') is null and record_match_video('aaaaaaaaaa3') = 'mr-m5' and (select match_external_id = 'mr-m1' from match_recordings where youtube_id = 'aaaaaaaaaa2'));
update federation_matches set status = 'cancelled' where external_id in ('mr-m1', 'mr-m5');
select t.check('0149: a cancelled game is not on', public.match_on_now() is null);
update federation_matches set status = 'played' where external_id in ('mr-m1', 'mr-m5');
select t.check('0149: a result typed in during the stream does not stop it', public.match_on_now() = 'mr-m5');
update site_settings set value = '{}' where key = 'live';
select t.check('0149: without the channel nothing is on', public.match_on_now() is null);
insert into match_recordings (youtube_id, match_external_id) values ('aaaaaaaaaa9', 'mr-m3');
select t.anon();
select t.check('0149: visitors see the recordings of public games', (select array_agg(youtube_id order by youtube_id) = array['aaaaaaaaaa1', 'aaaaaaaaaa2', 'aaaaaaaaaa3'] from public_match_recordings));
select t.check('0149: visitors cannot read the table or add', t.raises($$select 1 from match_recordings$$) and t.raises($$select record_match_video('aaaaaaaaaa8')$$));
select t.login('39100000-0000-0000-0000-000000000002');
select t.check('0149: a player cannot add or hide', t.raises($$insert into match_recordings (youtube_id, match_external_id) values ('aaaaaaaaaa7', 'mr-m1')$$) and t.raises($$select record_match_video('aaaaaaaaaa8')$$) and (select count(*) = 0 from match_recordings));
select t.login('39100000-0000-0000-0000-000000000001');
update match_recordings set hidden = true where youtube_id = 'aaaaaaaaaa1';
insert into match_recordings (youtube_id, match_external_id) values ('aaaaaaaaaa6', 'mr-m4');
select t.anon();
select t.check('0149: hidden ones are gone from the website, an added one is there', not exists (select 1 from public_match_recordings where youtube_id = 'aaaaaaaaaa1') and exists (select 1 from public_match_recordings where youtube_id = 'aaaaaaaaaa6' and match_external_id = 'mr-m4'));
rollback;
