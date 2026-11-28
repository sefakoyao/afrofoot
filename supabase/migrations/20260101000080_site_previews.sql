-- 0080 Website previews for admins (Admin → Website → Preview pages). Release 0.86.0.
-- Pages that are not public yet (first: the junior section) are shown on the website only in preview mode. An admin
-- asks the app for a preview pass (public.create_site_preview); the website checks it once (public.site_preview_ok)
-- and switches on Next.js draft mode for that browser. A pass is random, stored only as its SHA-256 fingerprint, works
-- for 8 hours and may be checked by anyone holding it (the website has no sign-in). Safe to run more than once.

create table if not exists site_previews (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  created_by uuid references profiles(id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '8 hours'
);
alter table site_previews enable row level security;
revoke all on site_previews from anon, authenticated;
-- no policies: only the two functions below read or write it
drop trigger if exists audit on site_previews;
create trigger audit after insert or update or delete on site_previews for each row execute function app.audit();

-- a new pass for the signed-in admin (two-step sign-in required, as everywhere in admin); old passes are cleared
create or replace function public.create_site_preview() returns text language plpgsql volatile security definer set search_path = public as $$
declare v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  delete from site_previews where expires_at < now();
  insert into site_previews (token_hash) values (encode(sha256(convert_to(v_token, 'UTF8')), 'hex'));
  return v_token;
end $$;
revoke all on function public.create_site_preview() from public, anon;
grant execute on function public.create_site_preview() to authenticated;

-- for the website: is this pass valid now
create or replace function public.site_preview_ok(p_token text) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(p_token ~ '^[0-9a-f]{64}$', false) and exists (
    select 1 from site_previews where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') and expires_at > now())
$$;
revoke all on function public.site_preview_ok(text) from public;
grant execute on function public.site_preview_ok(text) to anon, authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.86.0','feature','Junior pages (preview for admins)',
  'The new junior section of the website (Afro Foot Club Juniors, Myllypuro, girls and boys aged 6–9) is ready to review. It is not public yet: admins open it from Admin → Website → Preview pages.','2026-11-29')
on conflict (version) do nothing;
