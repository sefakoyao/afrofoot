-- 0084 Player records: archive or delete duplicates and test players (Admin → People → Player records). Release 0.91.0.
--  * Archive: the record leaves every current team list (left today) and becomes inactive; its history stays (games,
--    invoices, contracts…). Archived players are no longer on lists, so they get no group invoices, reminders or
--    line-ups. Restore makes the record active again (add it back to a team on the team page).
--  * Delete: only a record without an app account (use Merge accounts or Delete account for those) and without history:
--    no answered replies, games, statistics, invoices, memberships, contracts, shirt requests, tasks or Palloliitto link.
--    Its team-list rows, unanswered replies and private details go with it.
-- Admins only; every change is in the audit trail. Needs 0067 (app.has_rows). Safe to run more than once.

-- what a player record has that must not be lost (team lists and unanswered replies are not history)
create or replace function app.player_has_history(p_player uuid) returns boolean language plpgsql stable security definer set search_path = public as $$
declare pl uuid[] := array[p_player];
begin
  return app.has_rows('match_availability', 'player_id', pl, 'availability::text <> ''pending''')
    or app.has_rows('session_attendance', 'player_id', pl, 'availability::text <> ''pending'' or attendance is not null')
    or app.has_rows('match_squad', 'player_id', pl) or app.has_rows('match_player_stats', 'player_id', pl)
    or app.has_rows('match_events', 'player_id', pl) or app.has_rows('match_events', 'assist_player_id', pl) or app.has_rows('match_events', 'player_out_id', pl)
    or app.has_rows('payments', 'player_id', pl) or app.has_rows('memberships', 'player_id', pl) or app.has_rows('player_contracts', 'player_id', pl)
    or app.has_rows('jersey_requests', 'player_id', pl) or app.has_rows('event_tasks', 'player_id', pl) or app.has_rows('federation_players', 'player_id', pl);
end $$;
revoke all on function app.player_has_history(uuid) from public, anon, authenticated;

-- for the page: the records that can be deleted (no account, no history)
create or replace function public.deletable_players() returns setof uuid language sql stable security definer set search_path = public as $$
  select id from players where app.is_admin() and profile_id is null and not app.player_has_history(id)
$$;
revoke all on function public.deletable_players() from public, anon;
grant execute on function public.deletable_players() to authenticated;

create or replace function public.archive_player(p_player uuid, p_archive boolean default true) returns void
language plpgsql security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Europe/Helsinki')::date;
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  if not exists (select 1 from players where id = p_player) then raise exception 'player not found' using errcode = 'P0002'; end if;
  if p_archive then
    update team_players set left_on = greatest(v_today, coalesce(joined_on, v_today)) where player_id = p_player and left_on is null;
    update players set status = 'inactive', updated_at = now() where id = p_player;
  else
    update players set status = 'active', updated_at = now() where id = p_player;
  end if;
end $$;
revoke all on function public.archive_player(uuid, boolean) from public, anon;
grant execute on function public.archive_player(uuid, boolean) to authenticated;

create or replace function public.delete_player_record(p_player uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r players;
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  select * into r from players where id = p_player for update;
  if r.id is null then raise exception 'player not found' using errcode = 'P0002'; end if;
  if r.profile_id is not null then raise exception 'the player has an app account: merge or delete the account instead' using errcode = '42501'; end if;
  if app.player_has_history(p_player) then raise exception 'the player has history: archive it instead' using errcode = '23503'; end if;
  delete from match_availability where player_id = p_player;
  delete from session_attendance where player_id = p_player;
  delete from team_players where player_id = p_player;
  delete from player_private where player_id = p_player;
  if to_regclass('public.player_medical') is not null then execute 'delete from player_medical where player_id = $1' using p_player; end if;
  delete from players where id = p_player;
end $$;
revoke all on function public.delete_player_record(uuid) from public, anon;
grant execute on function public.delete_player_record(uuid) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.91.0','feature','Player records; leave players out of a group invoice',
  'Admin → People → Player records lists every player record (with or without an app account) and flags duplicates: archive a record (off every team list, history kept) or delete one without an account and without history. Invoice a group: untick players (e.g. test players) to leave them out.','2026-12-01')
on conflict (version) do nothing;
