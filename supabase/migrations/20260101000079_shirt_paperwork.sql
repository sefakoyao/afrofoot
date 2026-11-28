-- 0079 Shirt numbers need the paperwork first (My profile → Shirt number). Release 0.85.0.
-- A player asks for a shirt number only once they have signed their contract (signed by them: waiting for the club's
-- countersignature or active, and not ended) and agreed to the current code of conduct. Coaches and admins can still
-- give a number directly. Where contracts (0030) or the code of conduct (0028) are not installed, that check is skipped.
-- Safe to run more than once.

-- what the player still has to do before asking for a number: 'contract', 'conduct' (empty when nothing)
create or replace function app.shirt_paperwork_missing(p_player uuid) returns text[] language plpgsql stable security definer set search_path = public as $$
declare v_profile uuid; out text[] := '{}'; v boolean;
begin
  select profile_id into v_profile from players where id = p_player;
  if to_regclass('public.player_contracts') is not null then
    execute $q$select exists (select 1 from player_contracts where player_id = $1 and status in ('player_signed', 'active') and ends_on >= current_date)$q$ into v using p_player;
    if not v then out := array_append(out, 'contract'); end if;
  end if;
  if to_regclass('public.conduct_versions') is not null and to_regclass('public.conduct_consents') is not null then
    execute $q$select not exists (select 1 from conduct_versions where is_current)
                   or exists (select 1 from conduct_consents c join conduct_versions v on v.id = c.version_id where v.is_current and c.profile_id = $1)$q$ into v using v_profile;
    if not v then out := array_append(out, 'conduct'); end if;
  end if;
  return out;
end $$;
revoke all on function app.shirt_paperwork_missing(uuid) from public, anon;

-- for the player's own page: what is missing for me
create or replace function public.my_shirt_paperwork() returns text[] language sql stable security definer set search_path = public as $$
  select case when app.my_player_id() is null then '{}'::text[] else app.shirt_paperwork_missing(app.my_player_id()) end
$$;
revoke all on function public.my_shirt_paperwork() from public, anon;
grant execute on function public.my_shirt_paperwork() to authenticated;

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
  if exists (select 1 from team_players where team_season_id = p_ts and jersey_number = p_number and left_on is null) then raise exception 'number taken' using errcode = '23505'; end if;
  update jersey_requests set status = 'withdrawn', decided_at = now() where team_season_id = p_ts and player_id = v_player and status = 'pending';
  insert into jersey_requests (team_season_id, player_id, number, note) values (p_ts, v_player, p_number, nullif(trim(p_note), '')) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.request_shirt_number(uuid, int, text) from public, anon;
grant execute on function public.request_shirt_number(uuid, int, text) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.85.0','feature','Shirt numbers after the paperwork',
  'Players ask for a shirt number only after signing their contract and agreeing to the code of conduct. The Shirt number card says what is missing, with links; coaches and admins can still give a number directly.','2026-11-29')
on conflict (version) do nothing;
