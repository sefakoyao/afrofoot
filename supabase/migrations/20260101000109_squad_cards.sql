-- 0109 Squad cards on the website (release 0.121.0): assists from the club's own game records, an optional market value
-- and "Open to offers" for scouts.
--  * players.market_value_eur (whole euros, 0–100 000 000), market_value_public (shown on the website only when true:
--    the player agreed, a guardian for an under-18) and open_to_offers. Only admins change them (app.guard_market_fields):
--    not the player, not a coach.
--  * match_player_stats.edited_at: goals and assists typed in after the game (game page in the app, "Goals and
--    assists"). app.finalize_match_stats keeps them when the events are recomputed; other rows stay automatic.
--  * public_squad (the website's "Meet the squad") gains assists (the player's own game records in the year of the shown
--    league season, linked club players only), market_value (only when public) and open_to_offers. Games and goals stay
--    Palloliitto's.
--  * Fix: a squad player without a position made the recompute fail (clean_sheet null); now false.
-- Safe to run more than once.

alter table players add column if not exists market_value_eur int check (market_value_eur is null or market_value_eur between 0 and 100000000);
alter table players add column if not exists market_value_public boolean not null default false;
alter table players add column if not exists open_to_offers boolean not null default false;

create or replace function app.guard_market_fields() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or app.is_admin() then return new; end if;
  if (new.market_value_eur, new.market_value_public, new.open_to_offers) is distinct from (old.market_value_eur, old.market_value_public, old.open_to_offers) then
    raise exception 'Only admins set the market value and "Open to offers"' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function app.guard_market_fields() from public, anon, authenticated;
drop trigger if exists guard_market on players;
create trigger guard_market before update on players for each row execute function app.guard_market_fields();
create or replace function app.guard_market_insert() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not app.is_admin() and (new.market_value_eur is not null or new.market_value_public or new.open_to_offers) then
    raise exception 'Only admins set the market value and "Open to offers"' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function app.guard_market_insert() from public, anon, authenticated;
drop trigger if exists guard_market_insert on players;
create trigger guard_market_insert before insert on players for each row execute function app.guard_market_insert();

-- goals and assists typed in after the game
alter table match_player_stats add column if not exists edited_at timestamptz;
create or replace function app.stamp_stats_edit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- a person changing goals or assists marks the row as typed in; the recompute (app.finalize_match_stats, which runs
  -- inside the coach's own change of an event) never does
  if coalesce(current_setting('app.recompute', true), '') = 'on' then return new; end if;
  if auth.uid() is not null and (tg_op = 'INSERT' or (new.goals, new.assists) is distinct from (old.goals, old.assists)) then new.edited_at := now(); end if;
  return new;
end $$;
revoke all on function app.stamp_stats_edit() from public, anon, authenticated;
drop trigger if exists stamp_edit on match_player_stats;
create trigger stamp_edit before insert or update on match_player_stats for each row execute function app.stamp_stats_edit();

-- the statistics of a finished match (0012), keeping goals and assists typed in after the game
create or replace function app.finalize_match_stats(p_match uuid) returns void language plpgsql security definer set search_path = public as $$
declare m matches; endmin int;
begin
  select * into m from matches where id = p_match;
  select greatest(90, coalesce(max(minute), 90)) into endmin from match_events where match_id = p_match and type = 'full_time' and not voided;
  perform set_config('app.recompute', 'on', true);
  insert into match_player_stats (match_id, player_id, minutes, goals, assists, yellow_cards, red_card, clean_sheet)
  select s.match_id, s.player_id,
    greatest(0, least(endmin, coalesce(
        (select min(e.minute) from match_events e where e.match_id = s.match_id and not e.voided and e.player_id = s.player_id and e.type in ('red_card','second_yellow')),
        (select e.minute from match_events e where e.match_id = s.match_id and not e.voided and e.type = 'substitution' and e.player_out_id = s.player_id limit 1), endmin))
      - case when s.status = 'starter' then 0 else coalesce((select e.minute from match_events e where e.match_id = s.match_id and not e.voided and e.type = 'substitution' and e.player_id = s.player_id limit 1), endmin) end),
    (select count(*) from match_events e where e.match_id = s.match_id and not e.voided and e.side = 'us' and e.type in ('goal','penalty_scored') and e.player_id = s.player_id),
    (select count(*) from match_events e where e.match_id = s.match_id and not e.voided and e.assist_player_id = s.player_id),
    least(2, (select count(*) from match_events e where e.match_id = s.match_id and not e.voided and e.type in ('yellow_card','second_yellow') and e.player_id = s.player_id)),
    exists (select 1 from match_events e where e.match_id = s.match_id and not e.voided and e.type in ('red_card','second_yellow') and e.player_id = s.player_id),
    -- a squad player without a position is no goalkeeper (before 0109 this was null and the whole recompute failed)
    coalesce(s.position = 'goalkeeper' and s.status = 'starter' and coalesce(m.goals_against, 0) = 0, false)
  from match_squad s where s.match_id = p_match and s.status <> 'not_selected'
  on conflict (match_id, player_id) do update set minutes = excluded.minutes,
    goals = case when match_player_stats.edited_at is null then excluded.goals else match_player_stats.goals end,
    assists = case when match_player_stats.edited_at is null then excluded.assists else match_player_stats.assists end,
    yellow_cards = excluded.yellow_cards, red_card = excluded.red_card, clean_sheet = excluded.clean_sheet;
  perform set_config('app.recompute', '', true);
end $$;

-- the website's squad (0042) with assists, the public market value and "Open to offers"
drop view if exists public_squad;
create view public_squad as
select fp.external_id as id, fp.display_name, fp.shirt_number, fp.position, st.goals, st.appearances, st.season as stats_season,
  case when p.id is null then null else (
    select coalesce(sum(ms.assists), 0)::int from match_player_stats ms join matches m on m.id = ms.match_id
     where ms.player_id = p.id and extract(year from m.kickoff_at at time zone 'Europe/Helsinki') = coalesce(st.season, extract(year from now() at time zone 'Europe/Helsinki'))
  ) end as assists,
  case when p.market_value_public then p.market_value_eur end as market_value,
  coalesce(p.open_to_offers, false) as open_to_offers
from federation_players fp
join federation_teams ft on ft.external_id = fp.team_external_id and ft.is_club
left join players p on p.id = fp.player_id
left join lateral (
  select fs.goals, fs.appearances, c.season
  from federation_player_stats fs
  join federation_competitions c on c.external_id = fs.competition_external_id and c.kind = 'league' and c.show_publicly
  where fs.player_external_id = fp.external_id
  order by c.season desc nulls last, fs.appearances desc
  limit 1
) st on true
where fp.on_roster and not fp.hidden and not coalesce(p.website_hidden, false);
grant select on public_squad to anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.121.0','feature','New squad cards on the website, assists and market value',
  'The website''s "Meet the squad" shows a card per player in the club''s poster style, with games and goals (Palloliitto) and assists from our own game records. After a game, coaches type each player''s goals and assists on the game page. Admins can enter a market value and mark a player "Open to offers" in Palloliitto → Squad; the value is shown on the website only when "Show on the website" is ticked.','2026-12-21')
on conflict (version) do nothing;
