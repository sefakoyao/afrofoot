-- 0095 A merge keeps both ways to sign in; different names merge once confirmed. Uses the t.* helpers of 10_rls.sql.
begin;
insert into auth.users (id, email, phone, raw_user_meta_data) values
 ('fc000000-0000-0000-0000-000000000001', 'ml-admin@example.test', null, '{"first_name":"Ml","last_name":"Admin"}'),
 ('fc000000-0000-0000-0000-000000000002', 'ml-email@example.test', null, '{"first_name":"Mecid","last_name":"Sakir"}'),
 ('fc000000-0000-0000-0000-000000000003', null, '358401110001', '{"first_name":"Mecid","last_name":"Sakir"}'),
 ('fc000000-0000-0000-0000-000000000004', null, '358401110002', '{"first_name":"Komlan","last_name":"Agbowadan"}'),
 ('fc000000-0000-0000-0000-000000000005', 'ml-herve@example.test', null, '{"first_name":"Herventu''s","last_name":"Agbo"}'),
 ('fc000000-0000-0000-0000-000000000006', 'ml-two@example.test', '358401110006', '{"first_name":"Two","last_name":"Ways"}'),
 ('fc000000-0000-0000-0000-000000000007', 'ml-two-b@example.test', '358401110007', '{"first_name":"Two","last_name":"Ways"}');
update auth.users set encrypted_password = '$2a$10$emailpasswordhash', email_confirmed_at = now() where id in ('fc000000-0000-0000-0000-000000000002', 'fc000000-0000-0000-0000-000000000005');
update auth.users set encrypted_password = '$2a$10$random-otp-password', phone_confirmed_at = now() where id in ('fc000000-0000-0000-0000-000000000003', 'fc000000-0000-0000-0000-000000000004');
insert into auth.identities (user_id, provider, provider_id) values
 ('fc000000-0000-0000-0000-000000000002', 'email', 'fc000000-0000-0000-0000-000000000002'),
 ('fc000000-0000-0000-0000-000000000003', 'phone', 'fc000000-0000-0000-0000-000000000003'),
 ('fc000000-0000-0000-0000-000000000005', 'email', 'fc000000-0000-0000-0000-000000000005'),
 ('fc000000-0000-0000-0000-000000000005', 'google', 'google-sub-ml-5');
update profiles set role = 'club_admin', status = 'active' where id = 'fc000000-0000-0000-0000-000000000001';
update profiles set phone = '+358401110001' where id = 'fc000000-0000-0000-0000-000000000003';
update profiles set phone = '+358 40 111 0001' where id = 'fc000000-0000-0000-0000-000000000002';
update profiles set status = 'active' where id in ('fc000000-0000-0000-0000-000000000002', 'fc000000-0000-0000-0000-000000000003', 'fc000000-0000-0000-0000-000000000004', 'fc000000-0000-0000-0000-000000000005');

select t.login('fc000000-0000-0000-0000-000000000002');
select t.check('a player cannot move logins', t.raises($$select app.carry_logins('fc000000-0000-0000-0000-000000000002', 'fc000000-0000-0000-0000-000000000003')$$));

-- email account kept, phone account merged in: the phone moves to the email login
select t.login('fc000000-0000-0000-0000-000000000001');
select t.check('the merge reports the phone carried over',
  (merge_accounts('fc000000-0000-0000-0000-000000000002', 'fc000000-0000-0000-0000-000000000003') -> 'logins' ->> 'phone') = '+358401110001');
select t.admin();
select t.check('the kept login signs in with the phone too', (select phone = '358401110001' and phone_confirmed_at is not null and email = 'ml-email@example.test' from auth.users where id = 'fc000000-0000-0000-0000-000000000002'));
select t.check('… and keeps its password', (select encrypted_password = '$2a$10$emailpasswordhash' from auth.users where id = 'fc000000-0000-0000-0000-000000000002'));
select t.check('… with a phone identity', exists (select 1 from auth.identities where user_id = 'fc000000-0000-0000-0000-000000000002' and provider = 'phone'));
select t.check('the removed login is gone', not exists (select 1 from auth.users where id = 'fc000000-0000-0000-0000-000000000003'));

-- phone account kept, email account (different name) merged in: email, password and Google move to the phone login
select t.login('fc000000-0000-0000-0000-000000000001');
select t.check('different names without confirmation: refused', t.raises($$select merge_accounts('fc000000-0000-0000-0000-000000000004', 'fc000000-0000-0000-0000-000000000005')$$));
select t.check('different names, confirmed: merged and logged',
  (merge_accounts('fc000000-0000-0000-0000-000000000004', 'fc000000-0000-0000-0000-000000000005', p_same_name => true) ->> 'shared') = 'confirmed: Herventu''s Agbo = Komlan Agbowadan');
select t.admin();
select t.check('the phone login now has the email address', (select email = 'ml-herve@example.test' and email_confirmed_at is not null and phone = '358401110002' from auth.users where id = 'fc000000-0000-0000-0000-000000000004'));
select t.check('… and the password', (select encrypted_password = '$2a$10$emailpasswordhash' from auth.users where id = 'fc000000-0000-0000-0000-000000000004'));
select t.check('… and the Google link', exists (select 1 from auth.identities where user_id = 'fc000000-0000-0000-0000-000000000004' and provider = 'google' and provider_id = 'google-sub-ml-5'));
select t.check('… and an email identity', exists (select 1 from auth.identities where user_id = 'fc000000-0000-0000-0000-000000000004' and provider = 'email' and identity_data ->> 'email' = 'ml-herve@example.test'));
select t.check('the profile shows the email', (select email::text = 'ml-herve@example.test' from profiles where id = 'fc000000-0000-0000-0000-000000000004'));
select t.check('the merge log says it was confirmed', exists (select 1 from account_merges where removed_profile_id = 'fc000000-0000-0000-0000-000000000005' and shared like 'confirmed:%'));

-- both logins have an email and a phone: the kept ones stay, the others are reported
select t.login('fc000000-0000-0000-0000-000000000001');
select t.check('what cannot be carried is reported',
  (select l ->> 'lost_email' = 'ml-two-b@example.test' and l ->> 'lost_phone' = '+358401110007'
     from (select merge_accounts('fc000000-0000-0000-0000-000000000006', 'fc000000-0000-0000-0000-000000000007', p_same_name => true) -> 'logins' as l) x));
select t.admin();
select t.check('the kept login is unchanged', (select email = 'ml-two@example.test' and phone = '358401110006' from auth.users where id = 'fc000000-0000-0000-0000-000000000006'));
rollback;
