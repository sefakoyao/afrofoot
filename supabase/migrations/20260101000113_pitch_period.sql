-- 0113 Pitch watch: a longer search and your own dates (release 0.140.0). Admin → Pitch watch → Days and times.
--  * weeks_ahead goes up to 26 weeks (was 12).
--  * search_from / search_to: search between two dates instead (both or neither, at most 26 weeks apart); empty = weeks ahead.
--  * When the period, the hours or the shortest time change, the next check only fills the list and alerts nobody (like a
--    pitch's first check, 0094): otherwise a longer search would email every free time in it at once.
-- Safe to run more than once.
alter table pitch_watch_settings drop constraint if exists pitch_watch_settings_weeks_ahead_check;
alter table pitch_watch_settings add constraint pitch_watch_settings_weeks_ahead_check check (weeks_ahead between 1 and 26);
alter table pitch_watch_settings add column if not exists search_from date;
alter table pitch_watch_settings add column if not exists search_to date;
alter table pitch_watch_settings drop constraint if exists pitch_watch_settings_period;
alter table pitch_watch_settings add constraint pitch_watch_settings_period check (
  (search_from is null and search_to is null)
  or (search_from is not null and search_to is not null and search_to >= search_from and search_to - search_from < 182));

create or replace function app.pitch_search_changed() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update pitch_watches set last_scanned_at = null where last_scanned_at is not null;
  return new;
end $$;
revoke all on function app.pitch_search_changed() from public, anon, authenticated;
drop trigger if exists search_changed on pitch_watch_settings;
create trigger search_changed after update on pitch_watch_settings for each row
  when ((old.weeks_ahead, old.min_minutes, old.windows, old.search_from, old.search_to)
        is distinct from (new.weeks_ahead, new.min_minutes, new.windows, new.search_from, new.search_to))
  execute function app.pitch_search_changed();

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.140.0','feature','Pitch watch: search further ahead or between two dates',
  'The pitch watch can search up to 26 weeks ahead (was 12), or between two dates you choose, for example 1 April to 30 June. After a change the next check fills the list without sending alerts.','2026-12-23')
on conflict (version) do nothing;
