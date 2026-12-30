-- 0152 The club's squad in a game on the website. Uses the t.* helpers of 10_rls.sql.
begin;
create or replace function t.service() returns void language plpgsql as $$ begin execute 'reset role'; perform set_config('request.jwt.claim.sub', '', true); end $$;
insert into players (id, first_name, last_name, website_hidden) values ('3b200000-0000-0000-0000-000000000001', 'Ms', 'Private', true);
insert into federation_competitions (external_id, name, show_publicly) values ('ms-c1', 'MS League', true), ('ms-c2', 'MS Hidden', false);
insert into federation_teams (external_id, name, is_club) values ('9520001', 'Afro Foot Club', true), ('9520002', 'Other FC', false);
insert into federation_players (external_id, team_external_id, display_name, shirt_number, hidden, player_id) values
 ('9521', '9520001', 'Ms Keeper', 1, false, null), ('9522', '9520001', 'Ms Striker', 9, false, null), ('9523', '9520001', 'Ms Bench', 14, false, null),
 ('9524', '9520001', 'Ms Hidden', 5, true, null), ('9525', '9520001', 'Ms Private', 6, false, '3b200000-0000-0000-0000-000000000001'), ('9526', '9520002', 'Other Player', 7, false, null);
insert into federation_matches (external_id, competition_external_id, home_external_id, away_external_id, home_name, away_name, kickoff_at, status) values
 ('9152001', 'ms-c1', '9520002', '9520001', 'Other FC', 'Afro Foot Club', now() - interval '9 days', 'played'),
 ('9152002', 'ms-c2', '9520002', '9520001', 'Other FC', 'Afro Foot Club', now() - interval '9 days', 'played');
insert into federation_match_lineups (match_external_id, player_external_id, team_external_id, started, goalkeeper, shirt_number) values
 ('9152001', '9521', '9520001', true, true, null), ('9152001', '9522', '9520001', true, false, 19), ('9152001', '9523', '9520001', false, false, 14),
 ('9152001', '9524', '9520001', true, false, 5), ('9152001', '9525', '9520001', true, false, 6), ('9152001', '9526', '9520002', true, false, 7), ('9152002', '9521', '9520001', true, true, 1);
insert into federation_match_events (match_external_id, seq, kind, minute, team_external_id, player_external_id, player_name) values
 ('9152001', 1, 'goal', 12, '9520001', '9522', 'Ms Striker'), ('9152001', 2, 'goal', 30, '9520001', '9522', 'Ms Striker'), ('9152001', 3, 'yellow', 60, '9520001', '9522', 'Ms Striker');
select t.anon();
select t.check('0171: the squad of public games only, starters and bench; no other team', (select count(*) = 5 and count(*) filter (where started) = 4 from public_match_squad where match_external_id like '9152%'));
select t.check('0171: names of players shown on the website only',
  (select string_agg(player_name || ':' || started, ',' order by player_name) = 'Ms Bench:false,Ms Keeper:true,Ms Striker:true' from public_match_squad where match_external_id = '9152001'));
select t.check('0171: hidden players without number, position, goals or cards', (select count(*) = 2 and bool_and(shirt_number is null and not goalkeeper and goals + yellow + red = 0) from public_match_squad where match_external_id = '9152001' and player_name is null));
select t.check('0152: the number of that game, else the squad number', (select array_agg(shirt_number order by player_name) = array[1, 19] from public_match_squad where match_external_id = '9152001' and started and player_name is not null));
select t.check('0152: goals and cards per player', (select goals = 2 and yellow = 1 and red = 0 from public_match_squad where match_external_id = '9152001' and player_name = 'Ms Striker'));
select t.check('0152: visitors cannot read the line-ups themselves or write the view', t.raises($$select 1 from federation_match_lineups$$) and t.raises($$delete from public_match_squad$$));
rollback;
