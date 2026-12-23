-- 0083 Emails about invoices: a new invoice, and reminders 3 days before, on the due day and the day after.
begin;
set local timezone = 'Europe/Helsinki'; -- the reminders count Helsinki days: current_date must too, also just after midnight
insert into auth.users (id, email, raw_user_meta_data) values
 ('ff200000-0000-0000-0000-000000000001', 'ie-player@example.test', '{"first_name":"Ivy","last_name":"Email"}'),
 ('ff200000-0000-0000-0000-000000000002', 'ie-exempt@example.test', '{"first_name":"Ezra","last_name":"Exempt"}'),
 ('ff200000-0000-0000-0000-000000000003', 'ie-pending@example.test', '{"first_name":"Pia","last_name":"Pending"}');
update profiles set role = 'player', status = 'active', locale = 'fi' where id = 'ff200000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id = 'ff200000-0000-0000-0000-000000000002';
update profiles set role = 'player', status = 'pending' where id = 'ff200000-0000-0000-0000-000000000003';
insert into players (id, profile_id, first_name, last_name, fee_exempt_until) values
 ('ff210000-0000-0000-0000-000000000001', 'ff200000-0000-0000-0000-000000000001', 'Ivy', 'Email', null),
 ('ff210000-0000-0000-0000-000000000002', 'ff200000-0000-0000-0000-000000000002', 'Ezra', 'Exempt', '2030-01-01'),
 ('ff210000-0000-0000-0000-000000000003', 'ff200000-0000-0000-0000-000000000003', 'Pia', 'Pending', null)
 on conflict (profile_id) do update set fee_exempt_until = excluded.fee_exempt_until;

-- a new invoice with its title line (the email goes at the end of the transaction: forced here)
insert into payments (id, player_id, amount_cents, method, status, due_on, notes) values
 ('ff220000-0000-0000-0000-000000000001', 'ff210000-0000-0000-0000-000000000001', 2000, 'invoice', 'pending', current_date + 9, 'balance invoice'),
 ('ff220000-0000-0000-0000-000000000002', 'ff210000-0000-0000-0000-000000000002', 2000, 'invoice', 'pending', current_date + 9, 'balance invoice'),
 ('ff220000-0000-0000-0000-000000000003', 'ff210000-0000-0000-0000-000000000003', 2000, 'invoice', 'pending', current_date + 9, 'balance invoice');
insert into payment_lines (payment_id, position, description, unit_price_cents, kind) values
 ('ff220000-0000-0000-0000-000000000001', 1, 'Membership fee – December 2026', 2000, 'balance');
set constraints all immediate;
set constraints all deferred;
select t.check('a new invoice emails the player, in their language, with the title and amount', (select count(*) from email_outbox where kind = 'invoice_new' and to_email = 'ie-player@example.test' and locale = 'fi' and subject = 'Uusi lasku: Membership fee – December 2026' and body_text like '%20,00 €%') = 1);
select t.check('…with the button to pay in the app', (select body_text like '%/me/membership%' from email_outbox where kind = 'invoice_new' and to_email = 'ie-player@example.test'));
select t.check('not to a player exempt from fees', (select count(*) from email_outbox where kind like 'invoice%' and to_email = 'ie-exempt@example.test') = 0);
select t.check('not to an account that is not approved', (select count(*) from email_outbox where kind like 'invoice%' and to_email = 'ie-pending@example.test') = 0);

-- reminders: 3 days before, on the day, the day after; nothing in between
select t.check('nine days before: no reminder', app.queue_invoice_reminders(now()) = 0);
select t.check('3 days before: one reminder', app.queue_invoice_reminders(now() + interval '6 days') = 1);
select t.check('…only once', app.queue_invoice_reminders(now() + interval '6 days') = 0);
select t.check('on the due day: one reminder', app.queue_invoice_reminders(now() + interval '9 days') = 1);
select t.check('the day after: the overdue email', app.queue_invoice_reminders(now() + interval '10 days') = 1);
select t.check('…with the link to the website (paying stays possible there)', (select body_text like '%afrofoot.club/fi/membership%' from email_outbox where kind = 'invoice_overdue' and to_email = 'ie-player@example.test'));
select t.check('two days after: nothing more', app.queue_invoice_reminders(now() + interval '11 days') = 0);

-- paid (or nothing owed): no reminder
insert into payments (id, player_id, amount_cents, method, status, due_on, notes) values ('ff220000-0000-0000-0000-000000000004', 'ff210000-0000-0000-0000-000000000001', 3500, 'invoice', 'pending', current_date + 3, 'balance invoice');
update payments set status = 'paid', paid_at = now(), paid_cents = amount_cents where id = 'ff220000-0000-0000-0000-000000000004';
select t.check('a paid invoice gets no reminder', app.queue_invoice_reminders(now()) = 0);
select t.check('the amount still owed is shown (part payment)', app.money(1250, 'en') = '€12.50' and app.money(1250, 'fr') = '12,50 €');
rollback;
