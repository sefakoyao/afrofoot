-- 0150 Stream links from Palloliitto (release 0.165.0). Either team can add a stream link to a game in Palloliitto's Taso.
-- The sync keeps it with the game, so the game's page on the website can link to it: mostly the opponent's stream of an
-- away game. The club's own Veo link or recording always comes first (decided on the page).
--  * federation_matches.stream_url: an https address, written by the sync and, around kick-off, by the 10-minute job.
--  * federation_matches.stream_hidden: the address an admin or coach took off the website; another address shows again.
--  * matches_near_kickoff(): for the app (service role): club games from 90 minutes before kick-off to 2 h 30 min after.
--  * public_match_taso_streams: what the website reads.
-- Safe to run more than once. Needs migration 0149.
alter table federation_matches add column if not exists stream_url text;
alter table federation_matches add column if not exists stream_hidden text;
alter table federation_matches drop constraint if exists federation_matches_stream_url;
alter table federation_matches add constraint federation_matches_stream_url
  check (stream_url is null or (char_length(stream_url) <= 500 and stream_url ~ '^https://[^/\s"''<>@]+\.[^\s"''<>]+$'));

create or replace function app.matches_near_kickoff() returns setof text language sql stable security definer set search_path = public as $$
  select m.external_id from federation_matches m
    join federation_competitions c on c.external_id = m.competition_external_id and c.show_publicly
   where m.kickoff_at between now() - interval '150 minutes' and now() + interval '90 minutes'
     and coalesce(m.status, 'fixture') in ('fixture', 'played')
     and exists (select 1 from federation_teams t where t.is_club and t.external_id in (m.home_external_id, m.away_external_id))
   order by m.kickoff_at limit 4
$$;
revoke all on function app.matches_near_kickoff() from public, anon, authenticated;
create or replace function public.matches_near_kickoff() returns setof text language sql stable security definer set search_path = public as $$ select app.matches_near_kickoff() $$;
revoke all on function public.matches_near_kickoff() from public, anon, authenticated;
grant execute on function public.matches_near_kickoff() to service_role;

-- takes the link off the website, or shows it again: admins and coaches
create or replace function public.hide_taso_stream(p_match text, p_hidden boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not (app.is_admin() or app.is_coach()) then raise exception 'admins and coaches only' using errcode = '42501'; end if;
  update federation_matches set stream_hidden = case when p_hidden then stream_url end where external_id = p_match and stream_url is not null;
  if not found then raise exception 'no stream link on this game' using errcode = '22023'; end if;
end $$;
revoke all on function public.hide_taso_stream(text, boolean) from public, anon;
grant execute on function public.hide_taso_stream(text, boolean) to authenticated;

create or replace view public_match_taso_streams as
select m.external_id as match_external_id, m.stream_url as url
from federation_matches m
join federation_competitions c on c.external_id = m.competition_external_id and c.show_publicly
where m.stream_url is not null and m.stream_hidden is distinct from m.stream_url
  and exists (select 1 from federation_teams t where t.is_club and t.external_id in (m.home_external_id, m.away_external_id));
grant select on public_match_taso_streams to anon, authenticated;

-- 0149 again: the job calls the app also from 90 minutes before a club game
create or replace function app.ping_social_publisher() returns bigint language plpgsql security definer set search_path = public as $$
declare k text := app.vault_secret('cron_secret'); rid bigint;
begin
  begin perform public.queue_live_posts(); exception when others then raise notice 'LIVE posts not queued: %', sqlerrm; end;
  if k is null or to_regprocedure('net.http_get(text,jsonb,jsonb,integer)') is null then return null; end if;
  if not exists (select 1 from app.matches_near_kickoff())
     and not exists (select 1 from social_posts where status in ('waiting', 'scheduled', 'posting') and post_at <= now() and post_at > now() - interval '3 days') then return null; end if;
  execute 'select net.http_get(url := $1, params := $2, headers := $3, timeout_milliseconds := 60000)' into rid
    using rtrim(coalesce(app.vault_secret('app_url'), 'https://app.afrofoot.club'), '/') || '/api/social/publish', '{}'::jsonb,
          jsonb_build_object('Authorization', 'Bearer ' || k);
  return rid;
end $$;
revoke all on function app.ping_social_publisher() from public, anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.165.0','feature','Opponents'' streams on the match pages','A stream link that a team adds to a game in Palloliitto''s Taso shows on the game''s page on the website as "Watch the stream", mostly for away games. The club''s own video always comes first. Checked every morning and every 10 minutes around kick-off. Admin or Coach → Palloliitto → Live streams: hide a wrong link.','2026-12-28')
on conflict (version) do nothing;
