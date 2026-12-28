-- Guard on the views that read tables with their owner's rights (Supabase advisor: "Security Definer View").
-- They are the project's deliberate, narrow windows: the tables stay closed to the API roles and each view lists only
-- safe columns and filters the rows itself. This file fails when such a view is added, opened to the API or gains a
-- private column without review: update the approved lists below only after checking the new view.
-- Also covers public_team_records (0009), which had no test of its own. Uses the t.* helpers of 10_rls.sql.
begin;

-- 1. The approved owner-rights views readable by anon or authenticated (everything else is security_invoker or closed);
--    public_open_events (0099): public events open for sign-up, no names of who signed up
select t.check('owner-rights views readable by the API: only the approved list',
  (select coalesce(string_agg(c.relname, ',' order by c.relname), '')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('v', 'm')
      and not coalesce('security_invoker=true' = any (c.reloptions) or 'security_invoker=on' = any (c.reloptions), false)
      and (has_table_privilege('anon', c.oid, 'select') or has_table_privilege('authenticated', c.oid, 'select')))
  = 'my_payments,public_app_version,public_awards,public_fixtures,public_league_fixtures,public_league_match_events,'
    'public_lineups,public_match_events,public_match_recordings,public_match_starters,public_match_streams,public_match_taso_streams,public_membership_plans,public_mvp,public_open_events,public_players,public_schedule,'
    'public_season_top_scorers,public_squad,public_staff,public_standings,public_team_records,public_top_scorers,team_roster');

-- 2. Of those, only the website's views are open to visitors; the two personal ones need a signed-in user
select t.check('visitors cannot read my_payments or team_roster',
  not has_table_privilege('anon', 'my_payments', 'select') and not has_table_privilege('anon', 'team_roster', 'select'));

-- 3. No private column in a view visitors can read (opt-in exceptions: the staff member's public e-mail and phone,
--    0087; a player's nationality, shown only with the player's website consent, 0041)
select t.check('views open to visitors show no private columns',
  not exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
      join information_schema.columns col on col.table_schema = 'public' and col.table_name = c.relname
     where n.nspname = 'public' and c.relkind in ('v', 'm') and has_table_privilege('anon', c.oid, 'select')
       and col.column_name ~ '(birth|e?mail|phone|guardian|^address$|note|nationality|profile_id|user_id|token|iban|password|secret|removed_|^to_|medical|health)'
       and (c.relname, col.column_name) not in (('public_staff', 'public_email'), ('public_staff', 'public_phone'), ('public_players', 'nationality'))));

-- 4. The API roles still cannot read the private tables behind the views
select t.anon();
select t.check('visitors cannot read players, profiles, payments or matches directly',
  t.raises($$select 1 from players$$) and t.raises($$select 1 from profiles$$) and t.raises($$select 1 from payments$$) and t.raises($$select 1 from matches$$));

-- 5. public_team_records: league results of public team seasons only
select t.admin();
insert into seasons (id, name, starts_on, ends_on, is_current) values ('f7000000-0000-0000-0000-000000000001', 'Vg 2031', '2031-01-01', '2031-12-31', false);
insert into teams (id, name, slug) values ('f7100000-0000-0000-0000-000000000001', 'Vg Public', 'vg-public'), ('f7100000-0000-0000-0000-000000000002', 'Vg Private', 'vg-private');
insert into team_seasons (id, team_id, season_id, is_public) values
 ('f7200000-0000-0000-0000-000000000001', 'f7100000-0000-0000-0000-000000000001', 'f7000000-0000-0000-0000-000000000001', true),
 ('f7200000-0000-0000-0000-000000000002', 'f7100000-0000-0000-0000-000000000002', 'f7000000-0000-0000-0000-000000000001', false);
insert into competitions (id, season_id, name, type) values
 ('f7300000-0000-0000-0000-000000000001', 'f7000000-0000-0000-0000-000000000001', 'Vg League', 'league'),
 ('f7300000-0000-0000-0000-000000000002', 'f7000000-0000-0000-0000-000000000001', 'Vg Cup', 'cup');
insert into matches (team_season_id, competition_id, opponent, kickoff_at, division, status, goals_for, goals_against) values
 ('f7200000-0000-0000-0000-000000000001', 'f7300000-0000-0000-0000-000000000001', 'Vg A', '2031-05-01 18:00+03', 'D', 'played', 3, 1),
 ('f7200000-0000-0000-0000-000000000001', 'f7300000-0000-0000-0000-000000000001', 'Vg B', '2031-05-08 18:00+03', 'D', 'played', 2, 2),
 ('f7200000-0000-0000-0000-000000000001', 'f7300000-0000-0000-0000-000000000001', 'Vg C', '2031-05-15 18:00+03', 'D', 'played', 0, 1),
 ('f7200000-0000-0000-0000-000000000001', 'f7300000-0000-0000-0000-000000000002', 'Vg Cup Side', '2031-05-20 18:00+03', 'D', 'played', 5, 0),
 ('f7200000-0000-0000-0000-000000000002', 'f7300000-0000-0000-0000-000000000001', 'Vg D', '2031-05-01 18:00+03', 'D', 'played', 9, 0);
insert into matches (team_season_id, competition_id, opponent, kickoff_at, division) values
 ('f7200000-0000-0000-0000-000000000001', 'f7300000-0000-0000-0000-000000000001', 'Vg Later', '2031-06-01 18:00+03', 'D');
select t.anon();
select t.check('team records: played league games of a public team season (W/D/L, goals, points)',
  (select played || '/' || won || '/' || drawn || '/' || lost || '/' || goals_for || '-' || goals_against || '/' || points
     from public_team_records where team_name = 'Vg Public') = '3/1/1/1/5-4/4');
select t.check('team records: cup games, unplayed games and private team seasons are left out',
  (select count(*) from public_team_records where team_name like 'Vg %') = 1);
select t.check('team records show no ids of players or matches',
  not exists (select 1 from information_schema.columns where table_name = 'public_team_records' and column_name in ('player_id', 'match_id', 'opponent', 'id')));
rollback;
