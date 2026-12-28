-- 0150 Stream links from Taso. Uses the t.* helpers of 10_rls.sql.
begin;
create or replace function t.service() returns void language plpgsql as $$ begin execute 'reset role'; perform set_config('request.jwt.claim.sub', '', true); end $$;
insert into auth.users (id, email, raw_user_meta_data) values
 ('3a100000-0000-0000-0000-000000000001', 'ts-coach@example.test', '{"first_name":"Ts","last_name":"Coach"}'),
 ('3a100000-0000-0000-0000-000000000002', 'ts-player@example.test', '{"first_name":"Ts","last_name":"Player"}');
update profiles set role = 'coach', status = 'active' where id = '3a100000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id = '3a100000-0000-0000-0000-000000000002';
delete from federation_matches where kickoff_at between now() - interval '4 hours' and now() + interval '4 hours';
insert into federation_competitions (external_id, name, show_publicly) values ('ts-c1', 'TS League', true), ('ts-c2', 'TS Hidden', false);
insert into federation_teams (external_id, name, is_club) values ('ts-club', 'Afro Foot Club', true), ('ts-other', 'Other FC', false), ('ts-third', 'Third FC', false);
insert into federation_matches (external_id, competition_external_id, home_external_id, away_external_id, home_name, away_name, kickoff_at, status, stream_url) values
 ('9150001', 'ts-c1', 'ts-other', 'ts-club', 'Other FC', 'Afro Foot Club', now() + interval '80 minutes', 'fixture', 'https://tv.example/e/1'),
 ('9150002', 'ts-c1', 'ts-other', 'ts-third', 'Other FC', 'Third FC', now(), 'fixture', 'https://tv.example/e/2'),
 ('9150003', 'ts-c2', 'ts-other', 'ts-club', 'Other FC', 'Afro Foot Club', now(), 'fixture', 'https://tv.example/e/3'),
 ('9150004', 'ts-c1', 'ts-other', 'ts-club', 'Other FC', 'Afro Foot Club', now() + interval '2 hours', 'fixture', null);
select t.service();
select t.check('0150: the job checks public club games from 90 minutes before kick-off', (select array_agg(x) = array['9150001'] from matches_near_kickoff() x));
select t.check('0150: only https web addresses', t.raises($$update federation_matches set stream_url = 'javascript:alert(1)' where external_id = '9150004'$$)
  and t.raises($$update federation_matches set stream_url = 'http://tv.example/x' where external_id = '9150004'$$) and t.raises($$update federation_matches set stream_url = 'https://tv.example/"x' where external_id = '9150004'$$));
select t.anon();
select t.check('0150: visitors see the link of the public club game only', (select array_agg(match_external_id) = array['9150001'] from public_match_taso_streams where match_external_id like '9150%'));
select t.check('0150: visitors cannot hide it or list the job''s games', t.raises($$select hide_taso_stream('9150001', true)$$) and t.raises($$select matches_near_kickoff()$$));
select t.login('3a100000-0000-0000-0000-000000000002');
select t.check('0150: a player cannot hide it', t.raises($$select hide_taso_stream('9150001', true)$$));
select t.login('3a100000-0000-0000-0000-000000000001');
select t.check('0150: a coach sees the link', (select stream_url = 'https://tv.example/e/1' from federation_matches where external_id = '9150001'));
select hide_taso_stream('9150001', true);
select t.check('0150: a coach hides it', not exists (select 1 from public_match_taso_streams where match_external_id = '9150001'));
select t.check('0150: a game without a link: refused', t.raises($$select hide_taso_stream('9150004', true)$$));
select hide_taso_stream('9150001', false);
select t.check('0150: shown again', exists (select 1 from public_match_taso_streams where match_external_id = '9150001'));
select hide_taso_stream('9150001', true);
select t.service();
update federation_matches set stream_url = 'https://tv.example/e/new' where external_id = '9150001';
select t.check('0150: a new address shows although the old one was hidden', (select url = 'https://tv.example/e/new' from public_match_taso_streams where match_external_id = '9150001'));
rollback;
