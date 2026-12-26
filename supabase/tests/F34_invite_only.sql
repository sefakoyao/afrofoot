-- 0133: accounts by invitation only, the check before approving, declining. Uses the t.* helpers of 10_rls.sql.
begin;
alter table auth.users add column if not exists raw_app_meta_data jsonb default '{}';   -- as in Supabase Auth
update signup_settings set invite_only = true;
\set tok '''aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'''
select t.check('no invitation: account refused', t.raises($$insert into auth.users (id, email) values ('f3400000-0000-0000-0000-000000000001', 'a@f34.test')$$));
select t.check('unknown link: account refused', t.raises($$insert into auth.users (id, email, raw_user_meta_data) values ('f3400000-0000-0000-0000-000000000001', 'a@f34.test', '{"invite":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"}')$$));
insert into tryout_requests (id, first_name, last_name, date_of_birth, email, phone, position, lives_in_finland) values
 ('f3400000-0000-0000-0000-0000000000b1', 'Try', 'Out', '2000-01-01', 'try@f34.test', '+358401234599', 'forward', true);
insert into signup_invites (token, first_name, last_name, email, locale, request_id) values (:tok, 'Try', 'Out', 'try@f34.test', 'fi', 'f3400000-0000-0000-0000-0000000000b1');
select t.check('open link gives what to fill in', (signup_invite(:tok)) ->> 'state' = 'open' and (signup_invite(:tok)) ->> 'email' = 'try@f34.test');
select t.check('a wrong link says nothing', signup_invite('zz') = '{"state":"unknown"}'::jsonb and signup_invite(null) = '{"state":"unknown"}'::jsonb);
-- the address alone is not enough, unless Google has checked it
select t.check('email of an invitation without its link: refused', t.raises($$insert into auth.users (id, email) values ('f3400000-0000-0000-0000-000000000001', 'try@f34.test')$$));
insert into auth.users (id, email, raw_user_meta_data) values ('f3400000-0000-0000-0000-000000000001', 'typo@f34.test', jsonb_build_object('first_name', 'Try', 'last_name', 'Out', 'invite', :tok));
select t.check('invited account: pending player in the invitation''s language', (select role || ':' || status || ':' || locale from profiles where id = 'f3400000-0000-0000-0000-000000000001') = 'player:pending:fi');
select t.check('a typing mistake does not burn the link', signup_invite(:tok) ->> 'state' = 'open');
insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values ('f3400000-0000-0000-0000-000000000002', 'try@f34.test', jsonb_build_object('first_name', 'Try', 'last_name', 'Out', 'invite', :tok), now());
select t.check('used link closed, nothing about the person', signup_invite(:tok) = '{"state":"used"}'::jsonb);
select t.check('used link: second account refused', t.raises($$insert into auth.users (id, email, raw_user_meta_data) values ('f3400000-0000-0000-0000-000000000003', 'c@f34.test', '{"invite":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}')$$));
insert into signup_invites (token, expires_at) values (repeat('c', 64), now() - interval '1 minute'), (repeat('d', 64), now() + interval '1 day');
update signup_invites set purpose = 'coach' where token = repeat('d', 64);
select t.check('expired link refused', signup_invite(repeat('c', 64)) ->> 'state' = 'expired' and t.raises($$insert into auth.users (id, email, raw_user_meta_data) values ('f3400000-0000-0000-0000-000000000003', 'c@f34.test', jsonb_build_object('invite', repeat('c', 64)))$$));
insert into auth.users (id, email, raw_user_meta_data) values ('f3400000-0000-0000-0000-000000000004', 'coach@f34.test', jsonb_build_object('invite', repeat('d', 64)));
select t.check('coach invitation: pending coach', (select role || ':' || status from profiles where id = 'f3400000-0000-0000-0000-000000000004') = 'coach:pending');

insert into signup_invites (first_name, email, purpose) values ('Goo', 'goo@f34.test', 'helper');
select t.check('Google account without an invitation: refused', t.raises($$insert into auth.users (id, email, raw_app_meta_data) values ('f3400000-0000-0000-0000-000000000006', 'other@f34.test', '{"provider":"google"}')$$));
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data, email_confirmed_at) values ('f3400000-0000-0000-0000-000000000006', 'Goo@f34.test', '{"full_name":"Goo Gle"}', '{"provider":"google"}', now());
select t.check('Google account with the invited address: let in, invitation used', (select used_by = 'f3400000-0000-0000-0000-000000000006' from signup_invites where email = 'goo@f34.test') and (select status = 'pending' from profiles where email = 'goo@f34.test'));

