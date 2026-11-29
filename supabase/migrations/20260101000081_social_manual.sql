-- 0081 Post to TikTok by hand (Admin → Website → Social media). Release 0.87.0.
-- TikTok has no automatic connection yet (it needs TikTok's review of the club's developer app). Until then an admin
-- posts by hand with the helper on each TikTok post (the picture to download, the caption to copy) and marks it as posted,
-- optionally with the link to the TikTok post. Only waiting, scheduled or failed posts; admins only (two-step sign-in).
-- Any platform may be marked this way (e.g. a post made by hand on Facebook). Safe to run more than once.

create or replace function app.guard_social_post() returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- 0081: an admin marks a post as posted by hand (public.mark_social_posted, for this transaction only)
  if auth.uid() is null or (coalesce(current_setting('app.social_manual', true), '') = 'on' and app.is_admin()) then
    if tg_op = 'INSERT' or new.updated_at is not distinct from old.updated_at then new.updated_at := now(); end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.status not in ('waiting', 'scheduled') or new.external_url is not null or new.external_id is not null or new.posted_at is not null or new.attempts <> 0 then
      raise exception 'A new social post starts as waiting' using errcode = '42501';
    end if;
    return new;
  end if;
  if old.status in ('posting', 'posted') then
    raise exception 'This post is being sent or has been sent' using errcode = '42501';
  end if;
  if (new.status not in ('waiting', 'scheduled', 'cancelled') and not (new.status = 'failed' and old.status = 'failed')) or (new.external_url, new.external_id, new.posted_at, new.attempts) is distinct from (old.external_url, old.external_id, old.posted_at, old.attempts) then
    raise exception 'Only the app marks a post as sent' using errcode = '42501';
  end if;
  if old.status = 'failed' and new.status in ('waiting', 'scheduled') then new.error := null; end if;   -- Retry
  new.updated_at := now();
  return new;
end $$;

create or replace function public.mark_social_posted(p_id uuid, p_url text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_url text := nullif(btrim(coalesce(p_url, '')), '');
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  if v_url is not null and (v_url !~ '^https://[^\s]+$' or char_length(v_url) > 500) then raise exception 'link: an https address' using errcode = '22023'; end if;
  perform set_config('app.social_manual', 'on', true);
  update social_posts set status = 'posted', posted_at = now(), external_url = v_url, error = null
   where id = p_id and status in ('waiting', 'scheduled', 'failed');
  if not found then perform set_config('app.social_manual', 'off', true); raise exception 'not an open post' using errcode = 'P0002'; end if;
  perform set_config('app.social_manual', 'off', true);
end $$;
revoke all on function public.mark_social_posted(uuid, text) from public, anon;
grant execute on function public.mark_social_posted(uuid, text) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.87.0','feature','Post to TikTok by hand',
  'Admin → Website → Social media: each TikTok post has a helper with the tall picture to download, the caption to copy and a link to TikTok; mark it as posted afterwards, with the link to the post. Automatic TikTok posting follows once TikTok approves the club''s app.','2026-11-29')
on conflict (version) do nothing;
