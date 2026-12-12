-- 0095 Merging two accounts keeps both ways to sign in. Release 0.104.0.
-- Until now, merging (Admin → People → Merge accounts, 0065/0067/0078) deleted the removed account's login: a player
-- kept with their email account could no longer sign in with the phone number of their other account. Now the kept
-- login takes over what the removed one had and the kept one lacks:
--   * its email address (with its confirmation) together with its password, so "email + password" works;
--   * its phone number (with its confirmation), so "phone + code by text message" works;
--   * its Google / Facebook links.
-- An email or phone the kept login already has differently cannot be added (a login has one of each): the merge result
-- says so ("logins" -> "lost_email" / "lost_phone").
-- Also: two accounts with different names and no shared email or phone (a nickname, a second first name) can be merged
-- once an administrator confirms it is the same person; the merge log records "confirmed: <removed> = <kept>".
-- Safe to run more than once.

-- Moves the removed login's sign-in methods to the kept login and deletes the removed login. Only merge_accounts calls it.
create or replace function app.carry_logins(p_keep uuid, p_remove uuid) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare ra auth.users; ka auth.users; out jsonb := '{}'; n int; has_ident boolean := to_regclass('auth.identities') is not null;
begin
  select * into ra from auth.users where id = p_remove for update;
  select * into ka from auth.users where id = p_keep for update;
  if ra.id is null or ka.id is null then
    delete from auth.users where id = p_remove;
    return out;
  end if;
  -- Google / Facebook (one link per provider)
  if has_ident then
    update auth.identities i set user_id = p_keep, updated_at = now()
     where i.user_id = p_remove and i.provider not in ('email', 'phone')
       and not exists (select 1 from auth.identities y where y.user_id = p_keep and y.provider = i.provider);
    get diagnostics n = row_count;
    if n > 0 then out := out || jsonb_build_object('providers', n); end if;
  end if;
  delete from auth.users where id = p_remove;

  if nullif(ra.email, '') is not null and lower(ra.email) is distinct from lower(nullif(ka.email, '')) then
    if nullif(ka.email, '') is null and not exists (select 1 from auth.users u where lower(u.email) = lower(ra.email) and u.id <> p_keep) then
      update auth.users set email = ra.email, email_confirmed_at = ra.email_confirmed_at, updated_at = now() where id = p_keep;
      if has_ident then
        insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
        select p_keep::text, p_keep, jsonb_build_object('sub', p_keep::text, 'email', ra.email, 'email_verified', ra.email_confirmed_at is not null, 'phone_verified', false), 'email', now(), now()
         where not exists (select 1 from auth.identities y where y.user_id = p_keep and y.provider = 'email');
      end if;
      out := out || jsonb_build_object('email', ra.email);
    else
      out := out || jsonb_build_object('lost_email', ra.email);
    end if;
  end if;
  if nullif(ra.phone, '') is not null and ltrim(ra.phone, '+') is distinct from ltrim(nullif(ka.phone, ''), '+') then
    if nullif(ka.phone, '') is null and not exists (select 1 from auth.users u where ltrim(u.phone, '+') = ltrim(ra.phone, '+') and u.id <> p_keep) then
      update auth.users set phone = ra.phone, phone_confirmed_at = ra.phone_confirmed_at, updated_at = now() where id = p_keep;
      if has_ident then
        insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
        select p_keep::text, p_keep, jsonb_build_object('sub', p_keep::text, 'phone', ra.phone, 'email_verified', false, 'phone_verified', ra.phone_confirmed_at is not null), 'phone', now(), now()
         where not exists (select 1 from auth.identities y where y.user_id = p_keep and y.provider = 'phone');
      end if;
      out := out || jsonb_build_object('phone', '+' || ltrim(ra.phone, '+'));
    else
      out := out || jsonb_build_object('lost_phone', '+' || ltrim(ra.phone, '+'));
    end if;
  end if;
  -- the password goes with the email address it was used with (a login made with a phone number only has a random,
  -- unknown password from the sign-in system)
  if out ? 'email' and coalesce(ra.encrypted_password, '') <> '' then
    update auth.users set encrypted_password = ra.encrypted_password, updated_at = now() where id = p_keep;
    out := out || jsonb_build_object('password', true);
  end if;
  return out;
