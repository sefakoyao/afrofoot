-- 0094 Pitch watch ("Kenttävahti", Admin → Pitch watch). Release 0.103.0.
-- The app's server checks the City of Helsinki football calendar (liikuntakauppa.hel.fi) every 30 minutes for the
-- pitches below and tells the chosen admins by email (SMS later) when a new free time appears.
--  * pitch_watch_settings: one row: on/off, how many weeks ahead, the shortest gap worth telling, the time windows per
--    weekday and how the last check went.
--  * pitch_watches: the pitches (city resource ids), e.g. Myllypuro Pallomylly whole / half a / half b.
--  * pitch_slots: the free times found ("free") and the club quota times "jaetaan myöhemmin" ("later"). Written only
--    by the server through record_pitch_scan; admins read them.
--  * pitch_alert_recipients: who is told, by email and/or SMS.
-- New email kind pitch_alert (needs 0048). Safe to run more than once.

create table if not exists pitch_watch_settings (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true unique check (singleton),   -- one row only
  enabled boolean not null default true,
  weeks_ahead int not null default 8 check (weeks_ahead between 1 and 12),
  min_minutes int not null default 60 check (min_minutes between 30 and 240),
  -- {"mon":[["17:00","22:30"]], …, "sun":[["09:00","21:00"]]}; a missing or empty day is not watched
  windows jsonb not null default '{}'::jsonb check (jsonb_typeof(windows) = 'object'),
  last_run_at timestamptz,
  last_ok_at timestamptz,
  last_error text check (last_error is null or char_length(last_error) <= 400),
  updated_at timestamptz not null default now()
);

-- each window HH:MM–HH:MM, start before end, at most 4 per day, only the 7 weekday keys
create or replace function app.pitch_windows_ok(p jsonb) returns boolean language sql immutable as $$
  select jsonb_typeof(p) = 'object'
     and not exists (select 1 from jsonb_object_keys(p) k where k not in ('mon','tue','wed','thu','fri','sat','sun'))
     and not exists (
       select 1 from jsonb_each(p) d
        where jsonb_typeof(d.value) <> 'array' or jsonb_array_length(d.value) > 4
           or exists (select 1 from jsonb_array_elements(d.value) w
                       where jsonb_typeof(w) <> 'array' or jsonb_array_length(w) <> 2
                          or (w ->> 0) !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
                          or (w ->> 1) !~ '^(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)$'
                          or (w ->> 0) >= (w ->> 1)))
$$;
do $$ begin
  alter table pitch_watch_settings add constraint pitch_watch_settings_windows_ok check (app.pitch_windows_ok(windows));
exception when duplicate_object then null; end $$;

