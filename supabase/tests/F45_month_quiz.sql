-- 0155 Quiz of the month. Uses the t.* helpers of 10_rls.sql. The clock is set by replacing app.today() inside the transaction.
begin;
create or replace function t.service() returns void language plpgsql as $$ begin execute 'reset role'; perform set_config('request.jwt.claim.sub', '', true); end $$;
create or replace function t.day(d date) returns void language plpgsql as $$ begin perform t.service(); execute format('create or replace function app.today() returns date language sql stable as $q$ select %L::date $q$', d); end $$;
insert into auth.users (id, email, raw_user_meta_data) select ('45100000-0000-0000-0000-00000000000' || n)::uuid, 'mq-' || n || '@example.test', jsonb_build_object('first_name', 'Mq' || n, 'last_name', 'Test') from generate_series(1, 6) n;
update profiles set status = 'active', role = case id::text when '45100000-0000-0000-0000-000000000001' then 'club_admin' when '45100000-0000-0000-0000-000000000002' then 'coach' else 'player' end::text::user_role where id::text like '45100000%';
delete from players where profile_id::text like '45100000%';
-- 3: on the coach's team; 4: another player; 5: 8 years old; 6: former player
insert into players (id, profile_id, first_name, last_name, date_of_birth, status) values
 ('45200000-0000-0000-0000-000000000003', '45100000-0000-0000-0000-000000000003', 'Mq3', 'Test', '2000-01-01', 'active'),
 ('45200000-0000-0000-0000-000000000004', '45100000-0000-0000-0000-000000000004', 'Mq4', 'Test', '2000-01-01', 'active'),
 ('45200000-0000-0000-0000-000000000005', '45100000-0000-0000-0000-000000000005', 'Mq5', 'Test', '2018-06-01', 'active'),
 ('45200000-0000-0000-0000-000000000006', '45100000-0000-0000-0000-000000000006', 'Mq6', 'Test', '2000-01-01', 'alumni');
insert into seasons (id, name, starts_on, ends_on, is_current) select '45300000-0000-0000-0000-000000000001', 'MQ season', '2026-01-01', '2026-12-31', true where not exists (select 1 from seasons where is_current);
insert into teams (id, name, slug, category) values ('45400000-0000-0000-0000-000000000001', 'MQ Team', 'mq-team', 'men');
insert into team_seasons (id, team_id, season_id) select '45500000-0000-0000-0000-000000000001', '45400000-0000-0000-0000-000000000001', id from seasons where is_current limit 1;
insert into team_players (team_season_id, player_id) values ('45500000-0000-0000-0000-000000000001', '45200000-0000-0000-0000-000000000003');
insert into staff_members (id, profile_id, first_name, last_name) values ('45600000-0000-0000-0000-000000000001', '45100000-0000-0000-0000-000000000002', 'Mq2', 'Test');
insert into team_staff (team_season_id, staff_id) values ('45500000-0000-0000-0000-000000000001', '45600000-0000-0000-0000-000000000001');

select t.day('2026-12-31');
select app.quiz_month_job();
select t.check('0155: nothing before January 2027', not exists (select 1 from quiz_months));
select t.day('2027-01-01');
select app.quiz_month_job();
select t.check('0155: the players of the month: not the child, the former player, the coach or the admin', (select array_agg(player_id::text order by player_id) = array['45200000-0000-0000-0000-000000000003', '45200000-0000-0000-0000-000000000004'] from quiz_months where player_id::text like '45200000%'));
select t.check('0155: one opening email each', (select count(*) = 2 from email_outbox where kind = 'quiz_open' and to_email like 'mq-%') and (select body_text like '%31.1.2027%/me/quiz%' from email_outbox where kind = 'quiz_open' and to_email = 'mq-3@example.test'));
select app.quiz_month_job();
select t.check('0155: not twice', (select count(*) = 2 from email_outbox where kind like 'quiz%' and to_email like 'mq-%'));

