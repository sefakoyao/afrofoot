-- 0096 Merging two accounts closes a duplicate contract by itself. Release 0.105.0.
-- A player may have a live contract (sent, signed by the player, or active) on each of their two accounts, for the same
-- dates. A player can only have one live contract for the same dates, so the merge stopped with "Both accounts have a live
-- contract for the same dates. Cancel one of them first". Now the merge settles it: the contract furthest along stays
-- (active, then signed by the player, then sent; on a tie the kept account's), and the other is cancelled (sent or signed by
-- the player) or ended on the merge day (active, with the reason written down). The texts and signatures stay as they were.
-- Safe to run more than once.

create or replace function app.settle_contract_overlaps(p_keep_player uuid, p_remove_player uuid) returns int
language plpgsql security definer set search_path = public as $$
declare pair record; a record; b record; loser record; n int := 0; live text[] := array['sent', 'player_signed', 'active'];
begin
  if to_regclass('public.player_contracts') is null then return 0; end if;
  for pair in
    select ka.id as keep_id, rb.id as remove_id
      from player_contracts ka join player_contracts rb on daterange(ka.starts_on, ka.ends_on, '[]') && daterange(rb.starts_on, rb.ends_on, '[]')
     where ka.player_id = p_keep_player and rb.player_id = p_remove_player and ka.status::text = any(live) and rb.status::text = any(live)
     order by ka.starts_on, rb.starts_on
  loop
    select id, status::text as status, starts_on, ends_on into a from player_contracts where id = pair.keep_id;
    select id, status::text as status, starts_on, ends_on into b from player_contracts where id = pair.remove_id;
    if not (a.status = any(live) and b.status = any(live)) then continue; end if;  -- closed in an earlier round
    loser := case when array_position(live, b.status) > array_position(live, a.status) then a else b end;
    if loser.status = 'active' then
      update player_contracts set status = 'terminated', terminated_on = greatest(loser.starts_on, least((now() at time zone 'Europe/Helsinki')::date, loser.ends_on)),
             termination_reason = 'Ended when two accounts of the same player were merged; the other contract for these dates stays.'
       where id = loser.id;
    else
      update player_contracts set status = 'cancelled' where id = loser.id;
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function app.settle_contract_overlaps(uuid, uuid) from public, anon, authenticated;

-- The same merge as 0095, with the step above (marked 0096).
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
    -- 0096: both have a live contract for the same dates: the one furthest along stays, the other is closed
    moved := moved || jsonb_build_object('contracts_closed', app.settle_contract_overlaps(kp, rp));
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
 ('0.105.0','fix','Merging closes a duplicate contract',
  'When both accounts of one player have a contract for the same dates, merging them keeps the contract furthest along (active, then signed, then sent) and closes the other one, instead of asking you to cancel it first.','2026-12-12')
on conflict (version) do nothing;