-- who may see and do what
insert into signup_invites (token, email, locale) values (repeat('e', 64), 'mail@f34.test', 'ar');
insert into signup_settings values (true, false) on conflict (id) do update set invite_only = false;
insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values
 ('f3400000-0000-0000-0000-0000000000aa', 'admin@f34.test', '{"first_name":"Ad","last_name":"Min"}', now()), ('f3400000-0000-0000-0000-0000000000cc', 'plain@f34.test', '{"first_name":"Pl","last_name":"Ain"}', now()),
 ('f3400000-0000-0000-0000-000000000005', 'stranger@f34.test', '{"first_name":"Str","last_name":"Anger"}', now());
select t.check('switched off: open sign-up works again', exists (select 1 from profiles where email = 'stranger@f34.test'));
update signup_settings set invite_only = true;
update profiles set role = 'club_admin', status = 'active' where id = 'f3400000-0000-0000-0000-0000000000aa';
update profiles set status = 'active' where id = 'f3400000-0000-0000-0000-0000000000cc';
select t.login('f3400000-0000-0000-0000-0000000000cc');
select t.check('a member sees no invitations', (select count(*) from signup_invites) = 0);
select t.check('a member cannot invite', t.raises($$insert into signup_invites (first_name) values ('x')$$));
select t.check('a member cannot check an account', t.raises($$select account_check('f3400000-0000-0000-0000-000000000002')$$));
select t.check('a member cannot decline an account', t.raises($$select decline_account('f3400000-0000-0000-0000-000000000002')$$));
select t.check('a member cannot email an invitation', t.raises($$select email_signup_invite((select id from signup_invites limit 1), 'a', 'b')$$));
select t.login('f3400000-0000-0000-0000-0000000000aa');
select t.check('admin: the invitation and the tryout request behind an account', (select v -> 'invite' ->> 'purpose' = 'player' and v -> 'tryouts' -> 0 ->> 'match' = 'invite' and (v ->> 'email_confirmed')::boolean and jsonb_array_length(v -> 'tryouts') = 1
  from account_check('f3400000-0000-0000-0000-000000000002') v));
select t.check('admin: nothing known about a stranger', (select v -> 'invite' = 'null'::jsonb and v -> 'tryouts' = '[]'::jsonb from account_check('f3400000-0000-0000-0000-000000000005') v));
insert into signup_invites (first_name) values ('New');
select t.check('admin: an invitation is made with a long random link', (select token ~ '^[0-9a-f]{64}$' and created_by = 'f3400000-0000-0000-0000-0000000000aa' from signup_invites where first_name = 'New'));
select t.check('an invitation email must contain its link', t.raises($$select email_signup_invite((select id from signup_invites where email = 'mail@f34.test'), 'Hi', 'no link')$$));
select email_signup_invite((select id from signup_invites where email = 'mail@f34.test'), 'Hi', 'https://app.example/signup?invite=' || repeat('e', 64));
select t.check('invitation email queued, right to left', exists (select 1 from email_outbox where to_email = 'mail@f34.test' and body_html like '%dir="rtl"%') and (select sent_at is not null from signup_invites where email = 'mail@f34.test'));
select t.check('an active account cannot be declined', t.raises($$select decline_account('f3400000-0000-0000-0000-0000000000cc')$$));
select decline_account('f3400000-0000-0000-0000-000000000005', 'Your account', 'Please apply for a tryout.', 'en');
select t.check('declined: account gone, email queued', not exists (select 1 from profiles where id = 'f3400000-0000-0000-0000-000000000005') and exists (select 1 from email_outbox where to_email = 'stranger@f34.test'));
select decline_account('f3400000-0000-0000-0000-000000000002');
select t.check('declined without an email; the link stays used', not exists (select 1 from email_outbox where to_email = 'try@f34.test') and signup_invite(repeat('a', 64)) ->> 'state' = 'used');
select t.admin();
select t.check('release 0.151.0 present', exists (select 1 from app_releases where version = '0.151.0'));
\i migrations/20260101000133_invite_only_signup.sql
select t.check('migration runs again, setting kept', (select invite_only from signup_settings));
rollback;
