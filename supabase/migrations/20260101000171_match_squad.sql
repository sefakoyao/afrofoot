-- 0171 Match page: the club's whole squad of a game, starters and substitutes (release 0.182.0).
-- Takes the place of public_match_starters (0152, 0153). Players hidden from the website (federation_players.hidden,
-- players.website_hidden) and players not in our list are rows without a name, number, goals or cards.
drop view if exists public_match_starters;
drop view if exists public_match_squad;
create view public_match_squad as
select l.match_external_id, l.started, l.goalkeeper and v.shown as goalkeeper, case when v.shown then fp.display_name end as player_name,
       case when v.shown then coalesce(l.shirt_number, nullif(fp.shirt_number, 0)) end as shirt_number,
       case when v.shown then (select count(*) from federation_match_events e where e.match_external_id = l.match_external_id and e.player_external_id = l.player_external_id and e.kind = 'goal')::int else 0 end as goals,
       case when v.shown then (select count(*) from federation_match_events e where e.match_external_id = l.match_external_id and e.player_external_id = l.player_external_id and e.kind = 'yellow')::int else 0 end as yellow,
       case when v.shown then (select count(*) from federation_match_events e where e.match_external_id = l.match_external_id and e.player_external_id = l.player_external_id and e.kind = 'red')::int else 0 end as red
from federation_match_lineups l
join federation_matches m on m.external_id = l.match_external_id
join federation_competitions c on c.external_id = m.competition_external_id and c.show_publicly
join federation_teams t on t.external_id = l.team_external_id and t.is_club
left join federation_players fp on fp.external_id = l.player_external_id
left join players p on p.id = fp.player_id
cross join lateral (select fp.external_id is not null and not fp.hidden and not coalesce(p.website_hidden, false) as shown) v;
comment on view public_match_squad is 'Owner''s rights on purpose: the club''s squad in public games for the match page; hidden players without name, number, goals or cards.';
revoke all on public_match_squad from public, anon, authenticated;
grant select on public_match_squad to anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.182.0','feature','Match page: the whole squad','Website: a game''s page shows the club''s whole squad, starters first and then the substitutes, with numbers on club shirts, goals and cards. Players hidden from the website stand as "Club player".','2026-12-30')
on conflict (version) do nothing;
