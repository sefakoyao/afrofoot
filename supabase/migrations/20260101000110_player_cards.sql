-- 0110 Player cards with a picture and more statistics (release 0.124.0).
--  * federation_players.website_photo: a picture for the website's "Meet the squad", uploaded by an admin (Admin →
--    Palloliitto players) into public-media/squad/<player>/. Separate from the player's profile photo (player-photos,
--    private). website_photo_agreed_at: when the admin confirmed that the player (a guardian for an under-18) agreed; a
--    picture cannot be stored without it. The Palloliitto sync never touches either column.
--  * public_squad gains photo, all-time games and goals (league and cup, as public_top_scorers), and minutes and clean
--    sheets from the club's own game records. Those two are shown only when the records cover at least as many games as
--    Palloliitto counts, so a season recorded in part never shows a too low number.
--  * Yellow and red cards are deliberately left out: opponents could use them against the team.
-- Safe to run more than once.

alter table federation_players add column if not exists website_photo text;
alter table federation_players add column if not exists website_photo_agreed_at timestamptz;
alter table federation_players drop constraint if exists federation_players_website_photo;
alter table federation_players add constraint federation_players_website_photo check (website_photo is null or
  (website_photo_agreed_at is not null and website_photo ~ '^squad/[0-9]{1,12}/[0-9a-f-]{36}\.jpg$'));

create or replace view public_squad as
select fp.external_id as id, fp.display_name, fp.shirt_number, fp.position, st.goals, st.appearances, st.season as stats_season,
  case when p.id is null then null else (
    select coalesce(sum(ms.assists), 0)::int from match_player_stats ms join matches m on m.id = ms.match_id
     where ms.player_id = p.id and extract(year from m.kickoff_at at time zone 'Europe/Helsinki') = coalesce(st.season, extract(year from now() at time zone 'Europe/Helsinki'))
  ) end as assists,
  case when p.market_value_public then p.market_value_eur end as market_value,
  coalesce(p.open_to_offers, false) as open_to_offers,
  fp.website_photo as photo, al.games as all_games, al.goals as all_goals, own.minutes,
  case when fp.position = 'goalkeeper' then own.clean_sheets end as clean_sheets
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
left join lateral (
  select sum(fs.appearances)::int as games, sum(fs.goals)::int as goals
  from federation_player_stats fs
  join federation_competitions c on c.external_id = fs.competition_external_id and c.kind in ('league', 'cup') and c.show_publicly
  where fs.player_external_id = fp.external_id
) al on true
left join lateral (
  select sum(ms.minutes)::int as minutes, count(*) filter (where ms.clean_sheet)::int as clean_sheets
  from match_player_stats ms join matches m on m.id = ms.match_id
  where ms.player_id = p.id and ms.minutes > 0 and extract(year from m.kickoff_at at time zone 'Europe/Helsinki') = st.season
  having count(*) >= st.appearances and count(*) > 0
) own on true
where fp.on_roster and not fp.hidden and not coalesce(p.website_hidden, false);
grant select on public_squad to anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.124.0','feature','Bigger player cards with a picture',
  'The website''s "Meet the squad" shows bigger cards, four in a row at most, with the shirt number on the player''s picture and games, goals and assists below. Pointing at or tapping a card opens more statistics. Admins add the pictures in Palloliitto → Squad, once the player has agreed.','2026-12-22')
on conflict (version) do nothing;
