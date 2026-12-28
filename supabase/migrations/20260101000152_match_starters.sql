-- 0152 Match page: the club's own starting line-up on the website (release 0.167.0).
-- The line-ups (0098) stay closed to visitors; the view shows only the club's starters of public games: name, number,
-- goals and cards. Players hidden from the website (federation_players.hidden, players.website_hidden) are left out.

alter table federation_match_lineups add column if not exists shirt_number smallint check (shirt_number between 0 and 999);
comment on column federation_match_lineups.shirt_number is 'The number worn in this game (results service); null: the squad number is shown.';

drop view if exists public_match_starters;
create view public_match_starters as
select l.match_external_id, fp.display_name as player_name, coalesce(l.shirt_number, fp.shirt_number) as shirt_number, l.goalkeeper,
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
comment on view public_match_starters is 'Owner''s rights on purpose: the club''s starters of public games for the match page, hidden players left out.';
revoke all on public_match_starters from public, anon, authenticated;
grant select on public_match_starters to anon, authenticated;

-- read the played games with a line-up again, so the numbers are filled in (at most 40 games per run)
update federation_matches m set details_synced_at = null
 where m.details_synced_at is not null
   and exists (select 1 from federation_match_lineups l where l.match_external_id = m.external_id)
   and not exists (select 1 from federation_match_lineups l where l.match_external_id = m.external_id and l.shirt_number is not null)
   and not exists (select 1 from app_releases where version = '0.167.0');

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.167.0','feature','New match page on the website','A game''s page starts with both teams face to face like the LIVE posts: full crests, the score, the scorers and win, draw or loss. Below: the match events minute by minute and the club''s starting line-up with numbers, goals and cards. Players hidden from the website are not in the line-up.','2026-12-28')
on conflict (version) do nothing;
