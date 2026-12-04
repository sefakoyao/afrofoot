-- 0090 Top scorer of the season on the website (home page and Team page key numbers). Release 0.98.1.
-- The latest season in which the club has scored in a public league or cup game (the ongoing season, or the last one
-- between seasons): the club's top three scorers of that season, league and cup goals together, never friendlies.
-- Same safeguards as the all-time list (0043): a player hidden by the club or who removed themselves is never listed.
-- Players level on goals share the rank.

create or replace view public_season_top_scorers as
with base as (
  select fp.external_id, fp.display_name, fp.on_roster, c.season, fs.goals, fs.appearances
  from federation_players fp
  join federation_teams ft on ft.external_id = fp.team_external_id and ft.is_club
  left join players p on p.id = fp.player_id
  join federation_player_stats fs on fs.player_external_id = fp.external_id
  join federation_competitions c on c.external_id = fs.competition_external_id and c.kind in ('league', 'cup') and c.show_publicly
  where not fp.hidden and not coalesce(p.website_hidden, false) and c.season is not null
), cur as (
  select max(season) as season from base where goals > 0
), totals as (
  select b.display_name, b.on_roster, b.season, sum(b.goals)::int as goals, sum(b.appearances)::int as appearances
  from base b join cur on b.season = cur.season
  group by b.external_id, b.display_name, b.on_roster, b.season
)
select (rank() over (order by goals desc))::int as rank, season, display_name, goals, appearances, on_roster as current_player
from totals
where goals > 0
order by rank, appearances, display_name
limit 3;
grant select on public_season_top_scorers to anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.98.1','design','Top scorer of the season',
  'The website''s key numbers (home page and Team page) show the top scorer of the current or last season instead of the all-time top scorer. The all-time top three stay on the Team page.','2026-12-04')
on conflict (version) do nothing;
