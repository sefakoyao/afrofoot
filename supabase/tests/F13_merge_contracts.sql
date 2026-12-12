-- 0096 Merging two accounts that both have a live contract for the same dates. Uses the t.* helpers of 10_rls.sql.
begin;
insert into auth.users (id, email, phone, raw_user_meta_data) values
 ('fd000000-0000-0000-0000-000000000001', 'mc-admin@example.test', null, '{"first_name":"Mc","last_name":"Admin"}'),
 ('fd000000-0000-0000-0000-000000000002', 'mc-keep@example.test', null, '{"first_name":"Mecid","last_name":"Sakir"}'),
 ('fd000000-0000-0000-0000-000000000003', null, '358409990003', '{"first_name":"Mecid","last_name":"Sakir"}'),
 ('fd000000-0000-0000-0000-000000000004', 'mc-k2@example.test', null, '{"first_name":"Tie","last_name":"Case"}'),
 ('fd000000-0000-0000-0000-000000000005', 'mc-r2@example.test', null, '{"first_name":"Tie","last_name":"Case"}');
update profiles set role = 'club_admin', status = 'active' where id = 'fd000000-0000-0000-0000-000000000001';
update profiles set status = 'active' where id <> 'fd000000-0000-0000-0000-000000000001' and id::text like 'fd000000%';
delete from players where profile_id::text like 'fd000000%';
insert into players (id, profile_id, first_name, last_name, date_of_birth) values
 ('fd500000-0000-0000-0000-000000000002', 'fd000000-0000-0000-0000-000000000002', 'Mecid', 'Sakir', '1999-01-01'),
 ('fd500000-0000-0000-0000-000000000003', 'fd000000-0000-0000-0000-000000000003', 'Mecid', 'Sakir', '1999-01-01'),
 ('fd500000-0000-0000-0000-000000000004', 'fd000000-0000-0000-0000-000000000004', 'Tie', 'Case', '1999-01-01'),
 ('fd500000-0000-0000-0000-000000000005', 'fd000000-0000-0000-0000-000000000005', 'Tie', 'Case', '1999-01-01');
insert into player_contracts (id, player_id, title, years, starts_on, ends_on, body) values
 ('fd600000-0000-0000-0000-000000000002', 'fd500000-0000-0000-0000-000000000002', 'Kept sent', 1, '2032-01-01', '2032-12-31', repeat('Agreement text. ', 4)),
 ('fd600000-0000-0000-0000-000000000003', 'fd500000-0000-0000-0000-000000000003', 'Other signed', 1, '2032-01-01', '2032-12-31', repeat('Agreement text. ', 4)),
 ('fd600000-0000-0000-0000-000000000004', 'fd500000-0000-0000-0000-000000000004', 'Tie kept', 1, '2032-01-01', '2032-12-31', repeat('Agreement text. ', 4)),
 ('fd600000-0000-0000-0000-000000000005', 'fd500000-0000-0000-0000-000000000005', 'Tie other', 1, '2032-03-01', '2033-02-28', repeat('Agreement text. ', 4)),
 ('fd600000-0000-0000-0000-000000000006', 'fd500000-0000-0000-0000-000000000005', 'Later, no overlap', 1, '2034-01-01', '2034-12-31', repeat('Agreement text. ', 4));
update player_contracts set status = 'sent' where id::text like 'fd600000%';
-- the player signed the one on their phone account
select t.login('fd000000-0000-0000-0000-000000000003');
select public.sign_contract('fd600000-0000-0000-0000-000000000003', 'Mecid Sakir');

select t.login('fd000000-0000-0000-0000-000000000001');
select t.check('the merge goes through and reports the closed contract',
  (merge_accounts('fd000000-0000-0000-0000-000000000002', 'fd000000-0000-0000-0000-000000000003', true) ->> 'contracts_closed')::int = 1);
select t.admin();
select t.check('the signed contract stays and moves to the kept player', (select status = 'player_signed' and player_id = 'fd500000-0000-0000-0000-000000000002' from player_contracts where id = 'fd600000-0000-0000-0000-000000000003'));
select t.check('the only-sent one is cancelled', (select status = 'cancelled' and cancelled_at is not null from player_contracts where id = 'fd600000-0000-0000-0000-000000000002'));
select t.check('… its text and seal unchanged', (select body_sha256 = encode(sha256(convert_to(body, 'UTF8')), 'hex') from player_contracts where id = 'fd600000-0000-0000-0000-000000000002'));

-- now activate the signed one, then a tie (both sent) on another person
select t.login('fd000000-0000-0000-0000-000000000001');
update player_contracts set status = 'active' where id = 'fd600000-0000-0000-0000-000000000003';
select t.check('a tie keeps the kept account''s contract; a contract for other dates is left alone',
  (merge_accounts('fd000000-0000-0000-0000-000000000004', 'fd000000-0000-0000-0000-000000000005', true) ->> 'contracts_closed')::int = 1);
select t.admin();
select t.check('… kept one still sent', (select status = 'sent' from player_contracts where id = 'fd600000-0000-0000-0000-000000000004'));
select t.check('… other one cancelled', (select status = 'cancelled' from player_contracts where id = 'fd600000-0000-0000-0000-000000000005'));
select t.check('… the later contract moved and stays sent', (select status = 'sent' and player_id = 'fd500000-0000-0000-0000-000000000004' from player_contracts where id = 'fd600000-0000-0000-0000-000000000006'));

-- an active contract on the removed account beats a sent one on the kept account
insert into auth.users (id, email, raw_user_meta_data) values ('fd000000-0000-0000-0000-000000000006', 'mc-k3@example.test', '{"first_name":"Mecid","last_name":"Sakir"}');
update profiles set status = 'active' where id = 'fd000000-0000-0000-0000-000000000006';
insert into players (id, profile_id, first_name, last_name) values ('fd500000-0000-0000-0000-000000000006', 'fd000000-0000-0000-0000-000000000006', 'Mecid', 'Sakir');
insert into player_contracts (id, player_id, title, years, starts_on, ends_on, body) values
 ('fd600000-0000-0000-0000-000000000007', 'fd500000-0000-0000-0000-000000000006', 'Newer sent', 1, '2032-06-01', '2033-05-31', repeat('Agreement text. ', 4));
update player_contracts set status = 'sent' where id = 'fd600000-0000-0000-0000-000000000007';
select t.login('fd000000-0000-0000-0000-000000000001');
select t.check('active beats sent', (merge_accounts('fd000000-0000-0000-0000-000000000006', 'fd000000-0000-0000-0000-000000000002', true) ->> 'contracts_closed')::int = 1);
select t.admin();
select t.check('… the active contract stays active on the kept player', (select status = 'active' and player_id = 'fd500000-0000-0000-0000-000000000006' from player_contracts where id = 'fd600000-0000-0000-0000-000000000003'));
select t.check('… the sent one is cancelled', (select status = 'cancelled' from player_contracts where id = 'fd600000-0000-0000-0000-000000000007'));
rollback;
