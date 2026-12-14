-- 0099 Editable events with sign-up, tryout dates and invitations (release 0.111.0).
--  * Club events (0034) can be opened for sign-up, with an optional closing time and number of places.
--    Members answer "I'm in" / "Can't" in the app; public events also take sign-ups from the website (name, email,
--    phone), through public.sign_up_for_event only. Both are kept in event_signups.
--  * A new kind of event, "tryout": its website sign-up is the tryout application form (tryout_requests.event_id), so
--    each application belongs to a tryout date. The club accepts or declines applicants in Admin → Requests.
--  * Emails (where the email outbox of 0048 is installed): a confirmation to each website sign-up and, the day before,
--    a reminder to everyone who signed up and to the accepted tryout applicants of that date.
-- Safe to run more than once.

-- ===== club events: tryout kind, sign-up settings =====
alter table club_events drop constraint if exists club_events_kind_check;
alter table club_events add constraint club_events_kind_check check (kind in ('meeting', 'social', 'tournament', 'camp', 'tryout', 'other'));
alter table club_events add column if not exists signup_open boolean not null default false;
alter table club_events add column if not exists signup_closes_at timestamptz;
alter table club_events add column if not exists signup_limit int;
alter table club_events drop constraint if exists club_events_signup_limit;
alter table club_events add constraint club_events_signup_limit check (signup_limit is null or signup_limit between 1 and 1000);
alter table club_events drop constraint if exists club_events_signup_closes;
alter table club_events add constraint club_events_signup_closes check (signup_closes_at is null or signup_closes_at <= ends_at);

-- ===== sign-ups =====
create table if not exists event_signups (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references club_events(id) on delete cascade,
  source text not null check (source in ('member', 'website')),
  profile_id uuid references profiles(id) on delete cascade,
  answer text not null default 'yes' check (answer in ('yes', 'no')),
  first_name text check (char_length(btrim(first_name)) between 1 and 80),
  last_name text check (char_length(btrim(last_name)) between 1 and 80),
  email citext check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200),
  phone text check (phone is null or regexp_replace(phone, '[ ()-]', '', 'g') ~ '^\+[1-9][0-9]{6,14}$'),
  note text check (char_length(note) <= 500),
  locale text not null default 'en' check (locale in ('en', 'fi', 'fr', 'ar')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- a member answers as themselves; a website sign-up has a name and an email
  check ((source = 'member' and profile_id is not null) or (source = 'website' and profile_id is null and first_name is not null and last_name is not null and email is not null))
);
create unique index if not exists event_signups_member on event_signups (event_id, profile_id) where profile_id is not null;
create unique index if not exists event_signups_email on event_signups (event_id, lower(email::text)) where source = 'website';
create index if not exists event_signups_event on event_signups (event_id);
alter table event_signups enable row level security;
revoke all on event_signups from anon;
drop trigger if exists touch on event_signups;
create trigger touch before update on event_signups for each row execute function app.touch_updated_at();
drop trigger if exists audit on event_signups;
create trigger audit after insert or update or delete on event_signups for each row execute function app.audit('redact');

-- ===== tryout applications belong to a tryout date =====
alter table tryout_requests add column if not exists event_id uuid references club_events(id) on delete set null;
create index if not exists tryout_requests_event on tryout_requests (event_id);

-- Places taken: members and website sign-ups who said yes, and tryout applications that were not declined.
create or replace function app.event_taken(p_event uuid) returns int language sql stable security definer set search_path = public as $$
  select (select count(*) from event_signups s where s.event_id = p_event and s.answer = 'yes')::int
       + (select count(*) from tryout_requests r where r.event_id = p_event and r.status not in ('declined', 'archived'))::int
$$;
revoke all on function app.event_taken(uuid) from public;
-- the website's public_open_events calls it (a view's functions run as the visitor): a number of places, nothing else
grant execute on function app.event_taken(uuid) to anon, authenticated;

-- 'open', or why not: 'missing' | 'closed' | 'full'
create or replace function app.event_signup_state(p_event uuid) returns text language sql stable security definer set search_path = public as $$
  select case
    when e.id is null then 'missing'
    when e.status <> 'scheduled' or not e.signup_open or e.starts_at <= now() or (e.signup_closes_at is not null and e.signup_closes_at <= now()) then 'closed'
    when e.signup_limit is not null and app.event_taken(e.id) >= e.signup_limit then 'full'
    else 'open' end
  from (select 1) one left join club_events e on e.id = p_event
$$;
revoke all on function app.event_signup_state(uuid) from public, anon;
grant execute on function app.event_signup_state(uuid) to authenticated;

