-- 0157 A player who signs is put on the plan for new players and invoiced at once. Clock: app.today() replaced in the transaction.
begin;
create or replace function t.service() returns void language plpgsql as $$ begin execute 'reset role'; perform set_config('request.jwt.claim.sub', '', true); end $$;
create or replace function app.today() returns date language sql stable as $$ select date '2027-01-12' $$;
insert into auth.users (id, email, raw_user_meta_data) select ('46100000-0000-0000-0000-00000000000' || n)::uuid, 'os-' || n || '@example.test', jsonb_build_object('first_name', 'Os' || n, 'last_name', 'Test') from generate_series(1, 8) n;
update profiles set status = 'active', role = case when right(id::text, 1) = '1' then 'club_admin' else 'player' end::text::user_role where id::text like '46100000%';
delete from players where profile_id::text like '46100000%';
-- 2 signs; 3 signs before the Code of Conduct; 4 is 15; 5 is free of fees; 6 has a stopped membership; 7 starts in March; 8 signed long ago (no plan)
insert into players (id, profile_id, first_name, last_name, date_of_birth, status, fee_exempt_until)
 select ('46200000-0000-0000-0000-00000000000' || n)::uuid, ('46100000-0000-0000-0000-00000000000' || n)::uuid, 'Os' || n, 'Test', case n when 4 then date '2011-06-01' else date '2000-01-01' end, 'active', case n when 5 then date '2027-12-31' end from generate_series(2, 8) n;
insert into seasons (id, name, starts_on, ends_on, is_current) select '46300000-0000-0000-0000-000000000001', 'OS season', '2026-01-01', '2027-12-31', true where not exists (select 1 from seasons where is_current);
update site_settings set value = value || '{"iban":"FI00 1234 5600 0007 85","legal_name":"Test ry","require_consents":true,"invoice_day":24,"due_day":10}' where key = 'billing';
select t.check('0157: the EUR 20 monthly plan is for new players', (select count(*) = 1 and bool_and(amount_cents = 2000 and period = 'month') from membership_plans where for_new_players));
insert into conduct_versions (version, title, body, is_current) select 'os-1', 'Os conduct', 'Os conduct text', true where not exists (select 1 from conduct_versions where is_current);
insert into conduct_consents (profile_id, version_id) select ('46100000-0000-0000-0000-00000000000' || n)::uuid, v.id from generate_series(2, 8) n, conduct_versions v where v.is_current and n <> 3;
insert into memberships (player_id, plan_id, season_id, status, auto_renew, next_due_on) select '46200000-0000-0000-0000-000000000006', (select id from membership_plans where for_new_players), id, 'active', false, '2027-01-01' from seasons where is_current;
insert into player_contracts (id, player_id, title, years, starts_on, ends_on, body)
 select ('46400000-0000-0000-0000-00000000000' || n)::uuid, ('46200000-0000-0000-0000-00000000000' || n)::uuid, 'Os contract', 1, case n when 7 then date '2027-03-15' else date '2027-01-01' end, '2027-12-31', repeat('x', 60) from generate_series(2, 8) n;
select t.login('46100000-0000-0000-0000-000000000001');
update player_contracts set status = 'sent' where id::text like '46400000%';
select t.service();
-- 8: signed before this release
alter table player_contracts disable trigger invoice_on_signing;
select t.login('46100000-0000-0000-0000-000000000008'); select sign_contract('46400000-0000-0000-0000-000000000008', 'Os8 Test');
select t.service();
alter table player_contracts enable trigger invoice_on_signing;

select t.login('46100000-0000-0000-0000-000000000002');
select sign_contract('46400000-0000-0000-0000-000000000002', 'Os2 Test');
select t.service();
select t.check('0157: signing puts the player on the plan and invoices January at once, due 7 days on',
  (select count(*) = 1 and bool_and(p.amount_cents = 2000 and p.due_on = '2027-01-19' and p.status = 'pending') from payments p where p.player_id = '46200000-0000-0000-0000-000000000002')
  and (select next_due_on = '2027-02-01' and auto_renew from memberships where player_id = '46200000-0000-0000-0000-000000000002'));
