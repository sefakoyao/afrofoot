-- 0154 Calendar page: a photo per saved place (release 0.169.0). The file is in the public-media bucket under
-- places/<place>/; admins upload it (storage policy of 0009) and only admins change the column.

alter table locations add column if not exists photo_path text;
alter table locations drop constraint if exists locations_photo_path_ok;
alter table locations add constraint locations_photo_path_ok check (photo_path is null or photo_path ~ ('^places/' || id::text || '/[0-9a-f-]{36}\.jpg$'));
comment on column locations.photo_path is 'Photo of the place in public-media, shown on the website''s calendar.';

create or replace function app.guard_place_photo() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.photo_path is distinct from (case when tg_op = 'UPDATE' then old.photo_path end) and auth.uid() is not null and not app.is_admin() then
    raise exception 'Only club admins change the photo of a place.' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function app.guard_place_photo() from public, anon, authenticated;
drop trigger if exists guard_place_photo on locations;
create trigger guard_place_photo before insert or update of photo_path on locations for each row execute function app.guard_place_photo();

-- the website's calendar (0034) with the kind of place and its photo
create or replace view public_schedule as
select m.id, m.event_type::text as event_type, null::text as kind, t.name as team_name, m.opponent as title, m.home_away, m.division,
       m.kickoff_at as starts_at, m.kickoff_at + interval '2 hours' as ends_at, m.status::text as status, m.goals_for, m.goals_against,
       l.name as venue, l.address as venue_address, l.city, l.maps_url, null::text as description, l.kind as venue_kind, l.photo_path as venue_photo
from matches m join team_seasons ts on ts.id = m.team_season_id and ts.is_public join teams t on t.id = ts.team_id
left join locations l on l.id = m.location_id
where m.status in ('scheduled','played','cancelled','postponed')
union all
select s.id, 'practice', null, t.name, s.title, null, null, s.starts_at, s.ends_at, s.status::text, null, null,
       l.name, l.address, l.city, l.maps_url, null, l.kind, l.photo_path
from training_sessions s join team_seasons ts on ts.id = s.team_season_id and ts.is_public join teams t on t.id = ts.team_id
left join locations l on l.id = s.location_id
where s.public
union all
select e.id, 'event', e.kind, t.name, e.title, null, null, e.starts_at, e.ends_at, e.status, null, null,
       l.name, l.address, l.city, l.maps_url, e.description, l.kind, l.photo_path
from club_events e left join team_seasons ts on ts.id = e.team_season_id left join teams t on t.id = ts.team_id
left join locations l on l.id = e.location_id
where e.public and (e.team_season_id is null or ts.is_public);
grant select on public_schedule to anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.169.0','feature','New calendar page with venue photos and a map','The website''s calendar lists the events on one side and shows the chosen event''s place on the other: photo, map, directions and "Add to my calendar". On a phone the place opens inside the event. Admin → Places: add a photo to a place once, and every event there shows it; without a photo a drawing is shown. The Google map loads only when a visitor presses "Show map".','2026-12-29')
on conflict (version) do nothing;