create table if not exists pitch_watches (
  id uuid primary key default gen_random_uuid(),
  location_id int not null check (location_id between 1 and 999999),
  location_name text check (location_name is null or char_length(location_name) <= 120),
  resource_id int not null unique check (resource_id between 1 and 999999),
  name text not null check (char_length(name) between 1 and 120),
  active boolean not null default true,
  last_scanned_at timestamptz,          -- the last check that read this pitch; null = never (no alert on the first)
  last_error text check (last_error is null or char_length(last_error) <= 400),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists pitch_slots (
  id uuid primary key default gen_random_uuid(),
  resource_id int not null references pitch_watches(resource_id) on delete cascade on update cascade,
  kind text not null check (kind in ('free', 'later')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  alerted_at timestamptz,
  check (ends_at > starts_at and ends_at - starts_at <= interval '24 hours'),
  unique (resource_id, kind, starts_at, ends_at)
);
create index if not exists pitch_slots_starts_idx on pitch_slots (starts_at);

create table if not exists pitch_alert_recipients (
  profile_id uuid primary key references profiles(id) on delete cascade,
  by_email boolean not null default true,
  by_sms boolean not null default false,
  created_at timestamptz not null default now()
);

alter table pitch_watch_settings enable row level security;
alter table pitch_watches enable row level security;
alter table pitch_slots enable row level security;
alter table pitch_alert_recipients enable row level security;
revoke all on pitch_watch_settings, pitch_watches, pitch_slots, pitch_alert_recipients from anon, authenticated;
grant select, update on pitch_watch_settings to authenticated;
grant select, insert, update, delete on pitch_watches to authenticated;
grant select on pitch_slots to authenticated;
grant select, insert, update, delete on pitch_alert_recipients to authenticated;

drop policy if exists admin_all on pitch_watch_settings;
create policy admin_all on pitch_watch_settings for all to authenticated using (app.is_admin()) with check (app.is_admin());
drop policy if exists admin_all on pitch_watches;
create policy admin_all on pitch_watches for all to authenticated using (app.is_admin()) with check (app.is_admin());
drop policy if exists admin_read on pitch_slots;
create policy admin_read on pitch_slots for select to authenticated using (app.is_admin());
-- only admins can be told (the alert links to the admin page)
drop policy if exists admin_all on pitch_alert_recipients;
create policy admin_all on pitch_alert_recipients for all to authenticated using (app.is_admin())
  with check (app.is_admin() and exists (select 1 from profiles p where p.id = profile_id and p.role in ('super_admin', 'club_admin') and p.status = 'active'));

drop trigger if exists audit on pitch_watch_settings;
create trigger audit after insert or update or delete on pitch_watch_settings for each row execute function app.audit();
drop trigger if exists audit on pitch_watches;
create trigger audit after insert or update or delete on pitch_watches for each row execute function app.audit();
drop trigger if exists audit on pitch_alert_recipients;
create trigger audit after insert or update or delete on pitch_alert_recipients for each row execute function app.audit();
drop trigger if exists touch_updated_at on pitch_watch_settings;
create trigger touch_updated_at before update on pitch_watch_settings for each row execute function app.touch_updated_at();
drop trigger if exists touch_updated_at on pitch_watches;
create trigger touch_updated_at before update on pitch_watches for each row execute function app.touch_updated_at();

-- defaults: the original tool's config (Myllypuro), weekday evenings and weekend days
insert into pitch_watch_settings (singleton, windows) values (true,
  '{"mon":[["17:00","22:30"]],"tue":[["17:00","22:30"]],"wed":[["17:00","22:30"]],"thu":[["17:00","22:30"]],"fri":[["17:00","22:30"]],"sat":[["09:00","21:00"]],"sun":[["09:00","21:00"]]}')
on conflict (singleton) do nothing;
insert into pitch_watches (location_id, location_name, resource_id, name) values
 (72, 'Myllypuro', 100, 'Myllypuron Pallomylly (koko)'),
 (72, 'Myllypuro', 101, 'Myllypuron Pallomylly osa a'),
 (72, 'Myllypuro', 102, 'Myllypuron Pallomylly osa b'),
 (72, 'Myllypuro', 301, 'Myllypuron tekonurmikenttä 4')
on conflict (resource_id) do nothing;

-- The server's check. p_results:
--  {"pitches":[{"resource_id":101,"ok":true,"slots":[{"kind":"free","starts_at":"2026-12-20T12:30:00+02:00","ends_at":"…"}]},
--              {"resource_id":102,"ok":false,"error":"timeout"}]}
-- Keeps the slots still seen, drops those gone (only for pitches read fine), and emails the recipients about the new
-- ones, except on a pitch's first check. Returns {"new":n,"emails":n,"sms":[{"phone":…,"text":…}]} (the server sends SMS).
create or replace function public.record_pitch_scan(p_results jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p jsonb; s jsonb; w pitch_watches; v_now timestamptz := clock_timestamp(); v_first boolean; v_new int := 0; v_ins boolean;
        v_errors text[] := '{}'; v_batch uuid := gen_random_uuid(); v_list text; v_count int; v_emails int := 0;
        v_app text; v_sms jsonb := '[]'::jsonb; r record; v_start timestamptz; v_end timestamptz;
begin
  if jsonb_typeof(p_results -> 'pitches') is distinct from 'array' then raise exception 'Bad scan' using errcode = '22023'; end if;
  for p in select * from jsonb_array_elements(p_results -> 'pitches') loop
    select * into w from pitch_watches where resource_id = (p ->> 'resource_id')::int;
    if w.id is null then continue; end if;
    if coalesce((p ->> 'ok')::boolean, false) then
      v_first := w.last_scanned_at is null;
      for s in select * from jsonb_array_elements(coalesce(p -> 'slots', '[]'::jsonb)) loop
        v_start := (s ->> 'starts_at')::timestamptz; v_end := (s ->> 'ends_at')::timestamptz;
        if v_end <= v_now then continue; end if;
        insert into pitch_slots (resource_id, kind, starts_at, ends_at, first_seen_at, last_seen_at, alerted_at)
        values (w.resource_id, s ->> 'kind', v_start, v_end, v_now, v_now, case when v_first then v_now end)
        on conflict (resource_id, kind, starts_at, ends_at) do update set last_seen_at = v_now
        returning (xmax = 0) into v_ins;
        if v_ins and not v_first then v_new := v_new + 1; end if;
      end loop;
      delete from pitch_slots where resource_id = w.resource_id and last_seen_at < v_now;
      update pitch_watches set last_scanned_at = v_now, last_error = null where id = w.id;
    else
      v_errors := v_errors || (w.name || ': ' || left(coalesce(p ->> 'error', 'failed'), 150));
      update pitch_watches set last_error = left(coalesce(p ->> 'error', 'failed'), 400) where id = w.id;
    end if;
  end loop;
  delete from pitch_slots where ends_at <= v_now;

  if v_new > 0 then
    select string_agg('• ' || w2.name || ': ' || to_char(x.starts_at at time zone 'Europe/Helsinki', 'Dy DD.MM.YYYY HH24:MI') || '–'
                      || to_char(x.ends_at at time zone 'Europe/Helsinki', 'HH24:MI')
                      || case when x.kind = 'later' then ' (jaetaan myöhemmin)' else '' end, E'\n' order by x.starts_at, w2.name),
           count(*)
      into v_list, v_count
      from pitch_slots x join pitch_watches w2 on w2.resource_id = x.resource_id
     where x.alerted_at is null;
    update pitch_slots set alerted_at = v_now where alerted_at is null;
    v_app := coalesce(app.email_setting('app_url'), 'https://app.afrofoot.club');
    for r in
      select pr.id, pr.email, pr.first_name, pr.locale, pr.phone, a.by_email, a.by_sms
        from pitch_alert_recipients a join profiles pr on pr.id = a.profile_id
       where pr.role in ('super_admin', 'club_admin') and pr.status = 'active'
    loop
      if r.by_email and r.email is not null and to_regprocedure('app.queue_email(text,text,text,jsonb,uuid,uuid,text)') is not null then
        if app.queue_email('pitch_alert', r.email, r.locale,
             jsonb_build_object('name', r.first_name, 'count', v_count, 'slots', v_list), v_batch, r.id, v_app || '/admin/pitches') then
          v_emails := v_emails + 1;
        end if;
      end if;
      if r.by_sms and r.phone is not null then
        v_sms := v_sms || jsonb_build_object('phone', regexp_replace(r.phone, '[ ()-]', '', 'g'),
                   'text', left('Afro Foot: ' || v_count || ' new pitch time(s)' || E'\n' || v_list, 600));
      end if;
    end loop;
  end if;

  update pitch_watch_settings set last_run_at = v_now,
         last_ok_at = case when cardinality(v_errors) = 0 then v_now else last_ok_at end,
         last_error = case when cardinality(v_errors) = 0 then null else left(array_to_string(v_errors, '; '), 400) end
   where singleton;
  return jsonb_build_object('new', v_new, 'emails', v_emails, 'sms', v_sms);
end $$;
revoke all on function public.record_pitch_scan(jsonb) from public, anon, authenticated;
grant execute on function public.record_pitch_scan(jsonb) to service_role;

-- a check that could not run at all (the city did not answer)
create or replace function public.record_pitch_scan_failure(p_error text) returns void
language sql security definer set search_path = public as $$
  update pitch_watch_settings set last_run_at = now(), last_error = left(coalesce(nullif(p_error, ''), 'failed'), 400) where singleton
$$;
revoke all on function public.record_pitch_scan_failure(text) from public, anon, authenticated;
grant execute on function public.record_pitch_scan_failure(text) to service_role;

do $outer$
begin
  if to_regclass('public.email_outbox') is null or to_regclass('public.email_templates') is null or to_regprocedure('app.queue_email(text,text,text,jsonb,uuid,uuid,text)') is null then
    raise notice 'email outbox (0048) not installed: pitch alert emails skipped';
    return;
  end if;
  alter table email_templates drop constraint if exists email_templates_kind_check;
  alter table email_templates add constraint email_templates_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'label_game', 'duplicate_alert', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue', 'pitch_alert'));
  alter table email_outbox drop constraint if exists email_outbox_kind_check;
  alter table email_outbox add constraint email_outbox_kind_check check (kind in ('reminder_3d', 'reminder_last', 'reminder_now', 'approved', 'request_alert', 'duplicate_alert', 'applicant', 'invoice_new', 'invoice_due_3d', 'invoice_due_today', 'invoice_overdue', 'pitch_alert'));
  insert into email_templates (kind, locale, subject, body, cta) values
   ('pitch_alert', 'en', 'Pitch watch: {count} new free time(s)', E'Hi {name},\n\nNew free times on the City of Helsinki football calendar:\n\n{slots}\n\nBook quickly in the city''s booking service; a free gap is not always bookable. "jaetaan myöhemmin" = club quota time to be allocated later.', 'Open pitch watch'),
   ('pitch_alert', 'fi', 'Kenttävahti: {count} uutta vapaata aikaa', E'Hei {name},\n\nHelsingin kaupungin jalkapallokalenteriin on tullut vapaita aikoja:\n\n{slots}\n\nVaraa nopeasti kaupungin varauspalvelusta; vapaa rako ei aina ole varattavissa.', 'Avaa kenttävahti'),
   ('pitch_alert', 'fr', 'Veille terrains : {count} nouveau(x) créneau(x) libre(s)', E'Bonjour {name},\n\nNouveaux créneaux libres dans le calendrier football de la Ville d’Helsinki :\n\n{slots}\n\nRéserve vite dans le service de réservation de la ville ; un créneau libre n’est pas toujours réservable. « jaetaan myöhemmin » = quota de club attribué plus tard.', 'Ouvrir la veille terrains'),
   ('pitch_alert', 'ar', 'مراقبة الملاعب: {count} موعد شاغر جديد', E'مرحبًا {name}،\n\nمواعيد شاغرة جديدة في تقويم كرة القدم لمدينة هلسنكي:\n\n{slots}\n\nاحجز بسرعة في خدمة الحجز التابعة للمدينة؛ الفراغ لا يكون دائمًا قابلًا للحجز. «jaetaan myöhemmin» = حصة أندية تُوزَّع لاحقًا.', 'فتح مراقبة الملاعب')
  on conflict (kind, locale) do update set subject = excluded.subject, body = excluded.body, cta = excluded.cta;
end $outer$;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.103.0','feature','Pitch watch',
  'Admin → Pitch watch checks the City of Helsinki football calendar every 30 minutes for the chosen pitches and times, lists the free times and emails the chosen admins when a new one appears.','2026-12-09')
on conflict (version) do nothing;
