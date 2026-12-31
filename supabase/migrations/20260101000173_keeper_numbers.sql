-- 0173: goalkeeper numbers (1 and 16) can be asked for only by goalkeepers (position or second position). Release 0.184.0.
-- Coaches and admins can still give any number. Requests already open stay open and are flagged for the coach.
-- Safe to run more than once.
create or replace function app.keeper_numbers() returns int[] language sql immutable as $$ select array[1, 16] $$;

create or replace function public.request_shirt_number(p_ts uuid, p_number int, p_note text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_player uuid := app.my_player_id(); v_id uuid; v_missing text[];
begin
  if v_player is null or not app.is_active() then raise exception 'members only' using errcode = '42501'; end if;
  if not exists (select 1 from team_players where team_season_id = p_ts and player_id = v_player and left_on is null) then raise exception 'not your team' using errcode = '42501'; end if;
  -- 0079: the contract and the code of conduct come first
  v_missing := app.shirt_paperwork_missing(v_player);
  if 'contract' = any (v_missing) then raise exception 'paperwork: sign your contract before asking for a shirt number' using errcode = '42501'; end if;
  if 'conduct' = any (v_missing) then raise exception 'paperwork: agree to the code of conduct before asking for a shirt number' using errcode = '42501'; end if;
  if p_number is null or not (p_number = any (app.shirt_set())) then raise exception 'not one of the club''s numbers' using errcode = '22023'; end if;
  -- 0173: goalkeeper numbers are for goalkeepers
  if p_number = any (app.keeper_numbers()) and not exists (select 1 from players where id = v_player and 'goalkeeper' in (position, secondary_position)) then
    raise exception 'goalkeeper number' using errcode = '22023';
  end if;
  if exists (select 1 from team_players where team_season_id = p_ts and jersey_number = p_number and left_on is null) then raise exception 'number taken' using errcode = '23505'; end if;
  update jersey_requests set status = 'withdrawn', decided_at = now() where team_season_id = p_ts and player_id = v_player and status = 'pending';
  insert into jersey_requests (team_season_id, player_id, number, note) values (p_ts, v_player, p_number, nullif(trim(p_note), '')) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.request_shirt_number(uuid, int, text) from public, anon;
grant execute on function public.request_shirt_number(uuid, int, text) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.184.0','feature','Goalkeeper shirt numbers','Shirt numbers 1 and 16 are for goalkeepers. A player in another position who picks one is told so and cannot send the request; an open request like that is marked for the coach and the club.','2026-12-31')
on conflict (version) do nothing;
