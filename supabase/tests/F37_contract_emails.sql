-- 0147 Email to the player when a contract waits for their signature. Uses the t.* helpers of 10_rls.sql.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('37100000-0000-0000-0000-000000000001', 'ce-admin@example.test', '{"first_name":"Ce","last_name":"Admin"}'),
 ('37100000-0000-0000-0000-000000000002', 'ce-player@example.test', '{"first_name":"Paula","last_name":"Player"}'),
 ('37100000-0000-0000-0000-000000000003', 'ce-pending@example.test', '{"first_name":"Pen","last_name":"Ding"}');
update profiles set role = 'club_admin', status = 'active' where id = '37100000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active', locale = 'fi', reminder_emails = false where id = '37100000-0000-0000-0000-000000000002';
update profiles set role = 'player', status = 'pending' where id = '37100000-0000-0000-0000-000000000003';
delete from players where profile_id::text like '37100000%';
insert into players (id, profile_id, first_name, last_name, date_of_birth) values
 ('37500000-0000-0000-0000-000000000002', '37100000-0000-0000-0000-000000000002', 'Paula', 'Player', '1990-01-01'),
 ('37500000-0000-0000-0000-000000000003', '37100000-0000-0000-0000-000000000003', 'Pen', 'Ding', '1990-01-01');
create or replace function t.cmail(c uuid) returns text language sql security definer as $$
  select string_agg(to_email || ' ' || locale || ' ' || status, ',') from email_outbox where kind = 'contract_sent' and ref_id = c $$;
select t.login('37100000-0000-0000-0000-000000000001');
insert into player_contracts (id, player_id, title, years, starts_on, ends_on, body) select ('37700000-0000-0000-0000-00000000000' || n)::uuid, p::uuid, 'Ce contract', 1, date '2027-03-01', date '2027-11-30', repeat('Secret terms. ', 10)
  from (values (1, '37500000-0000-0000-0000-000000000002'), (2, '37500000-0000-0000-0000-000000000002'), (3, '37500000-0000-0000-0000-000000000003')) v(n, p);
select t.check('0147: a draft sends no email', t.cmail('37700000-0000-0000-0000-000000000001') is null);
update player_contracts set status = 'sent' where id = '37700000-0000-0000-0000-000000000001';
select t.check('0147: sent: the player gets one, in Finnish, also with reminders off', t.cmail('37700000-0000-0000-0000-000000000001') = 'ce-player@example.test fi queued');
select t.check('0147: links to the contract, nothing from its text', (select body_text like '%/me/contract/37700000-0000-0000-0000-000000000001%' and body_text not like '%Secret%' and body_html not like '%Secret%' and body_text like 'Hei Paula,%' from email_outbox where ref_id = '37700000-0000-0000-0000-000000000001'));
select t.check('0147: a second contract for the same dates is still refused', t.raises($$update player_contracts set status = 'sent' where id = '37700000-0000-0000-0000-000000000002'$$));
select t.login('37100000-0000-0000-0000-000000000002');
select decline_contract('37700000-0000-0000-0000-000000000001', '');
select t.login('37100000-0000-0000-0000-000000000001');
select t.check('0147: declined before the email left: dropped', t.cmail('37700000-0000-0000-0000-000000000001') is null);
update player_contracts set status = 'sent' where id = '37700000-0000-0000-0000-000000000002';
select t.check('0147: after a decline the next contract can be sent and is emailed', t.cmail('37700000-0000-0000-0000-000000000002') like 'ce-player%');
update player_contracts set status = 'sent' where id = '37700000-0000-0000-0000-000000000003';
select t.check('0147: an account that is not active gets no email', t.cmail('37700000-0000-0000-0000-000000000003') is null);
rollback;