set constraints all immediate; set constraints all deferred;
select t.check('0157: with the invoice email', (select count(*) = 1 from email_outbox where kind = 'invoice_new' and to_email = 'os-2@example.test'));
select t.login('46100000-0000-0000-0000-000000000001');
update player_contracts set status = 'active' where id = '46400000-0000-0000-0000-000000000002';
select t.service();
select t.check('0157: the club''s signature does not invoice again', (select count(*) = 1 from payments where player_id = '46200000-0000-0000-0000-000000000002'));
-- the Code of Conduct comes after the signature
select t.login('46100000-0000-0000-0000-000000000003'); select sign_contract('46400000-0000-0000-0000-000000000003', 'Os3 Test');
select t.service();
select t.check('0157: no invoice before the Code of Conduct', not exists (select 1 from payments where player_id = '46200000-0000-0000-0000-000000000003') and exists (select 1 from memberships where player_id = '46200000-0000-0000-0000-000000000003'));
insert into conduct_consents (profile_id, version_id) select '46100000-0000-0000-0000-000000000003', id from conduct_versions where is_current;
select t.check('0157: invoiced when they agree to it', (select count(*) = 1 from payments where player_id = '46200000-0000-0000-0000-000000000003'));
-- free of fees, stopped, later start
select t.login('46100000-0000-0000-0000-000000000005'); select sign_contract('46400000-0000-0000-0000-000000000005', 'Os5 Test');
select t.login('46100000-0000-0000-0000-000000000006'); select sign_contract('46400000-0000-0000-0000-000000000006', 'Os6 Test');
select t.login('46100000-0000-0000-0000-000000000007'); select sign_contract('46400000-0000-0000-0000-000000000007', 'Os7 Test');
select t.service();
select t.check('0157: free of fees: not on a plan, no invoice', not exists (select 1 from memberships where player_id = '46200000-0000-0000-0000-000000000005') and not exists (select 1 from payments where player_id = '46200000-0000-0000-0000-000000000005'));
select t.check('0157: invoices stopped by an admin stay stopped', (select not auto_renew from memberships where player_id = '46200000-0000-0000-0000-000000000006') and not exists (select 1 from payments where player_id = '46200000-0000-0000-0000-000000000006'));
select t.check('0157: a contract from March: on the plan from March, no invoice yet', (select next_due_on = '2027-03-01' from memberships where player_id = '46200000-0000-0000-0000-000000000007') and not exists (select 1 from payments where player_id = '46200000-0000-0000-0000-000000000007'));
set local session_replication_role = replica;   -- signed with a parent (the form of 0068 is tested in its own file)
update player_contracts set status = 'player_signed', player_signed_name = 'Os4 Test', player_signed_at = now() where id = '46400000-0000-0000-0000-000000000004';
set local session_replication_role = origin;
select app.invoice_signed_player('46200000-0000-0000-0000-000000000004');
select t.check('0157: under 18: signed, but not put on the plan automatically', app.signed_from('46200000-0000-0000-0000-000000000004') = '2027-01-01' and not exists (select 1 from memberships where player_id = '46200000-0000-0000-0000-000000000004'));
-- the list and adding in one go
select t.login('46100000-0000-0000-0000-000000000002');
select t.check('0157: players cannot use the admin functions', t.raises('select * from players_without_plan()') and t.raises($$select add_to_plan(array['46200000-0000-0000-0000-000000000008']::uuid[], (select id from membership_plans limit 1), '2027-01-01')$$) and t.raises('select set_new_player_plan(null)'));
select t.login('46100000-0000-0000-0000-000000000001');
select t.check('0157: signed and without a plan: 4 (under 18), 5 (free of fees) and 8', (select array_agg(player_name order by player_name) = array['Os4 Test', 'Os5 Test', 'Os8 Test'] from players_without_plan() where player_name like 'Os%'));
select t.check('0157: nobody or a wrong plan is refused', t.raises($$select add_to_plan('{}', (select id from membership_plans where for_new_players), '2027-01-01')$$) and t.raises($$select add_to_plan(array['46200000-0000-0000-0000-000000000008']::uuid[], gen_random_uuid(), '2027-01-01')$$));
create temp table os_n on commit drop as select add_to_plan(array['46200000-0000-0000-0000-000000000008', '46200000-0000-0000-0000-000000000002', '46200000-0000-0000-0000-000000000004', '46200000-0000-0000-0000-000000000006']::uuid[], (select id from membership_plans where for_new_players), '2027-01-01') as n;
select t.check('0157: only who has no plan is added (4 and 8); nothing sent yet', (select n = 2 from os_n) and (select next_due_on = '2027-01-01' from memberships where player_id = '46200000-0000-0000-0000-000000000008') and not exists (select 1 from payments where player_id = '46200000-0000-0000-0000-000000000008'));
select set_new_player_plan(null);
select t.check('0157: the automatic plan can be switched off', not exists (select 1 from membership_plans where for_new_players));
select t.service();
rollback;
