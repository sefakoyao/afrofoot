-- 0091 Who's coming, and "Remind now". Release 0.100.0.
--  * public.event_teammates(ids): the replies to trainings and games as the team sees them: each roster
--    player's name and answer (yes / no / maybe / pending), and which row is the caller. Never notes, ids or contact details.
--    For players on that team's current roster, the team's coaches and admins; anyone else gets no rows.
--  * public.remind_no_replies(kind, event): an admin or one of the team's coaches emails the roster players who have not
--    replied yet (new email kind reminder_now, needs 0048). Only for scheduled events that have not started, only to
--    players with an active account, an email address and reminder emails on, and at most once per player per event
--    (the outbox's own rule), so pressing it again does not send twice. Returns how many emails were queued.
-- Safe to run more than once.

create or replace function public.event_teammates(p_ids uuid[])
returns table (event_id uuid, display_name text, availability text, is_me boolean) -- availability: yes, no, maybe or pending
language sql stable security definer set search_path = public as $$
  with ev as (
    select s.id, s.team_season_id from training_sessions s where s.id = any(p_ids)
    union all
    select m.id, m.team_season_id from matches m where m.id = any(p_ids)
  ), allowed as (
    select ev.* from ev
    where app.is_admin() or app.coaches_ts(ev.team_season_id) or (app.is_playing() and exists (
      select 1 from team_players tp where tp.team_season_id = ev.team_season_id and tp.left_on is null and tp.player_id = app.my_player_id()))
  ), r as (
    select a.session_id as event_id, a.player_id, a.availability::text as availability from session_attendance a where a.session_id = any(p_ids)
    union all
    select a.match_id, a.player_id, a.availability::text from match_availability a where a.match_id = any(p_ids)
  )
  select r.event_id, (p.first_name || ' ' || p.last_name)::text, r.availability, p.id is not distinct from app.my_player_id()
  from allowed
  join r on r.event_id = allowed.id
  join players p on p.id = r.player_id
  join team_players tp on tp.player_id = r.player_id and tp.team_season_id = allowed.team_season_id and tp.left_on is null
  order by r.event_id, p.first_name, p.last_name
$$;
revoke all on function public.event_teammates(uuid[]) from public, anon;
grant execute on function public.event_teammates(uuid[]) to authenticated;

do $outer$
begin
  if to_regclass('public.email_outbox') is null or to_regclass('public.email_templates') is null or to_regprocedure('app.queue_email(text,text,text,jsonb,uuid,uuid,text)') is null then
    raise notice 'email outbox (0048) not installed: Remind now skipped';
    return;
  end if;
  alter table email_templates drop constraint if exists email_templates_kind_check;
  alter table email_templates add constraint email_templates_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'label_game', 'duplicate_alert', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue'));
  alter table email_outbox drop constraint if exists email_outbox_kind_check;
  alter table email_outbox add constraint email_outbox_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'duplicate_alert', 'applicant', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue'));
  insert into email_templates (kind, locale, subject, body, cta) values
   ('reminder_now', 'en', 'Your coach is asking: {event}, {when}', E'Hi {name},\n\n{event} is on {when} and you have not replied yet. Please tell your coach if you are coming.', 'Reply in the app'),
   ('reminder_now', 'fi', 'Valmentaja kysyy: {event}, {when}', E'Hei {name},\n\n{event} on {when}, etkä ole vielä vastannut. Kerro valmentajalle, tuletko.', 'Vastaa sovelluksessa'),
   ('reminder_now', 'fr', 'Ton entraîneur demande : {event}, {when}', E'Bonjour {name},\n\n{event} a lieu le {when} et tu n’as pas encore répondu. Dis à ton entraîneur si tu viens.', 'Répondre dans l’app'),
   ('reminder_now', 'ar', 'مدربك يسأل: {event}، {when}', E'مرحبًا {name}،\n\n{event} في {when} ولم تردّ بعد. أخبر مدربك إن كنت ستحضر.', 'الرد في التطبيق')
  on conflict (kind, locale) do update set subject = excluded.subject, body = excluded.body, cta = excluded.cta;
end $outer$;

create or replace function public.remind_no_replies(p_kind text, p_event uuid) returns int
language plpgsql security definer set search_path = public as $$
declare ev record; r record; n int := 0; v_app text;
begin
  if p_kind = 'training' then
    select s.id, s.team_season_id, s.title as label, s.starts_at, s.status::text as status into ev from training_sessions s where s.id = p_event;
  elsif p_kind = 'game' then
    select m.id, m.team_season_id, m.opponent as label, m.kickoff_at as starts_at, m.status::text as status into ev from matches m where m.id = p_event;
  end if;
  if ev.id is null or not (app.is_admin() or app.coaches_ts(ev.team_season_id)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if ev.status <> 'scheduled' or ev.starts_at <= now() or to_regclass('public.email_outbox') is null then return 0; end if;
  v_app := coalesce(app.email_setting('app_url'), 'https://app.afrofoot.club');
  for r in
    with pending as (
      select a.player_id from session_attendance a where p_kind = 'training' and a.session_id = p_event and a.availability = 'pending'
      union all
      select a.player_id from match_availability a where p_kind = 'game' and a.match_id = p_event and a.availability = 'pending'
    )
    select pr.id as profile_id, pr.email, pr.first_name, pr.locale
    from pending x
    join players pl on pl.id = x.player_id
    join profiles pr on pr.id = pl.profile_id
    join team_players tp on tp.player_id = x.player_id and tp.team_season_id = ev.team_season_id and tp.left_on is null
    where pr.status = 'active' and pr.email is not null and pr.reminder_emails and not app.player_blocked(pr.id)
  loop
    if app.queue_email('reminder_now', r.email, r.locale, jsonb_build_object(
         'name', coalesce(r.first_name, ''),
         'event', case when p_kind = 'game' then app.fill((select subject from email_templates where kind = 'label_game' and locale = case when r.locale in ('en','fi','fr','ar') then r.locale else 'en' end), jsonb_build_object('opponent', ev.label)) else ev.label end,
         'when', to_char(ev.starts_at at time zone 'Europe/Helsinki', 'DD.MM.YYYY HH24:MI')),
       ev.id, r.profile_id, v_app || '/me?m=' || to_char(ev.starts_at at time zone 'Europe/Helsinki', 'YYYY-MM') || '#ev-' || ev.id) then
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
revoke all on function public.remind_no_replies(text, uuid) from public, anon;
grant execute on function public.remind_no_replies(text, uuid) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.100.0','feature','Who''s coming, and a new Events page',
  'Players see which teammates are coming to a training or game (names and answers only; notes stay with the coaches). Admin and coach Events are agenda cards with a replies bar, a phone-friendly replies sheet with search and one-tap in/out, and a Remind button that emails the players who have not replied (once per player per event).','2026-12-05')
on conflict (version) do nothing;