end $$;
revoke all on function app.carry_logins(uuid, uuid) from public, anon, authenticated;

-- Profiles: the email is still set only by the sign-in system, or by a merge.
create or replace function app.guard_profiles() returns trigger language plpgsql security definer set search_path = public as $$
declare privileged user_role[] := array['super_admin','club_admin']::user_role[];
begin
  if auth.uid() is null then return new; end if;   -- service role / migrations
  -- 0095: a merge (merge_accounts, for this transaction) gives the kept account the other one's email
  if new.id is distinct from old.id or (new.email is distinct from old.email and coalesce(current_setting('app.merging', true), '') <> 'on') then
    raise exception 'id and email are managed by the authentication system' using errcode = '42501'; end if;
  if new.role is distinct from old.role or new.status is distinct from old.status then
    if not app.is_admin() then raise exception 'Only administrators can change role or status' using errcode = '42501'; end if;
    if (new.role = any(privileged) or old.role = any(privileged)) and not app.is_super() then
      raise exception 'Only a super administrator can manage administrator accounts' using errcode = '42501'; end if;
    if old.role = 'super_admin' and old.status = 'active' and (new.role <> 'super_admin' or new.status <> 'active')
       and (select count(*) from profiles where role = 'super_admin' and status = 'active') <= 1 then
      raise exception 'The last active super administrator cannot be removed' using errcode = '23514'; end if;
  end if;
  return new;
end $$;

