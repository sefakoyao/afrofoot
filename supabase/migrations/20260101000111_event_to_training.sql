-- 0111 Turn an event into a training (release 0.138.0). Admin or Coach → Events → ⋯ → Edit → Type of event → Training.
-- Trainings live in their own table (training_sessions: every player of the team has a reply row), other events in
-- club_events, so a new type means a move. This function does it in one step: the training is created with the details
-- from the edit form and the event's id, answers come along (players' sign-ups become training replies, coaches'
-- answers stay answers), and the event is removed. If anything fails, nothing changes.
--  * Admins: any event. Coaches: events of a team they coach, to a team they coach (club-wide events: admins only).
--  * Not when people signed up on the website or applied for a tryout: they would lose their place without knowing.
-- Safe to run more than once.
create or replace function public.event_to_training(
  p_event uuid, p_team uuid, p_title text, p_focus text, p_starts timestamptz, p_ends timestamptz,
  p_meet timestamptz, p_meeting_point text, p_location uuid, p_public boolean
) returns uuid language plpgsql security definer set search_path = public as $$
declare e club_events; v_replies coach_replies[]; r coach_replies; v_open boolean;
begin
  select * into e from club_events where id = p_event for update;
  if e.id is null or p_team is null or not coalesce(app.is_admin()
       or (e.team_season_id is not null and app.coaches_ts(e.team_season_id) and app.coaches_ts(p_team)), false) then
    raise exception 'Not allowed to change this event' using errcode = '42501';
  end if;
  if exists (select 1 from event_signups s where s.event_id = e.id and s.source = 'website')
     or exists (select 1 from tryout_requests q where q.event_id = e.id) then
    raise exception 'People from outside the club signed up for this event' using errcode = '55000';
  end if;

  -- the trigger seed_attendance (0007) adds a waiting reply for every player of the team
  insert into training_sessions (id, team_season_id, title, focus, starts_at, ends_at, meet_at, meeting_point, location_id, public, status, created_by)
  values (e.id, p_team, p_title, p_focus, p_starts, p_ends, p_meet, p_meeting_point, p_location, p_public,
          (case when e.status = 'cancelled' then 'cancelled' else 'scheduled' end)::session_status, e.created_by);

  -- a coach cannot answer for themselves once replies are closed (0048, 0072); then those answers are left out
  v_open := app.is_admin() or (p_starts > now() and e.status = 'scheduled');
  update session_attendance a set availability = s.answer::response_status, note = left(s.note, 300)
    from event_signups s join players p on p.profile_id = s.profile_id
   where s.event_id = e.id and a.session_id = e.id and a.player_id = p.id and (v_open or p.profile_id is distinct from auth.uid());

  select array_agg(c) into v_replies from coach_replies c where c.event_kind = 'event' and c.event_id = e.id;
  delete from coach_replies where event_kind = 'event' and event_id = e.id;
  if v_open then
    foreach r in array coalesce(v_replies, '{}') loop
      insert into coach_replies (event_kind, event_id, profile_id, availability, note) values ('practice', e.id, r.profile_id, r.availability, r.note);
    end loop;
  end if;

  delete from club_events where id = e.id;
  return e.id;
end $$;
revoke all on function public.event_to_training(uuid, uuid, text, text, timestamptz, timestamptz, timestamptz, text, uuid, boolean) from public, anon;
grant execute on function public.event_to_training(uuid, uuid, text, text, timestamptz, timestamptz, timestamptz, text, uuid, boolean) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.138.0','feature','Turn an event into a training',
  'An event added as a team meeting or another type can be changed to a training: Events, Edit, Type of event, Training. The team, date, place, meeting time and answers come along, and every player of the team can reply.','2026-12-23')
on conflict (version) do nothing;
