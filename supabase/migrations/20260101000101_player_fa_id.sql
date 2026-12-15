-- 0101 The player's FA ID (release 0.114.0). The player pass (0100) showed the player's id in the Palloliitto results
-- service (federation_players.external_id), which is not the number the club and the FA use: the player's number in
-- TASO, Palloliitto's registration system (e.g. 35318892), which the results service does not send. It is now kept on
-- the player record, typed in by an admin from TASO (Joukkue → Pelaajat).
--  * players.fa_id: digits only (5–10), one record per number. Admins set it; players cannot (restrict_columns keeps
--    their own updates to the fields they may edit, and fa_id is not one of them).
--  * public.player_pass returns fa_id (in place of the results-service id).
-- Safe to run more than once.

alter table players add column if not exists fa_id text;
alter table players drop constraint if exists players_fa_id_format;
alter table players add constraint players_fa_id_format check (fa_id is null or fa_id ~ '^[0-9]{5,10}$');
create unique index if not exists players_fa_id_key on players (fa_id) where fa_id is not null;

drop function if exists public.player_pass(uuid);
create function public.player_pass(p_player uuid default null)
returns table (
  player_id uuid, first_name text, last_name text, "position" text, photo_path text, joined_on date, nationality text[],
  fa_id text, team_name text, jersey_number int, season_name text, has_account boolean
)
language plpgsql stable security definer set search_path = public as $$
declare v_player uuid;
begin
  if auth.uid() is null then raise exception 'Sign in to see a player pass' using errcode = '42501'; end if;
  if p_player is null then
    select p.id into v_player from players p where p.profile_id = auth.uid();
  elsif app.is_admin() then
    v_player := p_player;
  else
    select p.id into v_player from players p where p.id = p_player and p.profile_id = auth.uid();
    if v_player is null then raise exception 'Only admins see other players'' passes' using errcode = '42501'; end if;
  end if;
  if v_player is null then return; end if;
  return query
    select p.id, p.first_name, p.last_name, p.position::text, p.photo_path, p.joined_on, p.nationality,
      p.fa_id, cur.team_name, cur.jersey_number, cur.season_name, p.profile_id is not null
    from players p
    left join lateral (
      select t.name as team_name, tp.jersey_number, s.name as season_name
      from team_players tp
      join team_seasons ts on ts.id = tp.team_season_id
      join teams t on t.id = ts.team_id
      join seasons s on s.id = ts.season_id
      where tp.player_id = p.id and tp.left_on is null and s.is_current
      order by tp.jersey_number is null, t.name
      limit 1
    ) cur on true
    where p.id = v_player;
end $$;
revoke all on function public.player_pass(uuid) from public, anon;
grant execute on function public.player_pass(uuid) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.114.0','fix','Remember this device; the FA ID on the player pass',
  'Admins can tick "Remember this device for 7 days" on the two-step sign-in. The player pass now shows the player''s FA ID, the number in TASO (Palloliitto''s registration system), instead of the id used by the results service. Admins add it to each player record in Player records.','2026-12-15')
on conflict (version) do nothing;
