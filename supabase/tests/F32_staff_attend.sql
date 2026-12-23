-- 0116 Admins answer for whole-club events, and are told when one is cancelled. Uses the t.* helpers of 10_rls.sql.
begin;
insert into auth.users (id, email, raw_user_meta_data) select ('32100000-0000-0000-0000-00000000000' || n)::uuid, 'sa-' || n || '@example.test', '{"first_name":"Sa","last_name":"Test"}' from generate_series(1, 4) n;
update profiles set role = 'club_admin', status = 'active' where id::text like '32100000%' and right(id::text, 1) <> '4';
update profiles set role = 'coach', status = 'active' where id = '32100000-0000-0000-0000-000000000004';
insert into club_events (id, kind, title, starts_at, ends_at, signup_open) values ('32900000-0000-0000-0000-000000000001', 'tryout', 'Sa tryout', now() + interval '3 days', now() + interval '3 days 1 hour', true);
select t.login('32100000-0000-0000-0000-000000000004');
select t.check('a coach cannot answer for a whole-club event', t.raises($$insert into coach_replies (event_kind, event_id, availability) values ('event', '32900000-0000-0000-0000-000000000001', 'yes')$$));
select t.login('32100000-0000-0000-0000-000000000001');
insert into coach_replies (event_kind, event_id, availability) values ('event', '32900000-0000-0000-0000-000000000001', 'yes');
insert into coach_replies (event_kind, event_id, profile_id, availability) values ('event', '32900000-0000-0000-0000-000000000001', '32100000-0000-0000-0000-000000000002', 'no');
select t.check('an admin answers for a whole-club tryout, also for another admin', (select count(*) from coach_replies where event_id = '32900000-0000-0000-0000-000000000001') = 2);
select t.login('32100000-0000-0000-0000-000000000003');
update club_events set status = 'cancelled' where id = '32900000-0000-0000-0000-000000000001';
select t.admin();
select t.check('cancelled: the admin who was coming is told', exists (select 1 from email_outbox where kind = 'event_cancelled' and to_email = 'sa-1@example.test'));
select t.check('… the one who said no is not', not exists (select 1 from email_outbox where kind = 'event_cancelled' and to_email in ('sa-2@example.test', 'sa-3@example.test')));
rollback;
