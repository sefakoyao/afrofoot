-- 0099 Event sign-ups, tryout dates, reminders. Uses the t.* helpers of 10_rls.sql.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('f1600000-0000-0000-0000-000000000001', 'su-admin@example.test', '{"first_name":"Su","last_name":"Admin"}'),
 ('f1600000-0000-0000-0000-000000000002', 'su-player@example.test', '{"first_name":"Sanna","last_name":"Player"}'),
 ('f1600000-0000-0000-0000-000000000003', 'su-other@example.test', '{"first_name":"Olli","last_name":"Other"}'),
 ('f1600000-0000-0000-0000-000000000004', 'su-pending@example.test', '{"first_name":"Pia","last_name":"Pending"}');
update profiles set role = 'club_admin', status = 'active' where id = 'f1600000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id in ('f1600000-0000-0000-0000-000000000002', 'f1600000-0000-0000-0000-000000000003');
update profiles set role = 'player', status = 'pending' where id = 'f1600000-0000-0000-0000-000000000004';
select t.admin();
insert into club_events (id, kind, title, starts_at, ends_at, public, signup_open, signup_limit) values
 ('f1610000-0000-0000-0000-000000000001', 'social', 'Su Party', now() + interval '3 days', now() + interval '3 days 3 hours', true, true, 2),
 ('f1610000-0000-0000-0000-000000000002', 'meeting', 'Su Closed', now() + interval '3 days', now() + interval '3 days 1 hour', true, false, null),
 ('f1610000-0000-0000-0000-000000000003', 'tryout', 'Su Tryout', now() + interval '5 days', now() + interval '5 days 2 hours', true, true, 2),
 ('f1610000-0000-0000-0000-000000000004', 'camp', 'Su Members camp', now() + interval '4 days', now() + interval '4 days 5 hours', false, true, null),
 ('f1610000-0000-0000-0000-000000000005', 'social', 'Su Deadline passed', now() + interval '3 days', now() + interval '3 days 2 hours', true, true, null);
update club_events set signup_closes_at = now() - interval '1 hour' where id = 'f1610000-0000-0000-0000-000000000005';

select t.check('a tryout is a kind of event', exists (select 1 from club_events where id = 'f1610000-0000-0000-0000-000000000003' and kind = 'tryout'));
select t.check('an unknown kind is still refused', t.raises($$insert into club_events (kind, title, starts_at, ends_at) values ('party', 'x x', now() + interval '1 day', now() + interval '1 day 1 hour')$$));
select t.check('a limit of 0 places is refused', t.raises($$update club_events set signup_limit = 0 where id = 'f1610000-0000-0000-0000-000000000001'$$));
select t.check('sign-up cannot close after the event ends', t.raises($$update club_events set signup_closes_at = ends_at + interval '1 minute' where id = 'f1610000-0000-0000-0000-000000000001'$$));