-- The same merge as 0078, with the two changes above (marked 0095).
create or replace function public.merge_accounts(p_keep uuid, p_remove uuid, p_same_name boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  k profiles; r profiles; kp uuid; rp uuid; ks uuid; rs uuid; shared text; moved jsonb := '{}'; c text; fk record;
  logins jsonb;
begin
  if not app.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_keep is null or p_remove is null or p_keep = p_remove then raise exception 'choose two different accounts' using errcode = '22023'; end if;
  if p_remove = auth.uid() then raise exception 'you cannot merge away your own account' using errcode = '42501'; end if;
  select * into k from profiles where id = p_keep for update;
  select * into r from profiles where id = p_remove for update;
  if k.id is null or r.id is null then raise exception 'account not found' using errcode = 'P0002'; end if;
  if (k.role in ('super_admin', 'club_admin') or r.role in ('super_admin', 'club_admin')) and not app.is_super() then
    raise exception 'only a super administrator merges an administrator''s account' using errcode = '42501';
  end if;
  select min(x) into shared from app.account_contacts(p_keep) x where x in (select app.account_contacts(p_remove));
  -- 0078: no shared email or phone: only when the admin confirms it is the same person and both accounts carry the same name
  if shared is null and not coalesce(p_same_name, false) then raise exception 'the accounts share no email or phone number' using errcode = '22023'; end if;
  if shared is null then
    -- 0095: also two different names (e.g. a nickname), once the admin confirmed it is the same person
    shared := case when app.person_name(k.first_name, k.last_name) <> '' and app.person_name(k.first_name, k.last_name) = app.person_name(r.first_name, r.last_name)
                   then 'name: ' || trim(k.first_name || ' ' || k.last_name)
                   else left('confirmed: ' || trim(r.first_name || ' ' || r.last_name) || ' = ' || trim(k.first_name || ' ' || k.last_name), 200) end;
  end if;
  -- a sent or signed contract keeps its text and dates; only its player moves (app.guard_contract reads this, for this transaction)
  perform set_config('app.merging', 'on', true);

  select id into kp from players where profile_id = p_keep;
  select id into rp from players where profile_id = p_remove;
  select id into ks from staff_members where profile_id = p_keep;
  select id into rs from staff_members where profile_id = p_remove;

  -- ===== the player record =====
  if rp is not null and kp is null then
    update players set profile_id = p_keep, updated_at = now() where id = rp;
    moved := moved || jsonb_build_object('player', 1);
  elsif rp is not null then
    -- one row per team / game / training / season: the kept player's stays
    moved := moved || jsonb_build_object('team_players', app.repoint('team_players', 'player_id', rp, kp, 'team_season_id'));
    moved := moved || jsonb_build_object('match_availability', app.repoint('match_availability', 'player_id', rp, kp, 'match_id'));
    moved := moved || jsonb_build_object('session_attendance', app.repoint('session_attendance', 'player_id', rp, kp, 'session_id'));
    moved := moved || jsonb_build_object('match_squad', app.repoint('match_squad', 'player_id', rp, kp, 'match_id'));
    moved := moved || jsonb_build_object('match_player_stats', app.repoint('match_player_stats', 'player_id', rp, kp, 'match_id'));
    perform app.repoint('mvp_votes', 'voter_player_id', rp, kp, 'match_id');
    perform app.repoint('mvp_votes', 'candidate_player_id', rp, kp);
    moved := moved || jsonb_build_object('jersey_requests', app.repoint('jersey_requests', 'player_id', rp, kp, 'team_season_id', 'x.status = ''pending'' and y.status = ''pending'''));
    -- a season membership both have: the invoices of the other one move to the kept membership
    if app.has_column('payments', 'membership_id') then
      update payments pay set membership_id = y.id from memberships x join memberships y on y.player_id = kp and y.season_id = x.season_id
        where x.player_id = rp and pay.membership_id = x.id;
    end if;
    moved := moved || jsonb_build_object('memberships', app.repoint('memberships', 'player_id', rp, kp, 'season_id'));
    moved := moved || jsonb_build_object('payments', app.repoint('payments', 'player_id', rp, kp));
    moved := moved || jsonb_build_object('player_contracts', app.repoint('player_contracts', 'player_id', rp, kp));
    moved := moved || jsonb_build_object('event_tasks', app.repoint('event_tasks', 'player_id', rp, kp));
    foreach c in array array['player_enrolments.player_id', 'player_ratings.player_id', 'evaluations.player_id', 'development_goals.player_id',
      'match_events.player_id', 'match_events.assist_player_id', 'match_events.player_out_id', 'match_rotation_plan.player_on_id', 'match_rotation_plan.player_off_id'] loop
      perform app.repoint(split_part(c, '.', 1), split_part(c, '.', 2), rp, kp);
    end loop;
    -- the Palloliitto link: at most one per player
    if app.has_column('federation_players', 'player_id') then
      if app.has_rows('federation_players', 'player_id', array[kp]) then execute 'update federation_players set player_id = null where player_id = $1' using rp;
      else perform app.repoint('federation_players', 'player_id', rp, kp); end if;
    end if;
    -- contact details: fill the kept player's empty fields, then drop the other row
    if exists (select 1 from player_private where player_id = kp) then
      update player_private k2 set phone = coalesce(k2.phone, r2.phone), email = coalesce(k2.email, r2.email), address = coalesce(k2.address, r2.address),
        city = coalesce(k2.city, r2.city), emergency_name = coalesce(k2.emergency_name, r2.emergency_name), emergency_phone = coalesce(k2.emergency_phone, r2.emergency_phone),
        emergency_relation = coalesce(k2.emergency_relation, r2.emergency_relation), updated_at = now()
        from player_private r2 where k2.player_id = kp and r2.player_id = rp;
      delete from player_private where player_id = rp;
    else update player_private set player_id = kp where player_id = rp; end if;
    if app.has_column('player_medical', 'player_id') then
      if app.has_rows('player_medical', 'player_id', array[kp]) then execute 'delete from player_medical where player_id = $1' using rp;
      else execute 'update player_medical set player_id = $2 where player_id = $1' using rp, kp; end if;
    end if;
    -- the kept player's empty details, from the other record (only columns this database has)
    foreach c in array array['date_of_birth', 'nationality', 'position', 'secondary_position', 'preferred_foot', 'height_cm', 'weight_kg', 'bio', 'photo_path', 'profile_completed_at', 'joined_on'] loop
      if app.has_column('players', c) then
        execute format('update players k2 set %I = coalesce(k2.%I, r2.%I) from players r2 where k2.id = $1 and r2.id = $2', c, c, c) using kp, rp;
      end if;
    end loop;
    delete from players where id = rp;
    moved := moved || jsonb_build_object('player', 1);
  end if;

  -- ===== the coach record =====
  if rs is not null and ks is null then update staff_members set profile_id = p_keep, updated_at = now() where id = rs;
  elsif rs is not null then
    perform app.repoint('team_staff', 'staff_id', rs, ks, 'team_season_id');
    delete from staff_members where id = rs;
  end if;

  -- ===== the account's own rows =====
  perform app.repoint('conduct_consents', 'profile_id', p_remove, p_keep, 'version_id');
  if app.has_rows('content_editors', 'profile_id', array[p_keep]) then execute 'delete from content_editors where profile_id = $1' using p_remove;
  else perform app.repoint('content_editors', 'profile_id', p_remove, p_keep); end if;
  perform app.repoint('notifications', 'user_id', p_remove, p_keep);
  perform app.repoint('signin_events', 'profile_id', p_remove, p_keep);
  perform app.repoint('email_outbox', 'profile_id', p_remove, p_keep);
  -- every "done by" mark: each column of this database that points to an account and is emptied when the account goes
  for fk in select cl.relname::text as tbl, a.attname::text as col from pg_constraint co join pg_class cl on cl.oid = co.conrelid join pg_namespace ns on ns.oid = cl.relnamespace
      join pg_attribute a on a.attrelid = co.conrelid and a.attnum = any(co.conkey)
      where co.contype = 'f' and co.confrelid = 'public.profiles'::regclass and co.confdeltype = 'n' and ns.nspname = 'public'
        and (cl.relname::text, a.attname::text) not in (('players', 'profile_id'), ('staff_members', 'profile_id')) loop
    perform app.repoint(fk.tbl, fk.col, p_remove, p_keep);
  end loop;

  -- the kept account's empty fields; an active account stays active when the kept one was still waiting
  update profiles set phone = coalesce(phone, r.phone), avatar_path = coalesce(avatar_path, r.avatar_path),
    status = case when status = 'pending' and r.status = 'active' then 'active' else status end, updated_at = now()
    where id = p_keep;

  insert into account_merges (kept_profile_id, removed_profile_id, removed_name, removed_email, removed_phone, shared, moved)
    values (p_keep, p_remove, trim(r.first_name || ' ' || r.last_name), r.email::text, r.phone, shared, moved);
  -- 0095: the kept login takes over the removed one's ways to sign in, then the removed login goes (its profile with it)
  logins := app.carry_logins(p_keep, p_remove);
  update profiles set email = coalesce(email, r.email), updated_at = now() where id = p_keep;
  perform set_config('app.merging', 'off', true);
  return moved || jsonb_build_object('shared', shared, 'logins', logins);
end $$;
revoke all on function public.merge_accounts(uuid, uuid, boolean) from public, anon;
grant execute on function public.merge_accounts(uuid, uuid, boolean) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.104.0','feature','Merged accounts keep both ways to sign in',
  'When an admin merges two accounts of one person (Admin → People → Merge accounts), the account kept takes over the other one''s email address, password, phone number and Google or Facebook link, so the person signs in either way. Accounts with different names can be merged once the admin confirms it is the same person.','2026-12-12')
on conflict (version) do nothing;
