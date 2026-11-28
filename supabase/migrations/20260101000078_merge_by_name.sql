-- 0078 Merge two accounts of one person that share no email or phone (Admin → People → Merge accounts). Release 0.84.0.
-- A player can end up with two accounts that have nothing in common but the name, e.g. one added by hand before the
-- player signed up with another email. 0067's merge only joined accounts sharing an email or phone. Now an administrator
-- can also merge two accounts with the same first and last name (spaces and letter case ignored) after confirming it is
-- the same person: merge_accounts(keep, remove, p_same_name => true). The merge log records "name: …" as what they shared.
-- Also: a sent or signed contract of the removed player now moves to the kept player (it used to stop the merge, since a
-- sent contract cannot be changed); its text, dates and signatures stay as they are. Safe to run more than once.

-- a name in comparable form: trimmed, single spaces, lower case
create or replace function app.person_name(p_first text, p_last text) returns text language sql immutable as $$
  select lower(regexp_replace(btrim(coalesce(p_first, '') || ' ' || coalesce(p_last, '')), '\s+', ' ', 'g'))
$$;

-- the two-argument form is replaced by the one below (the third argument defaults to false: same behaviour)
drop function if exists public.merge_accounts(uuid, uuid);

create or replace function public.merge_accounts(p_keep uuid, p_remove uuid, p_same_name boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  k profiles; r profiles; kp uuid; rp uuid; ks uuid; rs uuid; shared text; moved jsonb := '{}'; c text; fk record;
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
    if app.person_name(k.first_name, k.last_name) = '' or app.person_name(k.first_name, k.last_name) is distinct from app.person_name(r.first_name, r.last_name) then
      raise exception 'the accounts share no email or phone number and their names differ' using errcode = '22023';
    end if;
    shared := 'name: ' || trim(k.first_name || ' ' || k.last_name);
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
  delete from auth.users where id = p_remove;   -- the removed login (its profile goes with it)
  perform set_config('app.merging', 'off', true);
  return moved || jsonb_build_object('shared', shared);
end $$;
revoke all on function public.merge_accounts(uuid, uuid, boolean) from public, anon;
grant execute on function public.merge_accounts(uuid, uuid, boolean) to authenticated;

create or replace function app.guard_contract() returns trigger language plpgsql security definer set search_path = public as $$
declare v_player_profile uuid;
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then raise exception 'Only drafts can be deleted' using errcode = 'check_violation'; end if;
    return old;
  end if;
  if tg_op = 'INSERT' and new.status <> 'draft' then raise exception 'A contract starts as a draft' using errcode = 'check_violation'; end if;
  if tg_op = 'UPDATE' then
    -- 0078: merging two accounts of one person (public.merge_accounts, admins only) moves the contract to the kept player
    if old.status <> 'draft' and (new.body, new.player_id, new.starts_on, new.ends_on, new.years, new.title, new.body_sha256, new.sent_at)
        is distinct from (old.body, case when coalesce(current_setting('app.merging', true), '') = 'on' and app.is_admin() then new.player_id else old.player_id end,
                          old.starts_on, old.ends_on, old.years, old.title, old.body_sha256, old.sent_at) then
      raise exception 'A sent contract cannot be changed' using errcode = 'check_violation';
    end if;
    if new.status is distinct from old.status then
      if not ((old.status = 'draft' and new.status in ('sent', 'cancelled'))
           or (old.status = 'sent' and new.status in ('player_signed', 'declined', 'cancelled'))
           or (old.status = 'player_signed' and new.status in ('active', 'cancelled'))
           or (old.status = 'active' and new.status = 'terminated')) then
        raise exception 'Contract cannot go from % to %', old.status, new.status using errcode = 'check_violation';
      end if;
      select profile_id into v_player_profile from players where id = new.player_id;
      if new.status = 'sent' then
        if position('[[' in new.body) > 0 then raise exception 'Fill in every [[…]] blank before sending' using errcode = 'check_violation'; end if;
        new.sent_at := now();
        new.body_sha256 := encode(sha256(convert_to(new.body, 'UTF8')), 'hex');
      elsif new.status in ('player_signed', 'declined') then
        if auth.uid() is distinct from v_player_profile then raise exception 'Only the player can sign or decline' using errcode = '42501'; end if;
        if new.status = 'player_signed' then new.player_signed_at := now(); else new.declined_at := now(); end if;
      elsif new.status = 'active' then
        if not app.is_admin() or auth.uid() is not distinct from v_player_profile then
          raise exception 'A club admin countersigns' using errcode = '42501';
        end if;
        new.club_signed_at := now();
        new.club_signed_by := auth.uid();
        new.club_signed_name := coalesce(nullif(trim((select first_name || ' ' || last_name from profiles where id = auth.uid())), ''), 'Club representative');
      elsif new.status = 'cancelled' then
        new.cancelled_at := now();
      end if;
    end if;
    -- signature fields only change together with the matching status change above
    if new.status = old.status and (new.player_signed_at, new.player_signed_name, new.club_signed_at, new.club_signed_by, new.club_signed_name)
        is distinct from (old.player_signed_at, old.player_signed_name, old.club_signed_at, old.club_signed_by, old.club_signed_name) then
      raise exception 'Signatures cannot be edited' using errcode = 'check_violation';
    end if;
  end if;
  -- one live contract at a time for the same dates
  if new.status in ('sent', 'player_signed', 'active') and exists (
      select 1 from player_contracts c where c.player_id = new.player_id and c.id <> new.id
        and c.status in ('sent', 'player_signed', 'active') and daterange(c.starts_on, c.ends_on, '[]') && daterange(new.starts_on, new.ends_on, '[]')) then
    raise exception 'This player already has a contract for these dates' using errcode = 'unique_violation';
  end if;
  return new;
end $$;


insert into app_releases (version, kind, title, notes, released_at) values
 ('0.84.0','feature','Merge accounts with the same name; contract warnings',
  'Admin → People → Merge accounts also merges two accounts of one person that share no email or phone but have the same name, after you confirm it is the same person. Contracts move with the merge, also sent and signed ones. Admin → Contracts warns when a sent contract''s player has never signed in with that account, and points to another account with the same name.','2026-11-28')
on conflict (version) do nothing;