-- Members: their own answer, for an event they can see (club_events_read), while sign-up is open; a "yes" needs a place.
-- Admins may add, change and remove anyone at any time. The coaches of the team read their team's sign-ups.
drop policy if exists admin_all on event_signups;
create policy admin_all on event_signups for all to authenticated using (app.is_admin()) with check (app.is_admin());
drop policy if exists coach_read on event_signups;
create policy coach_read on event_signups for select to authenticated
  using (exists (select 1 from club_events e where e.id = event_id and e.team_season_id is not null and app.coaches_ts(e.team_season_id)));
drop policy if exists own_read on event_signups;
create policy own_read on event_signups for select to authenticated using (profile_id = auth.uid());
drop policy if exists own_insert on event_signups;
create policy own_insert on event_signups for insert to authenticated
  with check (source = 'member' and profile_id = auth.uid() and app.is_active() and exists (select 1 from club_events e where e.id = event_id));
drop policy if exists own_update on event_signups;
create policy own_update on event_signups for update to authenticated
  using (profile_id = auth.uid()) with check (source = 'member' and profile_id = auth.uid() and app.is_active());

create or replace function app.guard_event_signup() returns trigger language plpgsql security definer set search_path = public as $$
declare v_state text; v_kind text;
begin
  if tg_op = 'UPDATE' and (new.event_id, new.source, new.profile_id) is distinct from (old.event_id, old.source, old.profile_id) then
    raise exception 'A sign-up cannot be moved to another event or person' using errcode = 'check_violation';
  end if;
  if new.source = 'member' then
    select p.first_name, p.last_name into new.first_name, new.last_name from profiles p where p.id = new.profile_id;
    new.email := null; new.phone := null;
  end if;
  if auth.uid() is null or app.is_admin() then return new; end if;
  select kind into v_kind from club_events where id = new.event_id;
  if v_kind = 'tryout' then raise exception 'Tryouts take applications, not sign-ups' using errcode = 'check_violation'; end if;
  -- saying "no" stays possible while the event is open, even when it is full
  v_state := app.event_signup_state(new.event_id);
  if v_state = 'closed' or v_state = 'missing' then raise exception 'Sign-up is closed for this event' using errcode = 'check_violation'; end if;
  if new.answer = 'yes' and (tg_op = 'INSERT' or old.answer <> 'yes') and v_state = 'full' then
    raise exception 'This event is full' using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke all on function app.guard_event_signup() from public, anon, authenticated;
drop trigger if exists guard on event_signups;
create trigger guard before insert or update on event_signups for each row execute function app.guard_event_signup();

-- A tryout application for a date: only for an open, public tryout with places left (applicants cannot read events).
create or replace function app.check_tryout_event() returns trigger language plpgsql security definer set search_path = public as $$
declare e club_events;
begin
  if new.event_id is null or app.is_admin() then return new; end if;
  if tg_op = 'UPDATE' and new.event_id is not distinct from old.event_id then return new; end if;
  select * into e from club_events where id = new.event_id;
  if e.id is null or e.kind <> 'tryout' or not e.public then raise exception 'Not a tryout date' using errcode = 'check_violation'; end if;
  if app.event_signup_state(e.id) <> 'open' then raise exception 'This tryout is closed or full' using errcode = 'check_violation'; end if;
  return new;
end $$;
revoke all on function app.check_tryout_event() from public, anon, authenticated;
drop trigger if exists check_tryout_event on tryout_requests;
create trigger check_tryout_event before insert or update of event_id on tryout_requests for each row execute function app.check_tryout_event();

-- ===== the website =====
-- Public events open for sign-up (also the tryout dates): what a visitor needs to sign up. No names of who signed up.
create or replace view public_open_events as
select e.id, e.kind, e.title, e.description, e.starts_at, e.ends_at, e.signup_closes_at,
       case when e.signup_limit is null then null else greatest(e.signup_limit - app.event_taken(e.id), 0) end as spots_left,
       l.name as venue, l.address as venue_address, l.city, l.maps_url, t.name as team_name
from club_events e
left join locations l on l.id = e.location_id
left join team_seasons ts on ts.id = e.team_season_id
left join teams t on t.id = ts.team_id
where e.public and e.signup_open and e.status = 'scheduled' and e.starts_at > now()
  and (e.signup_closes_at is null or e.signup_closes_at > now())
  and (e.team_season_id is null or ts.is_public);
revoke all on public_open_events from public;
grant select on public_open_events to anon, authenticated;

/*
 * A sign-up from the website for a public event (not a tryout: those use the application form). Answers 'ok' also for
 * an email that already signed up, so nobody can find out who did; 'closed' or 'full' otherwise.
 */
