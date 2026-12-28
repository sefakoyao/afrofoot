-- 0149 Match recordings (release 0.164.0). When Veo Live streams a club game to the club's YouTube channel, the app finds
-- the video while the game is on (the 10-minute job) and keeps it on the game's page on the website, with no link to paste.
--  * match_recordings: a YouTube video of a Palloliitto game. A stream that broke off and was started again gives several
--    parts. "hidden" takes one off the website; it is then not added again by the job.
--  * record_match_video(video): for the app (service role). The game is the club game that is being played now: kick-off
--    at most 2 hours 30 minutes ago; with two, the one that started last. A video already saved is left as it is.
--  * The job calls the app also while such a game is on, not only when a social post is due.
--  * public_match_recordings: what the website shows (no hidden ones, only games of competitions shown publicly).
-- Safe to run more than once. Needs migrations 0104 and 0105.
create table if not exists match_recordings (
  youtube_id text primary key check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  match_external_id text not null references federation_matches(external_id) on delete cascade,
  hidden boolean not null default false,
  added_by uuid default auth.uid() references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists match_recordings_match on match_recordings (match_external_id, created_at);
alter table match_recordings enable row level security;
revoke all on match_recordings from anon;
drop policy if exists admin_all on match_recordings;
create policy admin_all on match_recordings for all to authenticated using (app.is_admin()) with check (app.is_admin());
drop policy if exists coach_all on match_recordings;
create policy coach_all on match_recordings for all to authenticated using (app.is_coach()) with check (app.is_coach());
drop trigger if exists touch on match_recordings;
create trigger touch before update on match_recordings for each row execute function app.touch_updated_at();
drop trigger if exists audit on match_recordings;
create trigger audit after insert or update or delete on match_recordings for each row execute function app.audit();

-- the club game that is being played now, for the club's YouTube channel; null when there is none
create or replace function app.match_on_now() returns text language sql stable security definer set search_path = public as $$
  select m.external_id from federation_matches m
    join federation_competitions c on c.external_id = m.competition_external_id and c.show_publicly
   where m.kickoff_at between now() - interval '150 minutes' and now()
     and coalesce(m.status, 'fixture') in ('fixture', 'played')
     and exists (select 1 from federation_teams t where t.is_club and t.external_id in (m.home_external_id, m.away_external_id))
     and exists (select 1 from site_settings where key = 'live' and value ->> 'youtube_channel' ~ '^UC[\w-]{22}$')
   order by m.kickoff_at desc limit 1
$$;
revoke all on function app.match_on_now() from public, anon, authenticated;

create or replace function public.match_on_now() returns text language sql stable security definer set search_path = public as $$ select app.match_on_now() $$;
revoke all on function public.match_on_now() from public, anon, authenticated;
grant execute on function public.match_on_now() to service_role;

-- Keeps the video that is live now as a recording of the game that is on. Returns the game, null when nothing was added.
create or replace function public.record_match_video(p_video text) returns text language plpgsql security definer set search_path = public as $$
declare v_game text := app.match_on_now();
begin
  if v_game is null then return null; end if;
  insert into match_recordings (youtube_id, match_external_id) values (p_video, v_game) on conflict (youtube_id) do nothing;
  return case when found then v_game end;
end $$;
revoke all on function public.record_match_video(text) from public, anon, authenticated;
grant execute on function public.record_match_video(text) to service_role;

create or replace view public_match_recordings as
select r.match_external_id, r.youtube_id, r.created_at
from match_recordings r
join federation_matches m on m.external_id = r.match_external_id
join federation_competitions c on c.external_id = m.competition_external_id and c.show_publicly
where not r.hidden and exists (select 1 from federation_teams t where t.is_club and t.external_id in (m.home_external_id, m.away_external_id));
grant select on public_match_recordings to anon, authenticated;

-- 0105 again: the job also calls the app while a club game is on
create or replace function app.ping_social_publisher() returns bigint language plpgsql security definer set search_path = public as $$
declare k text := app.vault_secret('cron_secret'); rid bigint;
begin
  begin perform public.queue_live_posts(); exception when others then raise notice 'LIVE posts not queued: %', sqlerrm; end;
  if k is null or to_regprocedure('net.http_get(text,jsonb,jsonb,integer)') is null then return null; end if;
  if app.match_on_now() is null
     and not exists (select 1 from social_posts where status in ('waiting', 'scheduled', 'posting') and post_at <= now() and post_at > now() - interval '3 days') then return null; end if;
  execute 'select net.http_get(url := $1, params := $2, headers := $3, timeout_milliseconds := 60000)' into rid
    using rtrim(coalesce(app.vault_secret('app_url'), 'https://app.afrofoot.club'), '/') || '/api/social/publish', '{}'::jsonb,
          jsonb_build_object('Authorization', 'Bearer ' || k);
  return rid;
end $$;
revoke all on function app.ping_social_publisher() from public, anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.164.0','feature','Match recordings on the website','A club game streamed with Veo Live to the club''s YouTube channel stays on the game''s page on the website: the app finds the video during the game, with no link to paste. Admin or Coach → Palloliitto → Live streams lists the recordings, where one can be hidden, and a YouTube link can be added to a game that was not streamed.','2026-12-28')
on conflict (version) do nothing;
