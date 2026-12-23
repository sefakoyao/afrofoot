-- 0112 Emails when something is cancelled or restored (app.tell_cancelled). Uses the t.* helpers of 10_rls.sql.
begin;
create or replace function t.service() returns void language plpgsql as $$ begin execute 'reset role'; perform set_config('request.jwt.claim.sub', '', true); end $$;
insert into auth.users (id, email, raw_user_meta_data) values
 ('28100000-0000-0000-0000-000000000001', 'cn-admin@example.test', '{"first_name":"Cn","last_name":"Admin"}'),
 ('28100000-0000-0000-0000-000000000002', 'cn-coach@example.test', '{"first_name":"Cn","last_name":"Coach"}'),
 ('28100000-0000-0000-0000-000000000003', 'cn-player@example.test', '{"first_name":"Paula","last_name":"Player"}'),
 ('28100000-0000-0000-0000-000000000004', 'cn-left@example.test', '{"first_name":"Cn","last_name":"Left"}'),
 ('28100000-0000-0000-0000-000000000005', 'cn-other@example.test', '{"first_name":"Cn","last_name":"Other"}'),
 ('28100000-0000-0000-0000-000000000006', 'cn-pending@example.test', '{"first_name":"Cn","last_name":"Pending"}');
update profiles set role = 'club_admin', status = 'active' where id = '28100000-0000-0000-0000-000000000001';
update profiles set role = 'coach', status = 'active' where id = '28100000-0000-0000-0000-000000000002';
update profiles set role = 'player', status = 'active' where id in ('28100000-0000-0000-0000-000000000003', '28100000-0000-0000-0000-000000000004', '28100000-0000-0000-0000-000000000005');
update profiles set role = 'player', status = 'pending' where id = '28100000-0000-0000-0000-000000000006';
update profiles set locale = 'fi', reminder_emails = false where id = '28100000-0000-0000-0000-000000000003';
insert into seasons (id, name, starts_on, ends_on) values ('28200000-0000-0000-0000-000000000001', 'Cn season', current_date - 30, current_date + 300);
insert into teams (id, name, slug) values ('28300000-0000-0000-0000-000000000001', 'Cn A', 'cn-a');
insert into team_seasons (id, team_id, season_id) values ('28400000-0000-0000-0000-000000000001', '28300000-0000-0000-0000-000000000001', '28200000-0000-0000-0000-000000000001');
insert into staff_members (id, profile_id, first_name, last_name, type) values ('28600000-0000-0000-0000-000000000002', '28100000-0000-0000-0000-000000000002', 'Cn', 'Coach', 'head_coach');
insert into team_staff (team_season_id, staff_id) values ('28400000-0000-0000-0000-000000000001', '28600000-0000-0000-0000-000000000002');
delete from players where profile_id::text like '28100000%';
insert into players (id, profile_id, first_name, last_name) select ('28500000-0000-0000-0000-00000000000' || n)::uuid, ('28100000-0000-0000-0000-00000000000' || n)::uuid, 'Cn', 'P' || n from unnest(array[3, 4, 5, 6]) n;
insert into team_players (team_season_id, player_id, left_on) values
 ('28400000-0000-0000-0000-000000000001', '28500000-0000-0000-0000-000000000003', null),
 ('28400000-0000-0000-0000-000000000001', '28500000-0000-0000-0000-000000000004', current_date),
 ('28400000-0000-0000-0000-000000000001', '28500000-0000-0000-0000-000000000006', null);
insert into locations (id, name, city) values ('28a00000-0000-0000-0000-000000000001', 'Cn Hall', 'Helsinki');
insert into training_sessions (id, team_season_id, title, starts_at, ends_at, location_id) values
 ('28700000-0000-0000-0000-000000000001', '28400000-0000-0000-0000-000000000001', 'Cn training', now() + interval '2 days', now() + interval '2 days 1 hour', '28a00000-0000-0000-0000-000000000001'),
 ('28700000-0000-0000-0000-000000000002', '28400000-0000-0000-0000-000000000001', 'Cn past', now() - interval '2 days', now() - interval '47 hours', null);
insert into matches (id, team_season_id, opponent, kickoff_at, event_type) values ('28800000-0000-0000-0000-000000000001', '28400000-0000-0000-0000-000000000001', 'Cn Rovers', now() + interval '5 days', 'friendly');
insert into club_events (id, team_season_id, kind, title, starts_at, ends_at, signup_open) values
 ('28900000-0000-0000-0000-000000000001', null, 'tryout', 'Cn tryout', now() + interval '3 days', now() + interval '3 days 2 hours', true),
 ('28900000-0000-0000-0000-000000000002', null, 'social', 'Cn party', now() + interval '3 days', now() + interval '3 days 2 hours', true),
 ('28900000-0000-0000-0000-000000000003', null, 'meeting', 'Cn club meeting', now() + interval '3 days', now() + interval '3 days 2 hours', false);
select t.login('28100000-0000-0000-0000-000000000001'); -- only the club may decline an applicant
insert into tryout_requests (id, first_name, last_name, email, phone, position, date_of_birth, event_id, status) values
 ('28b00000-0000-0000-0000-000000000001', 'Ap', 'Plicant', 'cn-applicant@example.test', '+358401234567', 'forward', '2000-01-01', '28900000-0000-0000-0000-000000000001', 'new'),
 ('28b00000-0000-0000-0000-000000000002', 'De', 'Clined', 'cn-declined@example.test', '+358401234568', 'forward', '2000-01-01', '28900000-0000-0000-0000-000000000001', 'declined');
