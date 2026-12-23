-- 0115 Accepted tryout applicants join the training held at the same time (release 0.142.0).
-- When a tryout and a training overlap, the tryout's accepted applicants are added to the training as attendees
-- (event_guests, 0077), so coaches see them in the replies and mark them present. It follows every change: an applicant
-- accepted or declined, a tryout or training added, moved, cancelled or restored.
--  * A tryout of a team: that team's trainings. A whole-club tryout: trainings at the same place (or with no place set on
--    one of the two). An adult is never added to a junior team's training.
--  * Added this way (event_guests.auto) they are also taken off again when it no longer applies, unless their attendance
--    was marked. People added by hand are never touched, and someone staff took off is not put back.
--  * An email about a cancelled training does not go to them: the tryout is their event, and tells them itself (0112).
-- A problem here never stops the change that caused it. Safe to run more than once.
alter table event_guests add column if not exists auto boolean not null default false;

-- applicants staff took off a training
create table if not exists event_guest_removed (
  session_id uuid not null references training_sessions(id) on delete cascade,
  tryout_id uuid not null references tryout_requests(id) on delete cascade,
  removed_at timestamptz not null default now(),
  primary key (session_id, tryout_id)
);
alter table event_guest_removed enable row level security;   -- no policies: only the functions below use it
revoke all on event_guest_removed from anon, authenticated;

create or replace function app.remember_guest_removed() returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- not when the training or the application itself is deleted, nor when the function below takes someone off
  if coalesce(current_setting('app.guest_sync', true), '') <> 'on'
     and exists (select 1 from training_sessions where id = old.session_id) and exists (select 1 from tryout_requests where id = old.tryout_id) then
    insert into event_guest_removed (session_id, tryout_id) values (old.session_id, old.tryout_id) on conflict do nothing;
  end if;
  return null;
end $$;
revoke all on function app.remember_guest_removed() from public, anon, authenticated;
drop trigger if exists remember_removed on event_guests;
create trigger remember_removed after delete on event_guests for each row
  when (old.session_id is not null and old.tryout_id is not null) execute function app.remember_guest_removed();

-- who belongs at which training that is not over yet
create or replace function app.tryout_guests() returns table (session_id uuid, tryout_id uuid, name text)
language sql stable security definer set search_path = public as $$
  select distinct s.id, q.id, left(btrim(q.first_name || ' ' || q.last_name), 120)
    from club_events e
    join training_sessions s on s.starts_at < e.ends_at and s.ends_at > e.starts_at
    join team_seasons ts on ts.id = s.team_season_id
    join teams tm on tm.id = ts.team_id
    join tryout_requests q on q.status = 'accepted'
    left join club_events own on own.id = q.event_id
    cross join lateral (select (e.starts_at at time zone 'Europe/Helsinki')::date as d) day
   where e.kind = 'tryout' and e.status = 'scheduled' and s.status = 'scheduled' and s.ends_at > now()
     and case when e.team_season_id is not null then s.team_season_id = e.team_season_id
              else coalesce(s.location_id = e.location_id, true) end
     and not (tm.category = 'junior' and q.date_of_birth <= day.d - interval '18 years')
     -- the date they applied for, unless they were invited for another day
     and case when q.tryout_on is null or q.tryout_on = (own.starts_at at time zone 'Europe/Helsinki')::date then q.event_id = e.id
              else q.tryout_on = day.d end
$$;
revoke all on function app.tryout_guests() from public, anon, authenticated;

create or replace function app.sync_tryout_guests() returns void language plpgsql security definer set search_path = public as $$
begin
  perform set_config('app.guest_sync', 'on', true);
  -- a cancelled training keeps its list, in case it is restored
  delete from event_guests g using training_sessions s
   where s.id = g.session_id and g.auto and g.attendance is null and s.ends_at > now() and s.status <> 'cancelled'
     and not exists (select 1 from app.tryout_guests() x where x.session_id = g.session_id and x.tryout_id = g.tryout_id);
  insert into event_guests (session_id, tryout_id, name, auto)
  select x.session_id, x.tryout_id, x.name, true from app.tryout_guests() x
   where not exists (select 1 from event_guest_removed r where r.session_id = x.session_id and r.tryout_id = x.tryout_id)
  on conflict do nothing;
  perform set_config('app.guest_sync', '', true);
end $$;
revoke all on function app.sync_tryout_guests() from public, anon, authenticated;

create or replace function app.on_tryout_guests() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform app.sync_tryout_guests();
  return null;
exception when others then
  perform set_config('app.guest_sync', '', true);
  raise warning 'tryout applicants not added to trainings: %', sqlerrm;
  return null;
end $$;
revoke all on function app.on_tryout_guests() from public, anon, authenticated;

drop trigger if exists tryout_guests on tryout_requests;
create trigger tryout_guests after insert or update of status, tryout_on, event_id on tryout_requests for each statement execute function app.on_tryout_guests();
drop trigger if exists tryout_guests on club_events;
create trigger tryout_guests after insert or delete or update of kind, status, starts_at, ends_at, team_season_id, location_id on club_events
  for each statement execute function app.on_tryout_guests();
drop trigger if exists tryout_guests on training_sessions;
create trigger tryout_guests after insert or update of status, starts_at, ends_at, team_season_id, location_id on training_sessions
  for each statement execute function app.on_tryout_guests();