select t.login('45100000-0000-0000-0000-000000000003');
select t.check('0155: tables are closed', t.raises('select * from quiz_attempts') and t.raises('select * from quiz_months') and t.raises('select app.quiz_month_job()') and t.raises('select * from app.quiz_club_pool()'));
select t.check('0155: a player sees no results and sends no reminders', t.raises($$select * from quiz_month_results('2027-01-01')$$) and t.raises($$select * from quiz_month_hard('2027-01-01')$$) and t.raises($$select remind_month_quiz()$$));
select t.check('0155: to do', (select q ->> 'attempts' = '0' and q ->> 'passed' = 'false' and q -> 'open' = 'null' and q ->> 'closes' = '2027-01-31' from my_month_quiz() q));
select start_month_quiz();
select t.check('0155: ten different questions without the answers', (select jsonb_array_length(q #> '{open,questions}') = 10 and (select count(distinct x ->> 'id') = 10 and bool_and(not x ? 'answer' and not x ? 'x' and jsonb_array_length(x -> 'options') >= 2) from jsonb_array_elements(q #> '{open,questions}') x) from my_month_quiz() q));
create temp table mq on commit drop as select my_month_quiz() #>> '{open,id}' as id;
select start_month_quiz();
select t.check('0155: starting again keeps the open quiz', (select id = my_month_quiz() #>> '{open,id}' from mq));
select t.check('0155: every question needs an answer in range', t.raises($$select submit_month_quiz((select id::uuid from mq), array[0,0,0])$$) and t.raises($$select submit_month_quiz((select id::uuid from mq), array[0,0,0,0,0,0,0,0,0,null]::int[])$$) and t.raises($$select submit_month_quiz((select id::uuid from mq), array[0,0,0,0,0,0,0,0,0,9])$$));
grant select on mq to authenticated;
select t.login('45100000-0000-0000-0000-000000000004');
select t.check('0155: nobody answers another player''s quiz', t.raises($$select submit_month_quiz((select id::uuid from mq), array[0,0,0,0,0,0,0,0,0,0])$$));
-- 6 right: not enough
select t.service();
create temp table picks on commit drop as select array_agg(case when i <= 6 then (q ->> 'answer')::int else ((q ->> 'answer')::int + 1) % jsonb_array_length(q -> 'options') end order by i) as p6 from quiz_attempts a, jsonb_array_elements(a.questions) with ordinality u(q, i) where a.id = (select id::uuid from mq);
grant select on picks to authenticated;
select t.check('0155: the shuffled answer is still the bank''s right answer', (select bool_and(q -> 'options' -> (q ->> 'answer')::int = b.options -> b.answer) from quiz_attempts a, jsonb_array_elements(a.questions) q join quiz_questions b on b.id::text = q ->> 'id' where a.id = (select id::uuid from mq)));
select t.login('45100000-0000-0000-0000-000000000003');
select t.check('0155: 6 of 10 does not pass', submit_month_quiz((select id::uuid from mq), (select p6 from picks)) = false);
select t.check('0155: the result shows the answers', (select q ->> 'attempts' = '1' and q ->> 'best' = '6' and q #>> '{last,score}' = '6' and (q #> '{last,questions,0}') ?& array['answer', 'picked'] from my_month_quiz() q));
select t.check('0155: the same quiz is not sent twice', t.raises($$select submit_month_quiz((select id::uuid from mq), (select p6 from picks))$$));
select start_month_quiz();
select t.service();
select t.check('0155: a retake has other questions from the bank', not exists (select 1 from quiz_attempts a, jsonb_array_elements(a.questions) q, quiz_attempts b, jsonb_array_elements(b.questions) r where a.id = (select id::uuid from mq) and b.finished_at is null and b.player_id = a.player_id and q ->> 'id' = r ->> 'id' and q ->> 'id' not like 'club-%'));
create temp table picks7 on commit drop as select a.id, array_agg(case when i <= 7 then (q ->> 'answer')::int else ((q ->> 'answer')::int + 1) % jsonb_array_length(q -> 'options') end order by i) as p from quiz_attempts a, jsonb_array_elements(a.questions) with ordinality u(q, i) where a.finished_at is null and a.player_id = '45200000-0000-0000-0000-000000000003' group by a.id;
grant select on picks7 to authenticated;
select t.login('45100000-0000-0000-0000-000000000003');
select t.check('0155: 7 of 10 passes', submit_month_quiz((select id from picks7), (select p from picks7)));
select t.check('0155: passed: no new quiz this month', t.raises('select start_month_quiz()') and (select q ->> 'passed' = 'true' and q ->> 'best' = '7' from my_month_quiz() q));

select t.login('45100000-0000-0000-0000-000000000005');
select t.check('0155: under 10: no quiz', my_month_quiz() is null and t.raises('select start_month_quiz()'));
select t.login('45100000-0000-0000-0000-000000000002');
select t.check('0155: a coach sees their own players only', (select array_agg(name || ' ' || state || ' ' || attempts) = array['Mq3 Test passed 2'] from quiz_month_results('2027-01-01')) and (select teams = array['MQ Team'] from quiz_month_results('2027-01-01')));
select t.check('0155: hardest questions', (select count(*) = 7 and bool_and(wrong = 1 and question ? 'right') from quiz_month_hard('2027-01-01')) or (select count(*) between 5 and 7 from quiz_month_hard('2027-01-01')));
select t.check('0155: a coach reminds nobody else''s player', remind_month_quiz('45200000-0000-0000-0000-000000000004') = 0);
select t.day('2027-01-10');
select t.login('45100000-0000-0000-0000-000000000001');
select t.check('0155: an admin sees everybody', (select count(*) = 2 from quiz_month_results('2027-01-01') where player_id::text like '45200000%') and (select array_agg(x) = array['2027-01-01'::date] from quiz_month_list() x));
create temp table rem on commit drop as select remind_month_quiz('45200000-0000-0000-0000-000000000004') as a;
select t.check('0155: a reminder', (select a = 1 from rem));
select t.check('0155: not to somebody who has passed', remind_month_quiz('45200000-0000-0000-0000-000000000003') = 0);
select t.service();
select t.check('0155: the reminder email waits in the queue once', (select count(*) = 1 from email_outbox where kind = 'quiz_reminder' and to_email = 'mq-4@example.test'));
-- the last week
select t.day('2027-01-24');
select app.quiz_month_job(); select app.quiz_month_job();
select t.check('0155: a week before the end: one reminder to who has not passed', (select count(*) = 2 from email_outbox where kind = 'quiz_reminder' and to_email = 'mq-4@example.test') and not exists (select 1 from email_outbox where kind = 'quiz_reminder' and to_email = 'mq-3@example.test'));
select t.day('2027-02-01');
select app.quiz_month_job();
select t.login('45100000-0000-0000-0000-000000000003');
select t.check('0155: a new month, a new quiz', (select q ->> 'passed' = 'false' and q ->> 'month' = '2027-02-01' from my_month_quiz() q));
select t.anon();
select t.check('0155: visitors have no access', t.raises('select my_month_quiz()') and t.raises('select start_month_quiz()') and t.raises($$select quiz_month_list()$$));
select t.service();
select t.check('0155: 73 or more questions, all complete in four languages', (select count(*) >= 73 and bool_and(question ?& array['en','fi','fr','ar'] and explain ?& array['en','fi','fr','ar']) from quiz_questions where source like 'IFAB%'));
rollback;
