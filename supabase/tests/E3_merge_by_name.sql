-- 0078 Merge two accounts of one person that share no email or phone but have the same name; contracts move too.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('fec00000-0000-0000-0000-000000000001', 'mn-admin@example.test', '{"first_name":"Mn","last_name":"Admin"}'),
 ('fec00000-0000-0000-0000-000000000002', 'mn-keep@example.test', '{"first_name":"Musa","last_name":"Sahoo"}'),
 ('fec00000-0000-0000-0000-000000000003', 'mn-dupe@example.test', '{"first_name":"musa ","last_name":" SAHOO"}'),
 ('fec00000-0000-0000-0000-000000000004', 'mn-other@example.test', '{"first_name":"Musa","last_name":"Other"}');
update profiles set role = 'club_admin', status = 'active' where id = 'fec00000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id in ('fec00000-0000-0000-0000-000000000002', 'fec00000-0000-0000-0000-000000000003', 'fec00000-0000-0000-0000-000000000004');
delete from players where profile_id in ('fec00000-0000-0000-0000-000000000002', 'fec00000-0000-0000-0000-000000000003', 'fec00000-0000-0000-0000-000000000004');
insert into players (id, profile_id, first_name, last_name, date_of_birth) values
 ('fec50000-0000-0000-0000-000000000002', 'fec00000-0000-0000-0000-000000000002', 'Musa', 'Sahoo', '1999-01-01'),
 ('fec50000-0000-0000-0000-000000000003', 'fec00000-0000-0000-0000-000000000003', 'Musa', 'Sahoo', '1999-01-01'),
 ('fec50000-0000-0000-0000-000000000004', 'fec00000-0000-0000-0000-000000000004', 'Musa', 'Other', null);
-- the kept account has a draft; the duplicate a sent contract (as for a player added by hand before signing up)
insert into player_contracts (id, player_id, title, years, starts_on, ends_on, body) values
 ('fec60000-0000-0000-0000-000000000002', 'fec50000-0000-0000-0000-000000000002', 'Mn draft', 1, '2031-12-01', '2032-10-31', repeat('Draft agreement text. ', 4)),
 ('fec60000-0000-0000-0000-000000000003', 'fec50000-0000-0000-0000-000000000003', 'Mn sent', 1, '2031-12-01', '2032-10-31', repeat('Sent agreement text. ', 4));
update player_contracts set status = 'sent' where id = 'fec60000-0000-0000-0000-000000000003';
create temp table mn_before as select body_sha256, sent_at from player_contracts where id = 'fec60000-0000-0000-0000-000000000003';
grant select on mn_before to authenticated;

select t.login('fec00000-0000-0000-0000-000000000004');
select t.check('a player cannot merge by name', t.raises($$select merge_accounts('fec00000-0000-0000-0000-000000000002', 'fec00000-0000-0000-0000-000000000003', true)$$));

select t.login('fec00000-0000-0000-0000-000000000001');
select t.check('no shared contact and no confirmation: refused as before', t.raises($$select merge_accounts('fec00000-0000-0000-0000-000000000002', 'fec00000-0000-0000-0000-000000000003')$$));
select t.check('confirmed but the names differ: refused', t.raises($$select merge_accounts('fec00000-0000-0000-0000-000000000002', 'fec00000-0000-0000-0000-000000000004', true)$$));
select t.check('outside a merge a sent contract still cannot change player', t.raises($$update player_contracts set player_id = 'fec50000-0000-0000-0000-000000000002' where id = 'fec60000-0000-0000-0000-000000000003'$$));
select t.check('confirmed, same name (case and spaces ignored): merged', (merge_accounts('fec00000-0000-0000-0000-000000000002', 'fec00000-0000-0000-0000-000000000003', p_same_name => true) ->> 'shared') = 'name: Musa Sahoo');
select t.check('…the sent contract moved to the kept player', (select player_id = 'fec50000-0000-0000-0000-000000000002' and status = 'sent' from player_contracts where id = 'fec60000-0000-0000-0000-000000000003'));
select t.check('…its text, fingerprint and sent date unchanged', (select c.body_sha256 = b.body_sha256 and c.sent_at = b.sent_at from player_contracts c, mn_before b where c.id = 'fec60000-0000-0000-0000-000000000003'));
select t.check('…the kept draft is still there', (select player_id from player_contracts where id = 'fec60000-0000-0000-0000-000000000002') = 'fec50000-0000-0000-0000-000000000002');
select t.check('…the duplicate account and player are gone', not exists (select 1 from profiles where id = 'fec00000-0000-0000-0000-000000000003') and not exists (select 1 from players where id = 'fec50000-0000-0000-0000-000000000003'));
select t.check('…logged as a merge by name', (select shared from account_merges where removed_profile_id = 'fec00000-0000-0000-0000-000000000003') = 'name: Musa Sahoo');
select t.check('after the merge, contracts are locked again', t.raises($$update player_contracts set player_id = 'fec50000-0000-0000-0000-000000000004' where id = 'fec60000-0000-0000-0000-000000000003'$$));
select t.login('fec00000-0000-0000-0000-000000000004');
select set_config('app.merging', 'on', true);
update player_contracts set player_id = 'fec50000-0000-0000-0000-000000000004' where id = 'fec60000-0000-0000-0000-000000000003';
select t.login('fec00000-0000-0000-0000-000000000001');
select t.check('a non-admin who sets the merge setting still moves no contract', (select player_id from player_contracts where id = 'fec60000-0000-0000-0000-000000000003') = 'fec50000-0000-0000-0000-000000000002');
rollback;