create or replace function public.sign_up_for_event(p_event uuid, p_first text, p_last text, p_email text, p_phone text, p_note text, p_locale text default 'en')
returns text language plpgsql security definer set search_path = public as $$
declare e club_events; v_state text; v_id uuid; v_locale text := case when p_locale in ('en', 'fi', 'fr', 'ar') then p_locale else 'en' end;
begin
  -- the same rules as the table, checked first so a bad form gets an error whatever the event's state
  if char_length(btrim(coalesce(p_first, ''))) not between 1 and 80 or char_length(btrim(coalesce(p_last, ''))) not between 1 and 80 then raise exception 'invalid name' using errcode = '22023'; end if;
  if coalesce(btrim(p_email), '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(p_email) > 200 then raise exception 'invalid email' using errcode = '22023'; end if;
  if nullif(btrim(coalesce(p_phone, '')), '') is not null and regexp_replace(p_phone, '[ ()-]', '', 'g') !~ '^\+[1-9][0-9]{6,14}$' then raise exception 'phone needs the country code' using errcode = '22023'; end if;
  if char_length(coalesce(p_note, '')) > 500 then raise exception 'note too long' using errcode = '22023'; end if;
  select * into e from club_events where id = p_event;
  if e.id is null or not e.public or e.kind = 'tryout' or not exists (select 1 from public_open_events where id = e.id) then return 'closed'; end if;
  -- already signed up: the same answer, whether or not places are left (no probing)
  if exists (select 1 from event_signups where event_id = e.id and source = 'website' and lower(email::text) = lower(btrim(p_email))) then return 'ok'; end if;
  v_state := app.event_signup_state(e.id);
  if v_state <> 'open' then return v_state; end if;
  insert into event_signups (event_id, source, answer, first_name, last_name, email, phone, note, locale)
  values (e.id, 'website', 'yes', btrim(p_first), btrim(p_last), btrim(p_email), nullif(btrim(coalesce(p_phone, '')), ''), nullif(btrim(coalesce(p_note, '')), ''), v_locale)
  returning id into v_id;
  if to_regprocedure('app.queue_event_signup_email(uuid)') is not null then perform app.queue_event_signup_email(v_id); end if;
  return 'ok';
end $$;
revoke all on function public.sign_up_for_event(uuid, text, text, text, text, text, text) from public;
grant execute on function public.sign_up_for_event(uuid, text, text, text, text, text, text) to anon, authenticated;

-- ===== emails (with the email outbox of 0048) =====
do $outer$
begin
  if to_regclass('public.email_outbox') is null or to_regclass('public.email_templates') is null or to_regprocedure('app.queue_email(text,text,text,jsonb,uuid,uuid,text)') is null then
    raise notice 'email outbox (0048) not installed: sign-up emails skipped';
    return;
  end if;
  alter table email_templates drop constraint if exists email_templates_kind_check;
  alter table email_templates add constraint email_templates_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'label_game', 'duplicate_alert', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue', 'pitch_alert', 'event_signup', 'event_reminder'));
  alter table email_outbox drop constraint if exists email_outbox_kind_check;
  alter table email_outbox add constraint email_outbox_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'duplicate_alert', 'applicant', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue', 'pitch_alert', 'event_signup', 'event_reminder'));
  insert into email_templates (kind, locale, subject, body, cta) values
   ('event_signup', 'en', 'You are signed up: {event}', E'Hi {name},\n\nThanks for signing up. See you at:\n\n{event}\n{when}\n{place}\n\nIf you cannot come after all, just reply to this email.', 'Club calendar'),
   ('event_signup', 'fi', 'Ilmoittautuminen vastaanotettu: {event}', E'Hei {name},\n\nKiitos ilmoittautumisesta. Nähdään:\n\n{event}\n{when}\n{place}\n\nJos et pääsekään paikalle, vastaa tähän viestiin.', 'Seuran kalenteri'),
   ('event_signup', 'fr', 'Inscription confirmée : {event}', E'Bonjour {name},\n\nMerci pour ton inscription. Rendez-vous :\n\n{event}\n{when}\n{place}\n\nSi tu ne peux finalement pas venir, réponds simplement à cet e-mail.', 'Calendrier du club'),
   ('event_signup', 'ar', 'تم تسجيلك: {event}', E'مرحبًا {name}،\n\nشكرًا على التسجيل. نراك في:\n\n{event}\n{when}\n{place}\n\nإذا لم تتمكن من الحضور، يكفي الرد على هذه الرسالة.', 'تقويم النادي'),
   ('event_reminder', 'en', 'Tomorrow: {event}', E'Hi {name},\n\nA reminder: see you tomorrow.\n\n{event}\n{when}\n{place}\n\nIf you cannot come, please reply to this email.', 'Club calendar'),
   ('event_reminder', 'fi', 'Huomenna: {event}', E'Hei {name},\n\nMuistutus: nähdään huomenna.\n\n{event}\n{when}\n{place}\n\nJos et pääse, vastaathan tähän viestiin.', 'Seuran kalenteri'),
   ('event_reminder', 'fr', 'Demain : {event}', E'Bonjour {name},\n\nPetit rappel : rendez-vous demain.\n\n{event}\n{when}\n{place}\n\nSi tu ne peux pas venir, réponds à cet e-mail.', 'Calendrier du club'),
   ('event_reminder', 'ar', 'غدًا: {event}', E'مرحبًا {name}،\n\nتذكير: نراك غدًا.\n\n{event}\n{when}\n{place}\n\nإذا لم تتمكن من الحضور، يرجى الرد على هذه الرسالة.', 'تقويم النادي')
  on conflict (kind, locale) do update set subject = excluded.subject, body = excluded.body, cta = excluded.cta;
end $outer$;

-- the date, time and place of an event as text for an email (Helsinki time)
create or replace function app.event_email_vars(p_event uuid, p_name text) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', coalesce(nullif(btrim(p_name), ''), 'friend'), 'event', e.title,
    'when', to_char(e.starts_at at time zone 'Europe/Helsinki', 'DD.MM.YYYY HH24:MI') || '–' || to_char(e.ends_at at time zone 'Europe/Helsinki', 'HH24:MI'),
    'place', coalesce(concat_ws(', ', l.name, l.address, l.city), ''))
  from club_events e left join locations l on l.id = e.location_id where e.id = p_event
