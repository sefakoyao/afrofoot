-- 0106 A player added back to a team can reply to its trainings and games (release 0.118.2). Until now the reply rows
-- (session_attendance, match_availability) of upcoming events were only made when a player was inserted into a team
-- (trigger roster_backfill, migration 0007). Adding someone who had left reopens their old row (left_on back to null),
-- an update, so they saw the team's events but had no "I'm in / Can't come" buttons. Likewise an event moved to another
-- team kept only the old team's rows.
--  * roster_backfill now also runs when a player's row is reopened or moved to another team season.
--  * seed_attendance / seed_availability now also run when a training or game moves to another team season (the old
--    team's answers stay).
--  * Once: every player on a team gets the missing rows of its upcoming scheduled trainings and games.
-- Safe to run more than once.

drop trigger if exists roster_backfill on team_players;
create trigger roster_backfill after insert or update of left_on, team_season_id on team_players for each row
  execute function app.roster_join_backfill();

drop trigger if exists seed_attendance_moved on training_sessions;
create trigger seed_attendance_moved after update of team_season_id on training_sessions for each row
  when (old.team_season_id is distinct from new.team_season_id) execute function app.seed_session_attendance();
drop trigger if exists seed_availability_moved on matches;
create trigger seed_availability_moved after update of team_season_id on matches for each row
  when (old.team_season_id is distinct from new.team_season_id) execute function app.seed_match_availability();

insert into session_attendance (session_id, player_id)
select s.id, tp.player_id from training_sessions s join team_players tp on tp.team_season_id = s.team_season_id and tp.left_on is null
 where s.starts_at > now() and s.status = 'scheduled'
on conflict do nothing;
insert into match_availability (match_id, player_id)
select m.id, tp.player_id from matches m join team_players tp on tp.team_season_id = m.team_season_id and tp.left_on is null
 where m.kickoff_at > now() and m.status = 'scheduled'
on conflict do nothing;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.118.2','fix','Players added back to a team can reply to its trainings',
  'A player who had left a team and was added back saw the team''s trainings and games but could not answer them. They now get the upcoming events when they are added back, and the players affected so far have them already. An event moved to another team is offered to that team''s players too.','2026-12-19')
on conflict (version) do nothing;
