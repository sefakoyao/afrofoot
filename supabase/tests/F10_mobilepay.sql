-- 0093 MobilePay attempts and the public invoice lookup. Uses the t.* helpers of 10_rls.sql.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('fa000000-0000-0000-0000-000000000001', 'mp-admin@example.test', '{"first_name":"Mp","last_name":"Admin"}'),
 ('fa000000-0000-0000-0000-000000000002', 'mp-player@example.test', '{"first_name":"Mp","last_name":"Player"}');
update profiles set role = 'club_admin', status = 'active' where id = 'fa000000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id = 'fa000000-0000-0000-0000-000000000002';
insert into players (id, profile_id, first_name, last_name, status) values
 ('fa500000-0000-0000-0000-000000000002', 'fa000000-0000-0000-0000-000000000002', 'Mp', 'Player', 'active');
insert into payments (id, player_id, amount_cents, method, status, due_on, invoice_number, reference) values
 ('fa600000-0000-0000-0000-000000000001', 'fa500000-0000-0000-0000-000000000002', 4000, 'invoice', 'pending', current_date + 10, '2099-00001', '990013'),
 ('fa600000-0000-0000-0000-000000000002', 'fa500000-0000-0000-0000-000000000002', 2500, 'invoice', 'pending', current_date - 5, '2099-00002', '990026'),
 ('fa600000-0000-0000-0000-000000000003', 'fa500000-0000-0000-0000-000000000002', 1000, 'invoice', 'pending', current_date + 10, '2099-00003', '990039');

-- the public lookup
select t.anon();
select t.check('anyone finds an open invoice by its number', (select open_cents from public.lookup_invoice('2099-00001')) = 4000);
select t.check('… or by its reference number, spaces ignored', (select invoice_number from public.lookup_invoice(' 99 0013 ')) = '2099-00001');
select t.check('an overdue invoice says so', (select overdue from public.lookup_invoice('2099-00002')));
select t.check('an unknown number finds nothing', not exists (select 1 from public.lookup_invoice('2099-99999')));
select t.check('too short a code finds nothing', not exists (select 1 from public.lookup_invoice('1')));
select t.check('the lookup returns no name', not exists (select 1 from information_schema.routines r join information_schema.parameters a on a.specific_name = r.specific_name
  where r.routine_name = 'lookup_invoice' and a.parameter_name ~ 'name' and a.parameter_name <> 'invoice_number'));
select t.check('the public cannot read attempts', t.raises($$select * from online_payments$$));
select t.check('the public cannot start an attempt', t.raises($$select public.begin_online_payment('fa600000-0000-0000-0000-000000000001', 'afc-test-0001')$$));
select t.check('the public cannot mark an invoice paid through MobilePay', t.raises($$select public.settle_online_payment('afc-test-0001', 4000)$$));

-- a signed-in player cannot either
select t.login('fa000000-0000-0000-0000-000000000002');
select t.check('a player cannot start an attempt', t.raises($$select public.begin_online_payment('fa600000-0000-0000-0000-000000000001', 'afc-test-0001')$$));
select t.check('a player cannot settle an attempt', t.raises($$select public.settle_online_payment('afc-test-0001', 4000)$$));
select t.check('a player cannot write attempts', t.raises($$insert into online_payments (payment_id, reference, amount_cents) values ('fa600000-0000-0000-0000-000000000001', 'afc-test-0009', 1)$$));

-- the server (service role)
select t.admin();
set local role service_role;
select t.check('the server starts an attempt for what is owed', public.begin_online_payment('fa600000-0000-0000-0000-000000000001', 'afc-test-0001') = 4000);
select t.check('a bad reference is refused', t.raises($$select public.begin_online_payment('fa600000-0000-0000-0000-000000000001', 'bad ref!')$$));
select t.check('the same reference cannot be used twice', t.raises($$select public.begin_online_payment('fa600000-0000-0000-0000-000000000001', 'afc-test-0001')$$));
select t.check('the state is kept', public.mark_online_payment('afc-test-0001', 'authorized', 'psp-1') = 'authorized');
select t.check('an unknown state is refused', t.raises($$select public.mark_online_payment('afc-test-0001', 'captured')$$));
select t.check('more than the attempt cannot be captured', t.raises($$select public.settle_online_payment('afc-test-0001', 4001)$$));
select t.check('the captured money is recorded', public.settle_online_payment('afc-test-0001', 4000, 'psp-1') = 'captured');
reset role;
select t.check('the invoice is paid', (select status = 'paid' and paid_cents = 4000 and provider = 'mobilepay' and provider_ref = 'afc-test-0001' from payments where id = 'fa600000-0000-0000-0000-000000000001'));
select t.check('a receipt is recorded', (select count(*) from payment_receipts where payment_id = 'fa600000-0000-0000-0000-000000000001' and amount_cents = 4000 and note = 'MobilePay afc-test-0001') = 1);
select t.check('settling again changes nothing', (select public.settle_online_payment('afc-test-0001', 4000)) = 'captured'
  and (select count(*) from payment_receipts where payment_id = 'fa600000-0000-0000-0000-000000000001') = 1);
set local role service_role;
select t.check('a captured attempt is not changed back', public.mark_online_payment('afc-test-0001', 'aborted') = 'captured');
select t.check('a paid invoice cannot start an attempt', t.raises($$select public.begin_online_payment('fa600000-0000-0000-0000-000000000001', 'afc-test-0002')$$));

-- paid by bank meanwhile: the money must go back
select t.check('second attempt', public.begin_online_payment('fa600000-0000-0000-0000-000000000003', 'afc-test-0003') = 1000);
select t.login('fa000000-0000-0000-0000-000000000001');
select public.record_invoice_payment('fa600000-0000-0000-0000-000000000003');
select t.admin();
set local role service_role;
select t.check('money for an invoice paid meanwhile is flagged for a refund', public.settle_online_payment('afc-test-0003', 1000) = 'refund_needed');
reset role;
select t.check('… and not recorded twice', (select paid_cents from payments where id = 'fa600000-0000-0000-0000-000000000003') = 1000
  and (select count(*) from payment_receipts where payment_id = 'fa600000-0000-0000-0000-000000000003') = 1);

-- the paid invoice in the lookup, the admin reads attempts
select t.anon();
select t.check('a paid invoice shows as paid with nothing open', (select is_paid and open_cents = 0 from public.lookup_invoice('2099-00001')));
select t.login('fa000000-0000-0000-0000-000000000002');
select t.check('a player does not see attempts', (select count(*) from online_payments) = 0);
select t.login('fa000000-0000-0000-0000-000000000001');
select t.check('an admin sees the attempts', (select count(*) from online_payments where reference like 'afc-test-%') = 2);
select t.check('an admin cannot change an attempt', t.raises($$update online_payments set state = 'captured' where reference = 'afc-test-0003'$$));
select t.admin();
select t.check('attempts are in the audit trail', exists (select 1 from audit_log where table_name = 'online_payments' and (new_data ->> 'reference') = 'afc-test-0001'));
rollback;