-- members in the app
select t.login('f1600000-0000-0000-0000-000000000002');
select t.check('a member signs up for an open club event', t.rows($$insert into event_signups (event_id, source, profile_id, answer) values ('f1610000-0000-0000-0000-000000000001', 'member', 'f1600000-0000-0000-0000-000000000002', 'yes')$$) = 1);
select t.check('their name is taken from their profile', (select first_name from event_signups where profile_id = 'f1600000-0000-0000-0000-000000000002' and event_id = 'f1610000-0000-0000-0000-000000000001') = 'Sanna');
select t.check('a member changes their answer to no', t.rows($$update event_signups set answer = 'no' where profile_id = 'f1600000-0000-0000-0000-000000000002' and event_id = 'f1610000-0000-0000-0000-000000000001'$$) = 1);
select t.check('a member cannot answer twice', t.raises($$insert into event_signups (event_id, source, profile_id) values ('f1610000-0000-0000-0000-000000000001', 'member', 'f1600000-0000-0000-0000-000000000002')$$));
select t.check('a member cannot sign up someone else', t.raises($$insert into event_signups (event_id, source, profile_id) values ('f1610000-0000-0000-0000-000000000002', 'member', 'f1600000-0000-0000-0000-000000000003')$$));
select t.check('sign-up closed: refused', t.raises($$insert into event_signups (event_id, source, profile_id) values ('f1610000-0000-0000-0000-000000000002', 'member', 'f1600000-0000-0000-0000-000000000002')$$));
select t.check('sign-up deadline passed: refused', t.raises($$insert into event_signups (event_id, source, profile_id) values ('f1610000-0000-0000-0000-000000000005', 'member', 'f1600000-0000-0000-0000-000000000002')$$));
select t.check('members sign up for members-only events too', t.rows($$insert into event_signups (event_id, source, profile_id) values ('f1610000-0000-0000-0000-000000000004', 'member', 'f1600000-0000-0000-0000-000000000002')$$) = 1);
select t.check('a tryout takes applications, not member sign-ups', t.raises($$insert into event_signups (event_id, source, profile_id) values ('f1610000-0000-0000-0000-000000000003', 'member', 'f1600000-0000-0000-0000-000000000002')$$));
select t.check('a member cannot add a website sign-up directly', t.raises($$insert into event_signups (event_id, source, first_name, last_name, email) values ('f1610000-0000-0000-0000-000000000001', 'website', 'A', 'B', 'a@example.test')$$));
select t.check('a member cannot move their answer to another event', t.raises($$update event_signups set event_id = 'f1610000-0000-0000-0000-000000000005' where profile_id = 'f1600000-0000-0000-0000-000000000002' and event_id = 'f1610000-0000-0000-0000-000000000004'$$));
select t.login('f1600000-0000-0000-0000-000000000003');
select t.check('a member does not see others'' answers', (select count(*) from event_signups) = 0);
select t.check('the other member takes a place', t.rows($$insert into event_signups (event_id, source, profile_id) values ('f1610000-0000-0000-0000-000000000001', 'member', 'f1600000-0000-0000-0000-000000000003')$$) = 1);
select t.login('f1600000-0000-0000-0000-000000000004');
select t.check('a member waiting for approval cannot sign up', t.raises($$insert into event_signups (event_id, source, profile_id) values ('f1610000-0000-0000-0000-000000000001', 'member', 'f1600000-0000-0000-0000-000000000004')$$));

-- the website
select t.anon();
select t.check('the website lists public events open for sign-up', (select count(*) from public_open_events where id in ('f1610000-0000-0000-0000-000000000001', 'f1610000-0000-0000-0000-000000000003')) = 2);
select t.check('closed, members-only and past-deadline events are not listed', (select count(*) from public_open_events where id in ('f1610000-0000-0000-0000-000000000002', 'f1610000-0000-0000-0000-000000000004', 'f1610000-0000-0000-0000-000000000005')) = 0);
select t.check('places left are shown', (select spots_left from public_open_events where id = 'f1610000-0000-0000-0000-000000000001') = 1);
select t.check('a visitor signs up on the website', public.sign_up_for_event('f1610000-0000-0000-0000-000000000001', 'Wanda', 'Web', 'wanda@example.test', '+358401234567', 'Bringing a friend?', 'fi') = 'ok');
select t.check('the same email again answers ok (no probing)', public.sign_up_for_event('f1610000-0000-0000-0000-000000000001', 'Wanda', 'Web', 'WANDA@example.test', null, null, 'fi') = 'ok');
select t.check('a full event refuses more sign-ups', public.sign_up_for_event('f1610000-0000-0000-0000-000000000001', 'Ville', 'Visitor', 'ville@example.test', null, null, 'en') = 'full');
select t.check('a closed event refuses sign-ups', public.sign_up_for_event('f1610000-0000-0000-0000-000000000002', 'Ville', 'Visitor', 'ville@example.test', null, null, 'en') = 'closed');
select t.check('a members-only event refuses website sign-ups', public.sign_up_for_event('f1610000-0000-0000-0000-000000000004', 'Ville', 'Visitor', 'ville@example.test', null, null, 'en') = 'closed');
select t.check('a tryout refuses website sign-ups (it takes applications)', public.sign_up_for_event('f1610000-0000-0000-0000-000000000003', 'Ville', 'Visitor', 'ville@example.test', null, null, 'en') = 'closed');
select t.check('a phone without the country code is refused', t.raises($$select public.sign_up_for_event('f1610000-0000-0000-0000-000000000005', 'Ville', 'Visitor', 'v2@example.test', '0401234567', null, 'en')$$));
select t.check('anon cannot read sign-ups', t.raises($$select count(*) from event_signups$$));
select t.check('anon cannot insert sign-ups directly', t.raises($$insert into event_signups (event_id, source, first_name, last_name, email) values ('f1610000-0000-0000-0000-000000000001', 'website', 'A', 'B', 'a@example.test')$$));

