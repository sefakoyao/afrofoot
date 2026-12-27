-- 0137: training plans. Uses the t.* helpers of 10_rls.sql.
begin;
select t.check('good parts accepted', app.valid_plan_parts('[{"id":"warmup","min":15},{"id":"press_side","min":20}]'));
select t.check('bad parts refused', not exists (select 1 from unnest(array['[]', '{}', '"x"', 'null', '[1]', '[{"id":"warmup"}]', '[{"id":"warmup","min":"15"}]', '[{"id":"warmup","min":7}]', '[{"id":"warmup","min":95}]',
  '[{"id":"Warm Up","min":15}]', '[{"id":"warmup","min":15,"x":1}]']) v where app.valid_plan_parts(v::jsonb)));
select t.check('0146: players a side accepted', app.valid_plan_parts('[{"id":"keep_rondo","min":20,"a":4,"b":0},{"id":"press_side","min":20,"a":11,"b":6}]'));
select t.check('0146: bad players a side refused', not exists (select 1 from unnest(array['[{"id":"keep_rondo","min":20,"a":4}]', '[{"id":"keep_rondo","min":20,"b":1}]', '[{"id":"keep_rondo","min":20,"a":0,"b":1}]',
  '[{"id":"keep_rondo","min":20,"a":12,"b":1}]', '[{"id":"keep_rondo","min":20,"a":"4","b":1}]', '[{"id":"keep_rondo","min":20,"a":4.5,"b":1}]', '[{"id":"keep_rondo","min":20,"a":4,"b":null}]']) v where app.valid_plan_parts(v::jsonb)));
select t.check('at most eight parts', not app.valid_plan_parts((select jsonb_agg('{"id":"warmup","min":5}'::jsonb) from generate_series(1, 9))));
insert into auth.users (id, email, raw_user_meta_data) select ('f3600000-0000-0000-0000-00000000000' || n)::uuid, 'u' || n || '@f36.test', jsonb_build_object('first_name', 'First' || n, 'last_name', 'Last') from generate_series(1, 4) n;
update profiles set status = 'active' where email like '%@f36.test';
update profiles set role = 'coach' where email in ('u1@f36.test', 'u2@f36.test');
update profiles set role = 'club_admin' where email = 'u4@f36.test';
delete from players where profile_id in (select id from profiles where email like '%@f36.test');
insert into players (id, profile_id, first_name, last_name, status) values ('f3600000-0000-0000-0001-000000000003', 'f3600000-0000-0000-0000-000000000003', 'First3', 'Last', 'active');
update seasons set is_current = false where is_current;
insert into seasons (id, name, starts_on, ends_on, is_current) values ('f3600000-0000-0000-0005-000000000001', 'F36', app.today() - 100, app.today() + 200, true);
insert into teams (id, name, slug) select ('f3600000-0000-0000-0002-00000000000' || n)::uuid, 'F36 ' || n, 'f36-' || n from generate_series(1, 2) n;
insert into team_seasons (id, team_id, season_id) select ('f3600000-0000-0000-0003-00000000000' || n)::uuid, ('f3600000-0000-0000-0002-00000000000' || n)::uuid, 'f3600000-0000-0000-0005-000000000001' from generate_series(1, 2) n;
insert into team_players (team_season_id, player_id) values ('f3600000-0000-0000-0003-000000000001', 'f3600000-0000-0000-0001-000000000003');
insert into staff_members (id, profile_id, first_name, last_name) select ('f3600000-0000-0000-0004-00000000000' || n)::uuid, ('f3600000-0000-0000-0000-00000000000' || n)::uuid, 'First' || n, 'Last' from generate_series(1, 2) n on conflict do nothing;
insert into team_staff (team_season_id, staff_id) select ('f3600000-0000-0000-0003-00000000000' || right(profile_id::text, 1))::uuid, id from staff_members where profile_id in ('f3600000-0000-0000-0000-000000000001', 'f3600000-0000-0000-0000-000000000002');
insert into training_sessions (id, team_season_id, title, starts_at, ends_at) values ('f3600000-0000-0000-0006-000000000001', 'f3600000-0000-0000-0003-000000000001', 'F36', now() + interval '2 days', now() + interval '2 days 90 minutes');

select t.login('f3600000-0000-0000-0000-000000000001');
insert into training_plans (session_id, theme, players, parts) values ('f3600000-0000-0000-0006-000000000001', 'press', 14, '[{"id":"warmup","min":15}]');
insert into training_plans (session_id, theme, players, parts) values ('f3600000-0000-0000-0006-000000000001', 'keep', 12, '[{"id":"keep_rondo","min":20}]')
 on conflict (session_id) do update set theme = excluded.theme, players = excluded.players, parts = excluded.parts;
select t.check('the coach saves and changes the plan', (select theme = 'keep' and players = 12 from training_plans));
select t.check('too few players and bad parts refused', t.raises($$update training_plans set players = 5$$) and t.raises($$update training_plans set parts = '[]'$$));
select t.login('f3600000-0000-0000-0000-000000000002');
select t.check('a coach of another team sees nothing', not exists (select 1 from training_plans));
delete from training_plans;
select t.check('and cannot add one', t.raises($$insert into training_plans (session_id, theme, players, parts) values ('f3600000-0000-0000-0006-000000000001', 'press', 14, '[{"id":"warmup","min":15}]')$$));
select t.login('f3600000-0000-0000-0000-000000000003');
select t.check('a player of the team sees the training, not the plan', exists (select 1 from training_sessions where id = 'f3600000-0000-0000-0006-000000000001') and not exists (select 1 from training_plans));
select t.login('f3600000-0000-0000-0000-000000000004');
select t.check('an admin reads it; the other coach deleted nothing', exists (select 1 from training_plans where theme = 'keep'));
select t.admin();
delete from training_sessions where id = 'f3600000-0000-0000-0006-000000000001';
select t.check('the plan goes with the training', not exists (select 1 from training_plans where session_id = 'f3600000-0000-0000-0006-000000000001'));
rollback;