$$;
revoke all on function app.event_email_vars(uuid, text) from public, anon, authenticated;

create or replace function app.queue_event_signup_email(p_signup uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare s event_signups;
begin
  if to_regprocedure('app.queue_email(text,text,text,jsonb,uuid,uuid,text)') is null then return false; end if;
  select * into s from event_signups where id = p_signup and source = 'website';
  if s.id is null then return false; end if;
  return app.queue_email('event_signup', s.email::text, s.locale, app.event_email_vars(s.event_id, s.first_name), s.id, null,
    coalesce(app.email_setting('site_url'), 'https://www.afrofoot.club') || '/calendar');
end $$;
revoke all on function app.queue_event_signup_email(uuid) from public, anon, authenticated;

/*
 * The day before (Helsinki dates): a reminder to members and website sign-ups who said yes, and to the accepted tryout
 * applicants of that date. Each person once per event (the outbox is unique per kind, sign-up and address).
 */
create or replace function app.queue_event_reminders(p_now timestamptz default now()) returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; v_tomorrow date := (p_now at time zone 'Europe/Helsinki')::date + 1; v_site text;
begin
  if to_regprocedure('app.queue_email(text,text,text,jsonb,uuid,uuid,text)') is null then return 0; end if;
  v_site := coalesce(app.email_setting('site_url'), 'https://www.afrofoot.club') || '/calendar';
  for r in
    select s.id as ref, s.event_id, coalesce(s.email::text, p.email::text) as email, coalesce(s.first_name, p.first_name) as name,
           case when s.source = 'member' then p.locale else s.locale end as locale, s.profile_id
    from event_signups s join club_events e on e.id = s.event_id left join profiles p on p.id = s.profile_id
    where s.answer = 'yes' and e.status = 'scheduled' and (e.starts_at at time zone 'Europe/Helsinki')::date = v_tomorrow
    union all
    select t.id, t.event_id, t.email::text, t.first_name, t.locale, null
    from tryout_requests t join club_events e on e.id = t.event_id
    where t.status = 'accepted' and e.status = 'scheduled' and (e.starts_at at time zone 'Europe/Helsinki')::date = v_tomorrow
  loop
    if app.queue_email('event_reminder', r.email, r.locale, app.event_email_vars(r.event_id, r.name), r.ref, r.profile_id, v_site) then n := n + 1; end if;
  end loop;
  return n;
end $$;
revoke all on function app.queue_event_reminders(timestamptz) from public, anon, authenticated;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('afrofoot-event-reminders', '7 15 * * *', 'select app.queue_event_reminders();');   -- 17:07 / 18:07 Helsinki
  end if;
exception when others then raise notice 'Could not schedule the event reminders (%). Enable pg_cron under Database > Extensions and run this file again.', sqlerrm;
end $$;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.111.0','feature','Edit events, sign-ups and tryout invitations',
  'Club events can be edited after they are published (date, time, place, text) and opened for sign-up, with a closing time and a number of places: members answer in the app and public events take sign-ups on the website. Tryout dates take applications from the website and the tryout poster has a QR code to them; applicants are accepted with an email invitation and a ready WhatsApp message, and everyone gets a reminder the day before.','2026-12-14')
on conflict (version) do nothing;
