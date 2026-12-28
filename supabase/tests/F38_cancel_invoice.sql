-- 0148 Cancel an invoice and open it again. Uses the t.* helpers of 10_rls.sql.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('38100000-0000-0000-0000-000000000001', 'ci-admin@example.test', '{"first_name":"Ci","last_name":"Admin"}'),
 ('38100000-0000-0000-0000-000000000002', 'ci-player@example.test', '{"first_name":"Ci","last_name":"Player"}');
update profiles set role = 'club_admin', status = 'active' where id = '38100000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id = '38100000-0000-0000-0000-000000000002';
delete from players where profile_id::text like '38100000%';
insert into players (id, profile_id, first_name, last_name) values ('38500000-0000-0000-0000-000000000002', '38100000-0000-0000-0000-000000000002', 'Ci', 'Player');
insert into seasons (id, name, starts_on, ends_on) values ('38200000-0000-0000-0000-000000000001', 'Ci season', '2031-01-01', '2031-12-31');
insert into membership_plans (id, name, amount_cents, period) values ('38300000-0000-0000-0000-000000000001', 'Ci monthly', 2000, 'month');
insert into memberships (id, player_id, plan_id, season_id, status, auto_renew) values ('38400000-0000-0000-0000-000000000001', '38500000-0000-0000-0000-000000000002', '38300000-0000-0000-0000-000000000001', '38200000-0000-0000-0000-000000000001', 'active', true);
insert into payments (id, player_id, amount_cents, method, status, due_on, invoice_sent_at) values
 ('38600000-0000-0000-0000-000000000001', '38500000-0000-0000-0000-000000000002', 2000, 'invoice', 'pending', current_date - 60, now()),
 ('38600000-0000-0000-0000-000000000002', '38500000-0000-0000-0000-000000000002', 2000, 'invoice', 'pending', current_date - 30, now());
set constraints all immediate;
create or replace function t.owed() returns bigint language sql security definer as $$ select owed_cents + overdue_cents from my_payment_summary() $$;
create or replace function t.mailn() returns bigint language sql security definer as $$ select count(*) from email_outbox where ref_id::text like '38600000%' and status = 'queued' $$;
select t.login('38100000-0000-0000-0000-000000000002');
select t.check('0148: before: both are owed and overdue', t.owed() = 8000);
select t.check('0148: a player cannot cancel', t.raises($$select cancel_invoice('38600000-0000-0000-0000-000000000001', 'because')$$));
select t.login('38100000-0000-0000-0000-000000000001');
select t.check('0148: a reason is needed', t.raises($$select cancel_invoice('38600000-0000-0000-0000-000000000001', ' x ')$$));
select t.check('0148: cancelled; automatic invoices go on', cancel_invoice('38600000-0000-0000-0000-000000000001', 'Demo account') = 0 and (select auto_renew from memberships where id = '38400000-0000-0000-0000-000000000001'));
select t.check('0148: number kept, reason and time stored', (select status::text = 'cancelled' and invoice_number is not null and cancel_reason = 'Demo account' and cancelled_at is not null from payments where id = '38600000-0000-0000-0000-000000000001'));
select t.check('0148: its waiting emails are dropped, the other invoice keeps its own', t.mailn() = 1);
select t.check('0148: twice is refused, and so is a payment on it', t.raises($$select cancel_invoice('38600000-0000-0000-0000-000000000001', 'again')$$) and t.raises($$select record_invoice_payment('38600000-0000-0000-0000-000000000001')$$));
select t.check('0148: the fee overview counts the other one only', (select owed_cents = 2000 from fee_overview() where player_id = '38500000-0000-0000-0000-000000000002'));
select t.check('0148: not found on the public payment page', not exists (select 1 from lookup_invoice((select invoice_number from payments where id = '38600000-0000-0000-0000-000000000001'))));
select record_invoice_payment('38600000-0000-0000-0000-000000000002', 500);
select t.check('0148: with a payment on it: refused', t.raises($$select cancel_invoice('38600000-0000-0000-0000-000000000002', 'Demo account')$$));
select delete_invoice_receipt((select id from payment_receipts where payment_id = '38600000-0000-0000-0000-000000000002'));
select t.check('0148: with stop: tells how many were stopped', cancel_invoice('38600000-0000-0000-0000-000000000002', 'Demo account', true) = 1);
select t.check('0148: with stop: the automatic invoices end too', not (select auto_renew from memberships where id = '38400000-0000-0000-0000-000000000001'));
select t.login('38100000-0000-0000-0000-000000000002');
select t.check('0148: the player owes nothing and sees both as cancelled', t.owed() = 0 and (select count(*) = 2 and sum(due_cents) = 0 from my_payments where display_status = 'cancelled'));
select t.check('0148: a player cannot open it again', t.raises($$select reopen_invoice('38600000-0000-0000-0000-000000000001')$$));
select t.login('38100000-0000-0000-0000-000000000001');
select reopen_invoice('38600000-0000-0000-0000-000000000001');
select t.check('0148: opened again: owed as before', (select owed_cents = 2000 from fee_overview() where player_id = '38500000-0000-0000-0000-000000000002'));
select t.check('0148: only a cancelled one opens again', t.raises($$select reopen_invoice('38600000-0000-0000-0000-000000000001')$$));
select record_invoice_payment('38600000-0000-0000-0000-000000000001');
select t.check('0148: paid: refused without the confirmation', t.raises($$select cancel_invoice('38600000-0000-0000-0000-000000000001', 'Demo account')$$));
select cancel_invoice('38600000-0000-0000-0000-000000000001', 'Demo account', false, true);
select t.check('0148: paid by mistake: cancelled, nothing counts as paid', (select status::text = 'cancelled' and paid_cents = 0 and paid_at is null from payments where id = '38600000-0000-0000-0000-000000000001') and not exists (select 1 from payment_receipts where payment_id = '38600000-0000-0000-0000-000000000001'));
select reopen_invoice('38600000-0000-0000-0000-000000000001');
update payments set status = 'paid', paid_at = now(), provider = 'mobilepay' where id = '38600000-0000-0000-0000-000000000001';
select t.check('0148: money from MobilePay: always refused', t.raises($$select cancel_invoice('38600000-0000-0000-0000-000000000001', 'Demo account', false, true)$$));
rollback;
