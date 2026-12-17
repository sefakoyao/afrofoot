-- 0105 "We're LIVE" posts at kick-off (release 0.118.0). When a club game is streamed (its own Veo link, migration 0104,
-- or the club's YouTube channel, site setting "live"), a short post is queued for each switched-on platform (site setting
-- "social_posting", migration 0071) at kick-off, with the link to the game's page on the website. The 10-minute
-- publisher sends it like the other posts; for the YouTube channel the app first checks that the channel is really live
-- and waits until it is (an hour after kick-off at most, then it does not post).
--  * social_posts: a post is about a news article or about a game (match_external_id), never both.
--  * One LIVE post per game and platform. A post an admin cancelled or removed is not queued again.
--  * app.queue_live_posts(), run before every 10-minute publisher call: queues the games of the next two days, moves
--    the time of a waiting post when the kick-off changes, cancels a waiting post when the game is no longer streamed
--    (or cancelled), or when the admin switched the LIVE posts off.
--  * Site setting "live_posts" ({"on": true}, not public): Admin → Palloliitto → Live streams switches it.
-- Safe to run more than once. Needs migrations 0071 and 0104.
do $$ begin
  if to_regclass('public.match_streams') is null or to_regprocedure('public.claim_social_posts(text[],integer)') is null then
    raise exception 'Install migrations 0071 (social publishing) and 0104 (live streams) first';
  end if;
end $$;

alter table social_posts alter column news_post_id drop not null;
alter table social_posts add column if not exists match_external_id text references federation_matches(external_id) on delete cascade;
alter table social_posts drop constraint if exists social_posts_subject;
alter table social_posts add constraint social_posts_subject check (num_nonnulls(news_post_id, match_external_id) = 1);
create unique index if not exists social_posts_one_live_per_platform on social_posts (match_external_id, platform)
  where match_external_id is not null and status not in ('cancelled', 'removed');

insert into site_settings (key, value, is_public) values ('live_posts', '{"on": true}', false)
on conflict (key) do nothing;

create or replace function app.queue_live_posts(p_site_url text default 'https://www.afrofoot.club') returns int
language plpgsql security definer set search_path = public as $$
declare
  v_on boolean := coalesce((select (value ->> 'on')::boolean from site_settings where key = 'live_posts'), false);
  v_channel boolean := coalesce((select value ->> 'youtube_channel' ~ '^UC[\w-]{22}$' from site_settings where key = 'live'), false);
  v_sp jsonb := coalesce((select value from site_settings where key = 'social_posting'), '{}');
  v_site text := rtrim(coalesce(nullif(p_site_url, ''), 'https://www.afrofoot.club'), '/');
  g record; v_p text; v_cap text; v_link text; n int := 0;
begin
  -- waiting LIVE posts of games that are no longer streamed, cancelled, or with the LIVE posts switched off
  update social_posts s set status = 'cancelled', error = 'Not posted: the game is no longer streamed, or LIVE posts are off.'
   where s.match_external_id is not null and s.status in ('waiting', 'scheduled')
     and (not v_on or not exists (
       select 1 from federation_matches m
        where m.external_id = s.match_external_id and m.kickoff_at is not null and coalesce(m.status, 'fixture') = 'fixture'
          and (v_channel or exists (select 1 from match_streams ms where ms.match_external_id = m.external_id))));
  if not v_on then return 0; end if;
  -- a kick-off that moved: the waiting post moves with it
  update social_posts s set post_at = m.kickoff_at
    from federation_matches m
   where m.external_id = s.match_external_id and s.status in ('waiting', 'scheduled') and s.post_at is distinct from m.kickoff_at;
  for g in
    select m.external_id, m.home_name, m.away_name, m.kickoff_at
      from federation_matches m
      join federation_competitions c on c.external_id = m.competition_external_id and c.show_publicly
     where m.kickoff_at between now() - interval '30 minutes' and now() + interval '2 days'
       and coalesce(m.status, 'fixture') = 'fixture'
       and exists (select 1 from federation_teams t where t.is_club and t.external_id in (m.home_external_id, m.away_external_id))
       and (v_channel or exists (select 1 from match_streams ms where ms.match_external_id = m.external_id))
  loop
    v_link := v_site || '/results/' || g.external_id;
    foreach v_p in array array['facebook', 'instagram', 'linkedin', 'x'] loop
      continue when coalesce((v_sp ->> v_p)::boolean, false) is not true;
      continue when exists (select 1 from social_posts where match_external_id = g.external_id and platform = v_p);
      v_cap := case v_p
        when 'instagram' then format(E'🔴 LIVE NOW: %s – %s\nWatch the game live, link in bio.\nKatso ottelu suorana, linkki biossa.\n#afrofootclub #football #jalkapallo', g.home_name, g.away_name)
        when 'x' then format(E'🔴 LIVE NOW: %s – %s\nWatch live / Katso suorana: %s\n#afrofootclub', left(g.home_name, 60), left(g.away_name, 60), v_link)
        else format(E'🔴 LIVE NOW: %s – %s\nWatch the game live / Katso ottelu suorana:\n%s\n#afrofootclub #football #jalkapallo', g.home_name, g.away_name, v_link) end;
      insert into social_posts (match_external_id, platform, caption, status, post_at)
      values (g.external_id, v_p, left(v_cap, 2200), 'waiting', g.kickoff_at);
      n := n + 1;
    end loop;
  end loop;
  return n;
end $$;
revoke all on function app.queue_live_posts(text) from public, anon, authenticated;

-- for the app (service role): when a stream, the channel or the switch is saved, and in the publisher's own run
create or replace function public.queue_live_posts(p_site_url text default 'https://www.afrofoot.club') returns int
language sql security definer set search_path = public as $$ select app.queue_live_posts(p_site_url) $$;
revoke all on function public.queue_live_posts(text) from public, anon, authenticated;
grant execute on function public.queue_live_posts(text) to service_role;

-- the 10-minute job (0071) queues the LIVE posts first
create or replace function app.ping_social_publisher() returns bigint language plpgsql security definer set search_path = public as $$
declare k text := app.vault_secret('cron_secret'); rid bigint;
begin
  begin perform public.queue_live_posts(); exception when others then raise notice 'LIVE posts not queued: %', sqlerrm; end;
  if k is null or to_regprocedure('net.http_get(text,jsonb,jsonb,integer)') is null then return null; end if;
  if not exists (select 1 from social_posts where status in ('waiting', 'scheduled', 'posting') and post_at <= now() and post_at > now() - interval '3 days') then return null; end if;
  execute 'select net.http_get(url := $1, params := $2, headers := $3, timeout_milliseconds := 60000)' into rid
    using rtrim(coalesce(app.vault_secret('app_url'), 'https://app.afrofoot.club'), '/') || '/api/social/publish', '{}'::jsonb,
          jsonb_build_object('Authorization', 'Bearer ' || k);
  return rid;
end $$;
revoke all on function app.ping_social_publisher() from public, anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.118.0','feature','"We''re LIVE" posts at kick-off',
  'When a club game is streamed (its Veo link or the club''s YouTube channel), the app posts "LIVE NOW" with the link to the game''s page on the website to the switched-on social media accounts at kick-off. For the YouTube channel it waits until the stream has really started. Admin → Palloliitto → Live streams switches it on or off; the posts are listed under Website → Social media, where they can be posted now or cancelled before they go out.','2026-12-17')
on conflict (version) do nothing;
