-- 0112 The team is told by email when something is cancelled (release 0.139.0).
-- When a training, game or event that has not started is cancelled (from any screen, or by the club's own jobs), everyone
-- expected gets an email in their language through the outbox of 0048 (sent within a few minutes):
--  * the team's players and coaches with an active account, whatever they answered, except the person who cancelled it;
--  * guests added to a training or game (0077) who have an email, and who did not say no;
--  * people who signed up for the event (yes) and tryout applicants of that date (not declined or archived);
--  * a whole-club event that takes no sign-ups and has none: every active member (not for tryouts).
-- It is news, not a reminder, so it also goes to members who turned reply reminders off.
-- Restored: emails not sent yet are dropped, and whoever was already told gets a "back on" email.
-- A problem with the emails never stops the cancelling. Safe to run more than once.
do $outer$
begin
  alter table email_templates drop constraint if exists email_templates_kind_check;
  alter table email_templates add constraint email_templates_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'label_game', 'duplicate_alert', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue', 'pitch_alert', 'event_signup', 'event_reminder', 'event_cancelled', 'event_restored'));
  alter table email_outbox drop constraint if exists email_outbox_kind_check;
  alter table email_outbox add constraint email_outbox_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'duplicate_alert', 'applicant', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue', 'pitch_alert', 'event_signup', 'event_reminder', 'event_cancelled', 'event_restored'));
end $outer$;
insert into email_templates (kind, locale, subject, body, cta) values
 ('event_cancelled', 'en', 'Cancelled: {event}, {when}', E'Hi {name},\n\nThis is cancelled:\n\n{event}\n{when}\n{place}\n\nYou do not need to do anything.', 'Open the calendar'),
 ('event_cancelled', 'fi', 'Peruttu: {event}, {when}', E'Hei {name},\n\nTämä on peruttu:\n\n{event}\n{when}\n{place}\n\nSinun ei tarvitse tehdä mitään.', 'Avaa kalenteri'),
 ('event_cancelled', 'fr', 'Annulé : {event}, {when}', E'Bonjour {name},\n\nCeci est annulé :\n\n{event}\n{when}\n{place}\n\nTu n’as rien à faire.', 'Ouvrir le calendrier'),
 ('event_cancelled', 'ar', 'أُلغي: {event}، {when}', E'مرحبًا {name}،\n\nتم إلغاء ما يلي:\n\n{event}\n{when}\n{place}\n\nلا يلزمك فعل أي شيء.', 'فتح التقويم'),
 ('event_restored', 'en', 'Back on: {event}, {when}', E'Hi {name},\n\nWe told you this was cancelled. It is back on:\n\n{event}\n{when}\n{place}\n\nSee you there.', 'Open the calendar'),
 ('event_restored', 'fi', 'Järjestetään sittenkin: {event}, {when}', E'Hei {name},\n\nKerroimme, että tämä on peruttu. Se järjestetään sittenkin:\n\n{event}\n{when}\n{place}\n\nNähdään siellä.', 'Avaa kalenteri'),
 ('event_restored', 'fr', 'Finalement maintenu : {event}, {when}', E'Bonjour {name},\n\nNous t’avions dit que c’était annulé. C’est finalement maintenu :\n\n{event}\n{when}\n{place}\n\nÀ bientôt.', 'Ouvrir le calendrier'),
 ('event_restored', 'ar', 'سيُقام في موعده: {event}، {when}', E'مرحبًا {name}،\n\nأخبرناك أنه أُلغي، لكنه سيُقام في موعده:\n\n{event}\n{when}\n{place}\n\nنراك هناك.', 'فتح التقويم')
on conflict (kind, locale) do update set subject = excluded.subject, body = excluded.body, cta = excluded.cta;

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
       where new.id in (g.session_id, g.match_id) and g.availability <> 'no'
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

drop trigger if exists tell_cancelled on training_sessions;
create trigger tell_cancelled after update of status on training_sessions for each row
  when (old.status is distinct from new.status and 'cancelled' in (old.status::text, new.status::text)) execute function app.tell_cancelled();
drop trigger if exists tell_cancelled on matches;
create trigger tell_cancelled after update of status on matches for each row
  when (old.status is distinct from new.status and 'cancelled' in (old.status::text, new.status::text)) execute function app.tell_cancelled();
drop trigger if exists tell_cancelled on club_events;
create trigger tell_cancelled after update of status on club_events for each row
  when (old.status is distinct from new.status and 'cancelled' in (old.status, new.status)) execute function app.tell_cancelled();

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.139.0','feature','The team is told when something is cancelled',
  'Cancelling a training, game or event that has not started emails the team''s players and coaches, guests and people who signed up, each in their own language. Restoring it tells those who got the email that it is back on. Cancelling now asks for a confirmation first.','2026-12-23')
on conflict (version) do nothing;
