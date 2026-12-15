-- 0100 Player pass (release 0.113.0): a digital club pass for each player, with the club crest, the player's photo,
-- name, shirt number, team, season and the player's ID in the Palloliitto results service (TASO), which links a
-- player record to federation_players (set by an administrator, migration 0011).
--  * Players read their own pass. They cannot read federation_players itself (admins and coaches only), so the pass
--    comes from public.player_pass, which returns only the caller's own row.
--  * Admins read any player's pass (with the authenticator code, app.is_admin()).
-- No birth date, contact details or fees: the pass is meant to be shown and shared.
-- Safe to run more than once.

create or replace function public.player_pass(p_player uuid default null)
returns table (
  player_id uuid, first_name text, last_name text, "position" text, photo_path text, joined_on date, nationality text[],
  taso_id text, team_name text, jersey_number int, season_name text, has_account boolean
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
    -- a player asking for their own record by id is fine; anyone else's is not
    select p.id into v_player from players p where p.id = p_player and p.profile_id = auth.uid();
    if v_player is null then raise exception 'Only admins see other players'' passes' using errcode = '42501'; end if;
  end if;
  if v_player is null then return; end if;
  return query
    select p.id, p.first_name, p.last_name, p.position::text, p.photo_path, p.joined_on, p.nationality,
      (select f.external_id from federation_players f where f.player_id = p.id limit 1),
      cur.team_name, cur.jersey_number, cur.season_name, p.profile_id is not null
    from players p
    left join lateral (
      -- this season's team: the one with a shirt number first, then by name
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
 ('0.113.0','feature','Player pass',
  'Every player has a digital club pass on their profile: the club crest, their photo, name, shirt number, team, season and their Palloliitto (TASO) player ID, with a QR code. Players can save it to their phone; admins see each player''s TASO ID and pass.','2026-12-15')
on conflict (version) do nothing;
