-- 0153 The league table updates by itself (release 0.168.0). Supabase asks the member app (/api/league/sync) at 11 past
-- the hour when an update is due: once every morning from 06:00, and after the club's games until the result is in.
-- A failed update is tried again an hour later. Needs the Vault secret "cron_secret" (like the LIVE posts, 0105).

alter table sync_runs add column if not exists note text;
comment on column sync_runs.note is 'What a successful run could not read (field names and counts, no personal data).';

create or replace function app.league_sync_due(p_now timestamptz default now()) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (value ->> 'enabled')::boolean from site_settings where key = 'federation'), false)
    and not exists (select 1 from sync_runs where kind = 'federation' and started_at > p_now - interval '50 minutes' and started_at <= p_now)
    and (
      -- this morning's update has not worked yet
      ((p_now at time zone 'Europe/Helsinki')::time >= '06:00' and not exists (
        select 1 from sync_runs where kind = 'federation' and status = 'ok'
          and started_at >= (date_trunc('day', p_now at time zone 'Europe/Helsinki') + interval '6 hours') at time zone 'Europe/Helsinki'))
      -- a club game started 2 to 8 hours ago and its result is not in yet
      or exists (
        select 1 from federation_matches m join federation_teams t on t.external_id in (m.home_external_id, m.away_external_id) and t.is_club
         where m.status = 'fixture' and m.kickoff_at between p_now - interval '8 hours' and p_now - interval '2 hours'));
$$;
revoke all on function app.league_sync_due(timestamptz) from public, anon, authenticated;

create or replace function app.ping_league_sync(p_now timestamptz default now()) returns bigint
language plpgsql security definer set search_path = public as $$
declare k text := app.vault_secret('cron_secret'); rid bigint;
begin
  if k is null or to_regprocedure('net.http_get(text,jsonb,jsonb,integer)') is null then return null; end if;
  if not app.league_sync_due(p_now) then return null; end if;
  execute 'select net.http_get(url := $1, params := $2, headers := $3, timeout_milliseconds := 120000)' into rid
    using rtrim(coalesce(app.vault_secret('app_url'), 'https://app.afrofoot.club'), '/') || '/api/league/sync', '{}'::jsonb,
          jsonb_build_object('Authorization', 'Bearer ' || k);
  return rid;
end $$;
revoke all on function app.ping_league_sync(timestamptz) from public, anon, authenticated;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    if exists (select 1 from pg_available_extensions where name = 'pg_net') then create extension if not exists pg_net; end if;
    perform cron.schedule('afrofoot-league-sync', '11 * * * *', 'select app.ping_league_sync();');
  end if;
exception when others then raise notice 'Could not schedule the league update (%). Enable pg_cron and pg_net under Database > Extensions and run this file again.', sqlerrm;
end $$;

-- the service writes 0 for a player without a number: show none
create or replace view public_match_starters as
select l.match_external_id, fp.display_name as player_name, coalesce(l.shirt_number, nullif(fp.shirt_number, 0)) as shirt_number, l.goalkeeper,
       (select count(*) from federation_match_events e where e.match_external_id = l.match_external_id and e.player_external_id = l.player_external_id and e.kind = 'goal')::int as goals,
       (select count(*) from federation_match_events e where e.match_external_id = l.match_external_id and e.player_external_id = l.player_external_id and e.kind = 'yellow')::int as yellow,
       (select count(*) from federation_match_events e where e.match_external_id = l.match_external_id and e.player_external_id = l.player_external_id and e.kind = 'red')::int as red
from federation_match_lineups l
join federation_matches m on m.external_id = l.match_external_id
join federation_competitions c on c.external_id = m.competition_external_id and c.show_publicly
join federation_teams t on t.external_id = l.team_external_id and t.is_club
join federation_players fp on fp.external_id = l.player_external_id
left join players p on p.id = fp.player_id
where l.started and not fp.hidden and not coalesce(p.website_hidden, false);

-- read the line-ups without numbers once more
update federation_matches m set details_synced_at = null
 where m.details_synced_at is not null
   and exists (select 1 from federation_match_lineups l where l.match_external_id = m.external_id)
   and not exists (select 1 from federation_match_lineups l where l.match_external_id = m.external_id and l.shirt_number is not null)
   and not exists (select 1 from app_releases where version = '0.168.0');

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.168.0','feature','The league table updates by itself','The league table, results and line-ups from Palloliitto update every morning and a few hours after each of the club''s games, and a failed update is tried again an hour later. The admin home page says so if the updates stop. The button still works.','2026-12-29')
on conflict (version) do nothing;
