-- 0133 Accounts by invitation only (release 0.151.0). Re-runnable.
--  * signup_invites: a personal sign-up link made by an admin (for a tryout applicant, a player, a coach or a helper). It
--    works once, for 14 days. Cancelling an unused invitation deletes it.
--  * app.handle_new_user() refuses a new account without a valid invitation, whatever way it is made (form, phone, Google,
--    Facebook, or Supabase's own sign-up address). Existing accounts and signing in are not touched.
--  * account_check(): what the club knows about an account, for the admin's check before approving.
--  * decline_account(): removes an account that waits for approval, with an optional email to the person.
-- Emergency switch (SQL editor): update signup_settings set invite_only = false;

create table if not exists signup_settings (
  id boolean primary key default true check (id),
  invite_only boolean not null default true
);
insert into signup_settings (id) values (true) on conflict do nothing;
alter table signup_settings enable row level security;
drop policy if exists admin_read on signup_settings;
create policy admin_read on signup_settings for select to authenticated using (app.is_admin());
revoke all on signup_settings from anon;

create table if not exists signup_invites (
  id uuid primary key default gen_random_uuid(),
  -- two random UUIDs: 244 random bits, cannot be guessed. Only admins can read it (to copy the link again).
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  purpose text not null default 'player' check (purpose in ('player', 'coach', 'helper')),
  first_name text not null default '' check (char_length(first_name) <= 80),
  last_name text not null default '' check (char_length(last_name) <= 80),
  email citext check (email is null or (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200)),
  locale text not null default 'en' check (locale in ('en', 'fi', 'fr', 'ar')),
  request_id uuid references tryout_requests(id) on delete set null,
  created_by uuid default auth.uid() references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  sent_at timestamptz,
  used_at timestamptz,
  used_by uuid references profiles(id) on delete set null
);
create index if not exists signup_invites_request on signup_invites (request_id);
create index if not exists signup_invites_used_by on signup_invites (used_by);
create index if not exists signup_invites_email on signup_invites (email);
alter table signup_invites enable row level security;
drop policy if exists admin_all on signup_invites;
create policy admin_all on signup_invites for all to authenticated using (app.is_admin()) with check (app.is_admin());
revoke all on signup_invites from anon;
drop trigger if exists audit on signup_invites;
create trigger audit after insert or update or delete on signup_invites for each row execute function app.audit('redact');

-- open: not used, or used by an account whose email or phone was never confirmed (a typing mistake must not burn the link)
create or replace function app.invite_state(i signup_invites) returns text language sql stable security definer set search_path = public as $$
  select case
    when i.id is null then 'unknown'
    when i.used_at is not null and (i.used_by is null
      or not exists (select 1 from auth.users u where u.id = i.used_by and u.email_confirmed_at is null and u.phone_confirmed_at is null)) then 'used'
    when i.expires_at <= now() then 'expired'
    else 'open' end;
$$;
revoke all on function app.invite_state(signup_invites) from public;

-- the sign-up page: is this link good, and what to fill in. Nothing about the person unless the link is open.
create or replace function public.signup_invite(p_token text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare i signup_invites; s text;
begin
  if coalesce(p_token, '') ~ '^[0-9a-f]{64}$' then select * into i from signup_invites where token = p_token; end if;
  s := app.invite_state(i);
  if s <> 'open' then return jsonb_build_object('state', s); end if;
  return jsonb_build_object('state', s, 'first_name', i.first_name, 'last_name', i.last_name, 'email', i.email, 'locale', i.locale);
end $$;
revoke all on function public.signup_invite(text) from public;
grant execute on function public.signup_invite(text) to anon, authenticated;

create or replace function app.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  full_name text := btrim(regexp_replace(coalesce(nullif(m->>'full_name', ''), nullif(m->>'name', ''), ''), '\s+', ' ', 'g'));
  first text := coalesce(nullif(btrim(m->>'first_name'), ''), nullif(btrim(m->>'given_name'), ''),
                         nullif(split_part(full_name, ' ', 1), ''), '');
  last text := coalesce(nullif(btrim(m->>'last_name'), ''), nullif(btrim(m->>'family_name'), ''),
                        nullif(btrim(substr(full_name, length(split_part(full_name, ' ', 1)) + 1)), ''), '');
  digits text := nullif(regexp_replace(coalesce(new.phone, ''), '[^0-9]', '', 'g'), '');
  provider text := coalesce(to_jsonb(new) -> 'raw_app_meta_data' ->> 'provider', 'email');
  i signup_invites;
begin
  if coalesce(m->>'invite', '') ~ '^[0-9a-f]{64}$' then
    select * into i from signup_invites where token = m->>'invite' for update;
  elsif provider in ('google', 'facebook') and coalesce(new.email, '') <> '' then
    -- the provider has checked the address: an invitation made for that address counts
    select s.* into i from signup_invites s where s.email = new.email::citext and app.invite_state(s) = 'open' order by s.created_at desc limit 1 for update;
  end if;
  if i.id is not null and app.invite_state(i) <> 'open' then i := null; end if;
  if i.id is null and coalesce((select invite_only from signup_settings), true) then
    raise exception 'invitation_required' using errcode = '42501';
  end if;
  insert into profiles (id, email, phone, first_name, last_name, role, locale)
  values (new.id, nullif(new.email, ''), case when digits ~ '^[1-9][0-9]{6,14}$' then '+' || digits end, left(first, 80), left(last, 80),
          case when i.purpose = 'coach' then 'coach' else 'player' end::user_role, coalesce(i.locale, 'en'));
  if i.id is not null then update signup_invites set used_at = now(), used_by = new.id where id = i.id; end if;
  return new;
end $$;

-- the same person? digits only, the last eight (0401234567, +358 40 123 4567)
create or replace function app.phone_tail(p text) returns text language sql immutable as $$
  select case when char_length(regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g')) >= 8 then right(regexp_replace(p, '[^0-9]', '', 'g'), 8) end;
$$;

create or replace function public.account_check(p_profile uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p profiles; u auth.users; i signup_invites; v_req uuid; v_name text; v jsonb;
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  select * into p from profiles where id = p_profile;
  if p.id is null then return null; end if;
  select * into u from auth.users where id = p_profile;
  select * into i from signup_invites where used_by = p_profile order by used_at desc limit 1;
  v_req := i.request_id;
  v_name := lower(btrim(p.first_name) || ' ' || btrim(p.last_name));
  v := jsonb_build_object(
    'email_confirmed', u.email_confirmed_at is not null, 'phone_confirmed', u.phone_confirmed_at is not null, 'last_sign_in', u.last_sign_in_at,
    'providers', (select coalesce(jsonb_agg(distinct d.provider), '[]'::jsonb) from auth.identities d where d.user_id = p_profile),
    'invite', case when i.id is not null then jsonb_build_object('purpose', i.purpose, 'at', i.created_at, 'email', i.email,
       'name', btrim(i.first_name || ' ' || i.last_name), 'by', (select btrim(b.first_name || ' ' || b.last_name) from profiles b where b.id = i.created_by)) end);
  return v || jsonb_build_object(
    'tryouts', (select coalesce(jsonb_agg(x.j order by x.at desc), '[]'::jsonb) from (
      select r.created_at as at, jsonb_build_object('id', r.id, 'at', r.created_at, 'status', r.status, 'name', r.first_name || ' ' || r.last_name, 'email', r.email, 'phone', r.phone,
        'born', r.date_of_birth, 'position', r.position, 'previous_team', r.previous_team, 'finland', r.lives_in_finland, 'tryout_on', r.tryout_on, 'note', r.internal_note,
        'match', case when r.id = v_req then 'invite' when r.email = p.email then 'email' when app.phone_tail(r.phone) = app.phone_tail(p.phone) then 'phone' else 'name' end) as j
      from tryout_requests r
      where r.id = v_req or r.email = p.email or app.phone_tail(r.phone) = app.phone_tail(p.phone)
         or (char_length(v_name) > 3 and lower(btrim(r.first_name) || ' ' || btrim(r.last_name)) = v_name)
      order by r.created_at desc limit 5) x));
end $$;
revoke all on function public.account_check(uuid) from public, anon;
grant execute on function public.account_check(uuid) to authenticated;

-- an email in the club's layout (as email_applicant, 0082)
create or replace function app.queue_plain_email(p_to text, p_locale text, p_subject text, p_body text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if to_regclass('public.email_outbox') is null or to_regproc('app.html_escape') is null then
    raise exception 'email: the club''s email sending (migration 0048) is not installed' using errcode = '0A000';
  end if;
  if char_length(btrim(coalesce(p_subject, ''))) not between 1 and 200 or char_length(btrim(coalesce(p_body, ''))) not between 1 and 4000 then
    raise exception 'subject 1–200, body 1–4000 characters' using errcode = '22023';
  end if;
  insert into email_outbox (kind, ref_id, profile_id, to_email, locale, subject, body_text, body_html)
  values ('applicant', gen_random_uuid(), null, p_to, p_locale, btrim(p_subject), btrim(p_body) || E'\n\n– Afro Foot Club',
    '<div dir="' || case when p_locale = 'ar' then 'rtl' else 'ltr' end || '" style="font-family:Figtree,Arial,sans-serif;font-size:15px;line-height:1.55;color:#101510;max-width:560px">'
    || '<div style="height:6px;background:linear-gradient(90deg,#3DAF2C,#EDF70F);border-radius:3px;margin-bottom:18px"></div>'
    || replace(app.html_escape(btrim(p_body)), E'\n', '<br>')
    || '<p style="color:#5D675F;font-size:13px">Afro Foot Club ry · www.afrofoot.club</p></div>');
end $$;
revoke all on function app.queue_plain_email(text, text, text, text) from public;

create or replace function public.email_signup_invite(p_invite uuid, p_subject text, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare i signup_invites;
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  select * into i from signup_invites where id = p_invite for update;
  if i.id is null or app.invite_state(i) <> 'open' then raise exception 'invitation not open' using errcode = 'P0002'; end if;
  if i.email is null then raise exception 'no email address' using errcode = '22023'; end if;
  if position(i.token in coalesce(p_body, '')) = 0 then raise exception 'the text has no link' using errcode = '22023'; end if;
  perform app.queue_plain_email(i.email::text, i.locale, p_subject, p_body);
  update signup_invites set sent_at = now() where id = i.id;
end $$;
revoke all on function public.email_signup_invite(uuid, text, text) from public, anon;
grant execute on function public.email_signup_invite(uuid, text, text) to authenticated;

-- only accounts that still wait for approval; delete_account (0067) keeps its own checks and its record of the removal
create or replace function public.decline_account(p_profile uuid, p_subject text default null, p_body text default null, p_locale text default 'en') returns void
language plpgsql security definer set search_path = public as $$
declare p profiles;
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  select * into p from profiles where id = p_profile for update;
  if p.id is null then raise exception 'account not found' using errcode = 'P0002'; end if;
  if p.status <> 'pending' then raise exception 'only an account waiting for approval can be declined' using errcode = '22023'; end if;
  if p_body is not null and p.email is not null then
    perform app.queue_plain_email(p.email::text, case when p_locale in ('en', 'fi', 'fr', 'ar') then p_locale else 'en' end, p_subject, p_body);
  end if;
  perform public.delete_account(p_profile);
end $$;
revoke all on function public.decline_account(uuid, text, text, text) from public, anon;
grant execute on function public.decline_account(uuid, text, text, text) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.151.0','feature','Accounts by invitation only','A new account now needs a personal sign-up link from an admin: Admin → People → Invitations, or the Welcome reply to a tryout applicant. Each waiting account has a details page with the invitation and any tryout request, and can be declined.','2026-12-26')
on conflict (version) do nothing;
