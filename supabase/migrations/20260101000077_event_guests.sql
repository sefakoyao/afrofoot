-- 0077 Guests at trainings and games (Admin and Coach → Events). Release 0.83.0.
-- Admins (and the team's coaches) add people who are not club players yet to a training or a game: a try-out or join
-- applicant, or a walk-in typed by name. They count as signed in and can be marked present like players.
-- (Club players who were not invited are added as ordinary replies, and admins already answer for players who cannot
-- sign in themselves: guard_event_reply, migration 0029.) Players never see the guests. Safe to run more than once.

create table if not exists event_guests (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references training_sessions(id) on delete cascade,
  match_id uuid references matches(id) on delete cascade,
  tryout_id uuid references tryout_requests(id) on delete cascade,
  enrolment_id uuid,                                               -- player_enrolments (0015), when installed
  name text not null check (char_length(btrim(name)) between 2 and 120),
  availability response_status not null default 'yes',
  attendance attendance_status,
  note text check (char_length(note) <= 300),
  added_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check ((session_id is null) <> (match_id is null)),
  check (tryout_id is null or enrolment_id is null)
);
create unique index if not exists event_guests_one_tryout on event_guests (coalesce(session_id, match_id), tryout_id) where tryout_id is not null;
create unique index if not exists event_guests_one_enrolment on event_guests (coalesce(session_id, match_id), enrolment_id) where enrolment_id is not null;
create index if not exists event_guests_session on event_guests (session_id) where session_id is not null;
create index if not exists event_guests_match on event_guests (match_id) where match_id is not null;

-- the team of the guest's training or game
create or replace function app.guest_team(p_session uuid, p_match uuid) returns uuid language sql stable security definer set search_path = public as $$
  select coalesce((select team_season_id from training_sessions where id = p_session), (select team_season_id from matches where id = p_match))
$$;
revoke all on function app.guest_team(uuid, uuid) from public, anon;
grant execute on function app.guest_team(uuid, uuid) to authenticated;

alter table event_guests enable row level security;
revoke all on event_guests from anon;
drop policy if exists guests_staff on event_guests;
create policy guests_staff on event_guests for all to authenticated
  using (app.is_admin() or app.coaches_ts(app.guest_team(session_id, match_id)))
  with check (app.is_admin() or app.coaches_ts(app.guest_team(session_id, match_id)));
drop trigger if exists audit on event_guests;
create trigger audit after insert or update or delete on event_guests for each row execute function app.audit('redact');

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.83.0','feature','Sign players in and add attendees',
  'On Events, admins and the team''s coaches sign players in or out for them (for example a player who cannot use the app) and add attendees by hand: club players who were not invited, try-out or join applicants, or a walk-in by name.','2026-11-28')
on conflict (version) do nothing;