select t.service();
insert into event_guests (session_id, tryout_id, name) values ('28700000-0000-0000-0000-000000000001', '28b00000-0000-0000-0000-000000000002', 'De Clined');
insert into event_signups (event_id, source, answer, first_name, last_name, email, locale) values
 ('28900000-0000-0000-0000-000000000002', 'website', 'yes', 'Vi', 'Sitor', 'cn-visitor@example.test', 'fr'),
 ('28900000-0000-0000-0000-000000000002', 'website', 'no', 'No', 'Thanks', 'cn-no@example.test', 'en');
create or replace function t.mails(k text, ref uuid) returns text language sql security definer as $$
  select coalesce(string_agg(split_part(to_email::text, '@', 1), ' ' order by to_email), '') from public.email_outbox where kind = k and ref_id = ref $$;

select t.login('28100000-0000-0000-0000-000000000003');
select t.check('a player cannot cancel, and nobody is emailed', t.rows($$update training_sessions set status = 'cancelled' where id = '28700000-0000-0000-0000-000000000001'$$) = 0
  and t.mails('event_cancelled', '28700000-0000-0000-0000-000000000001') = '');

select t.login('28100000-0000-0000-0000-000000000002');
update training_sessions set title = 'Cn training B' where id = '28700000-0000-0000-0000-000000000001';
select t.check('another change sends nothing', t.mails('event_cancelled', '28700000-0000-0000-0000-000000000001') = '');
update training_sessions set status = 'cancelled' where id = '28700000-0000-0000-0000-000000000001';
select t.check('a coach cancels: active players and guests are told, not the coach, former or unapproved players', t.mails('event_cancelled', '28700000-0000-0000-0000-000000000001') = 'cn-declined cn-player');
update training_sessions set status = 'cancelled' where id = '28700000-0000-0000-0000-000000000002';
select t.check('cancelling something in the past tells nobody', t.mails('event_cancelled', '28700000-0000-0000-0000-000000000002') = '');

select t.login('28100000-0000-0000-0000-000000000001');
select t.check('the email is in the member''s language, with the name and place', exists (select 1 from email_outbox where ref_id = '28700000-0000-0000-0000-000000000001' and to_email = 'cn-player@example.test'
  and locale = 'fi' and subject like 'Peruttu: Cn training B, %' and body_text like 'Hei Paula,%Cn Hall, Helsinki%/me%'));
update training_sessions set status = 'scheduled' where id = '28700000-0000-0000-0000-000000000001';
select t.check('restored before sending: nobody hears anything', t.mails('event_cancelled', '28700000-0000-0000-0000-000000000001') = '' and t.mails('event_restored', '28700000-0000-0000-0000-000000000001') = '');
update training_sessions set status = 'cancelled' where id = '28700000-0000-0000-0000-000000000001';
select t.check('an admin cancels: the coach is told too', t.mails('event_cancelled', '28700000-0000-0000-0000-000000000001') = 'cn-coach cn-declined cn-player');
select t.service();
update email_outbox set status = 'delivered' where ref_id = '28700000-0000-0000-0000-000000000001' and to_email <> 'cn-coach@example.test';
select t.login('28100000-0000-0000-0000-000000000001');
update training_sessions set status = 'scheduled' where id = '28700000-0000-0000-0000-000000000001';
select t.check('restored after sending: only those who were told get "back on"', t.mails('event_restored', '28700000-0000-0000-0000-000000000001') = 'cn-declined cn-player');
update training_sessions set status = 'cancelled' where id = '28700000-0000-0000-0000-000000000001';
select t.check('cancelled again: everyone is told again', t.mails('event_cancelled', '28700000-0000-0000-0000-000000000001') = 'cn-coach cn-declined cn-player');

update matches set status = 'cancelled' where id = '28800000-0000-0000-0000-000000000001';
select t.check('a game: the team is told, with the opponent in the member''s language', t.mails('event_cancelled', '28800000-0000-0000-0000-000000000001') = 'cn-coach cn-player'
  and exists (select 1 from email_outbox where ref_id = '28800000-0000-0000-0000-000000000001' and subject like 'Peruttu: Ottelu vs Cn Rovers, %'));
update club_events set status = 'cancelled' where id = '28900000-0000-0000-0000-000000000001';
select t.check('a tryout: its applicants are told, not declined ones or the whole club', t.mails('event_cancelled', '28900000-0000-0000-0000-000000000001') = 'cn-applicant');
update club_events set status = 'cancelled' where id = '28900000-0000-0000-0000-000000000002';
select t.check('an event with sign-up: only those who said yes', t.mails('event_cancelled', '28900000-0000-0000-0000-000000000002') = 'cn-visitor');
update club_events set status = 'cancelled' where id = '28900000-0000-0000-0000-000000000003';
select t.check('a whole-club event without sign-up: every active member but the one who cancelled',
  t.mails('event_cancelled', '28900000-0000-0000-0000-000000000003') ~ 'cn-coach.*cn-left.*cn-other.*cn-player' and t.mails('event_cancelled', '28900000-0000-0000-0000-000000000003') !~ 'cn-admin|cn-pending');
select t.check('every language has both emails', (select count(*) from email_templates where kind in ('event_cancelled', 'event_restored')) = 8);
rollback;