-- As in 0112, except that applicants added by the functions above are not told about the training.
create or replace function app.tell_cancelled() returns trigger language plpgsql security definer set search_path = public as $$
declare
  v jsonb := to_jsonb(new);
  v_ts uuid := (v ->> 'team_season_id')::uuid;
  v_start timestamptz := coalesce(v ->> 'starts_at', v ->> 'kickoff_at')::timestamptz;
  v_label text := coalesce(v ->> 'title', v ->> 'opponent');
  v_kind text := case when new.status::text = 'cancelled' then 'event_cancelled' else 'event_restored' end;
  v_app text := coalesce(app.email_setting('app_url'), 'https://app.afrofoot.club');
  v_site text := coalesce(app.email_setting('site_url'), 'https://www.afrofoot.club') || '/calendar';
  v_place text; v_game text; r record;
begin
  if v_start <= now() then return new; end if;
  select concat_ws(', ', l.name, l.address, l.city) into v_place from locations l where l.id = (v ->> 'location_id')::uuid;

  if v_kind = 'event_restored' then
    -- not sent yet: nobody needs to know
    delete from email_outbox where kind = 'event_cancelled' and ref_id = new.id and status = 'queued';
  end if;

  for r in
    with people as (
      -- the team: players and coaches
      select p.id as profile_id, p.email::text as email, p.first_name, p.locale, v_app || '/me' as link, 1 as rank
        from team_players tp join players pl on pl.id = tp.player_id join profiles p on p.id = pl.profile_id
       where tp.team_season_id = v_ts and tp.left_on is null and p.status = 'active'
      union all
      select p.id, p.email::text, p.first_name, p.locale, v_app || '/coach', 2
        from team_staff t join staff_members s on s.id = t.staff_id and s.active join profiles p on p.id = s.profile_id
       where t.team_season_id = v_ts and p.status = 'active'
      union all
      -- guests of a training or game
      select null, coalesce(q.email, n.email)::text, coalesce(q.first_name, n.first_name), coalesce(q.locale, n.locale), v_site, 3
        from event_guests g left join tryout_requests q on q.id = g.tryout_id left join player_enrolments n on n.id = g.enrolment_id
       where new.id in (g.session_id, g.match_id) and g.availability <> 'no' and not g.auto  -- 0115: the tryout itself tells its applicants
      union all
      -- an event's sign-ups and tryout applicants
      select p.id, coalesce(s.email, p.email)::text, coalesce(p.first_name, s.first_name), coalesce(p.locale, s.locale),
             case when p.id is null then v_site else v_app || '/me' end, 3
        from event_signups s left join profiles p on p.id = s.profile_id
       where tg_table_name = 'club_events' and s.event_id = new.id and s.answer = 'yes'
      union all
      select null, q.email::text, q.first_name, q.locale, v_site, 3
        from tryout_requests q where tg_table_name = 'club_events' and q.event_id = new.id and q.status not in ('declined', 'archived')
      union all
      -- a whole-club event without sign-ups
      select p.id, p.email::text, p.first_name, p.locale, v_app || '/me', 4
        from profiles p
       where tg_table_name = 'club_events' and v_ts is null and v ->> 'kind' <> 'tryout' and not (v ->> 'signup_open')::boolean
         and not exists (select 1 from event_signups s where s.event_id = new.id) and p.status = 'active'
    ), told as (
      select lower(o.to_email::text) as email from email_outbox o
       where o.kind = 'event_cancelled' and o.ref_id = new.id and o.status in ('sent', 'delivered')
    )
    select distinct on (lower(x.email)) x.* from people x
     where x.email is not null and x.profile_id is distinct from auth.uid()
       and (v_kind = 'event_cancelled' or lower(x.email) in (select email from told))
     order by lower(x.email), x.rank
  loop
    v_game := null;
    if tg_table_name = 'matches' then
      select app.fill(t.subject, jsonb_build_object('opponent', v_label)) into v_game from email_templates t
       where t.kind = 'label_game' and t.locale = case when r.locale in ('en', 'fi', 'fr', 'ar') then r.locale else 'en' end;
    end if;
    perform app.queue_email(v_kind, r.email, r.locale, jsonb_build_object(
      'name', coalesce(nullif(btrim(r.first_name), ''), ''), 'event', coalesce(v_game, v_label),
      'when', to_char(v_start at time zone 'Europe/Helsinki', 'DD.MM.YYYY HH24:MI'), 'place', coalesce(v_place, '')), new.id, r.profile_id, r.link);
  end loop;

  -- each email goes out once per event (unique kind, ref_id, address): the finished round makes room for a next one
  update email_outbox set ref_id = gen_random_uuid()
   where kind = case v_kind when 'event_restored' then 'event_cancelled' else 'event_restored' end and ref_id = new.id;
  return new;
exception when others then
  raise warning 'cancel emails for % failed: %', new.id, sqlerrm;
  return new;
end $$;
revoke all on function app.tell_cancelled() from public, anon, authenticated;

-- trainings and tryouts already in the calendar
select app.sync_tryout_guests();

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.142.0','feature','Tryout players in the training, and admins on a team''s staff',
  'Accepted tryout applicants are added to a training held at the same time as the tryout, and taken off when that changes. Admins can be put on a team''s staff and then answer for its trainings, games and events on the Admin home page.','2026-12-24')
on conflict (version) do nothing;