-- tryout applications for a date
select t.check('an applicant applies for a tryout date', t.rows($$insert into tryout_requests (first_name, last_name, date_of_birth, email, phone, position, locale, lives_in_finland, event_id)
  values ('Aki', 'Applicant', '2000-01-01', 'aki@example.test', '+358401111111', 'forward', 'fi', true, 'f1610000-0000-0000-0000-000000000003')$$) = 1);
select t.check('a second applicant takes the last place', t.rows($$insert into tryout_requests (first_name, last_name, date_of_birth, email, phone, position, locale, lives_in_finland, event_id)
  values ('Bea', 'Applicant', '2001-01-01', 'bea@example.test', '+358402222222', 'goalkeeper', 'en', true, 'f1610000-0000-0000-0000-000000000003')$$) = 1);
select t.check('a full tryout refuses more applications', t.raises($$insert into tryout_requests (first_name, last_name, date_of_birth, email, phone, position, locale, lives_in_finland, event_id)
  values ('Cid', 'Applicant', '2002-01-01', 'cid@example.test', '+358403333333', 'defender', 'en', true, 'f1610000-0000-0000-0000-000000000003')$$));
select t.check('an application cannot point at an event that is not a tryout', t.raises($$insert into tryout_requests (first_name, last_name, date_of_birth, email, phone, position, locale, lives_in_finland, event_id)
  values ('Dan', 'Applicant', '2002-01-01', 'dan@example.test', '+358404444444', 'defender', 'en', true, 'f1610000-0000-0000-0000-000000000001')$$));
select t.check('an application without a date still works', t.rows($$insert into tryout_requests (first_name, last_name, date_of_birth, email, phone, position, locale, lives_in_finland)
  values ('Eve', 'Applicant', '2002-01-01', 'eve@example.test', '+358405555555', 'defender', 'en', true)$$) = 1);

select t.admin();
update tryout_requests set status = 'declined' where email = 'bea@example.test';
select t.check('a declined applicant frees the place', app.event_signup_state('f1610000-0000-0000-0000-000000000003') = 'open');
select t.check('an admin may add a sign-up to a full event', t.rows($$insert into event_signups (event_id, source, first_name, last_name, email) values ('f1610000-0000-0000-0000-000000000001', 'website', 'Extra', 'Guest', 'extra@example.test')$$) = 1);

-- emails
select t.check('the website sign-up got a confirmation email', exists (select 1 from email_outbox where kind = 'event_signup' and to_email = 'wanda@example.test' and locale = 'fi' and subject like 'Ilmoittautuminen%Su Party'));
update tryout_requests set status = 'accepted' where email = 'aki@example.test';
update club_events set starts_at = date_trunc('day', now() at time zone 'Europe/Helsinki') at time zone 'Europe/Helsinki' + interval '1 day 18 hours',
                       ends_at = date_trunc('day', now() at time zone 'Europe/Helsinki') at time zone 'Europe/Helsinki' + interval '1 day 20 hours'
 where id in ('f1610000-0000-0000-0000-000000000001', 'f1610000-0000-0000-0000-000000000003');
select t.check('the day before, reminders are queued', app.queue_event_reminders() = 4);
select t.check('reminders go to members who said yes', exists (select 1 from email_outbox where kind = 'event_reminder' and to_email = 'su-other@example.test'));
select t.check('… not to members who said no', not exists (select 1 from email_outbox where kind = 'event_reminder' and to_email = 'su-player@example.test'));
select t.check('… to website sign-ups and accepted applicants', (select count(*) from email_outbox where kind = 'event_reminder' and to_email in ('wanda@example.test', 'aki@example.test', 'extra@example.test')) = 3);
select t.check('… not to declined applicants', not exists (select 1 from email_outbox where kind = 'event_reminder' and to_email = 'bea@example.test'));
select t.check('reminders are sent once', app.queue_event_reminders() = 0);

select t.login('f1600000-0000-0000-0000-000000000001');
select t.check('an admin sees all sign-ups', (select count(*) from event_signups where event_id = 'f1610000-0000-0000-0000-000000000001') = 4);
select t.check('an admin removes a sign-up', t.rows($$delete from event_signups where email = 'extra@example.test'$$) = 1);
select t.admin();
select t.check('the changes are in the audit trail', exists (select 1 from audit_log where table_name = 'event_signups'));
delete from club_events where id = 'f1610000-0000-0000-0000-000000000003';
select t.check('deleting a tryout date keeps the applications', (select count(*) from tryout_requests where email in ('aki@example.test', 'bea@example.test') and event_id is null) = 2);
rollback;
