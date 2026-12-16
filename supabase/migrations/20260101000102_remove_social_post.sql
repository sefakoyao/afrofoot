-- 0102 Remove a social post that went out with wrong information (release 0.115.0). Admin → Website → Social media →
-- a posted post → Remove. The app deletes it on the platform where the platform allows it (Facebook, X, LinkedIn);
-- Instagram and TikTok posts are deleted by the admin in the app, then marked here. The post stays in the list as
-- "removed", with when, by whom and how; optionally the news article goes back to draft (off the website).
--  * social_posts.status 'removed' (only from 'posted'), removed_at, removed_by, removed_how ('platform' | 'by_hand').
--  * public.mark_social_removed(post, how, unpublish): admins only (two-step sign-in, app.is_admin), through the same
--    one-transaction switch as mark_social_posted (0081), so app.guard_social_post still refuses every other change.
--  * A removed post no longer counts for "one post per article and platform", so the corrected one can be posted.
-- Safe to run more than once.

alter table social_posts drop constraint if exists social_posts_status_check;
alter table social_posts add constraint social_posts_status_check check (status in ('waiting', 'scheduled', 'posting', 'posted', 'failed', 'cancelled', 'removed'));
alter table social_posts add column if not exists removed_at timestamptz;
alter table social_posts add column if not exists removed_by uuid references profiles(id) on delete set null;
alter table social_posts add column if not exists removed_how text;
alter table social_posts drop constraint if exists social_posts_removed_how;
alter table social_posts add constraint social_posts_removed_how check (removed_how is null or removed_how in ('platform', 'by_hand'));
alter table social_posts drop constraint if exists social_posts_removed_state;
alter table social_posts add constraint social_posts_removed_state check ((status = 'removed') = (removed_at is not null and removed_how is not null));

drop index if exists social_posts_one_per_platform;
create unique index social_posts_one_per_platform on social_posts (news_post_id, platform) where status not in ('cancelled', 'removed');

-- p_how: 'platform' (the app deleted it there) or 'by_hand' (the admin deleted it in the app); p_unpublish: the news
-- article goes back to draft as well. Returns the news article's id.
create or replace function public.mark_social_removed(p_id uuid, p_how text, p_unpublish boolean default false) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_news uuid;
begin
  if not app.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  if p_how is null or p_how not in ('platform', 'by_hand') then raise exception 'how: platform or by_hand' using errcode = '22023'; end if;
  perform set_config('app.social_manual', 'on', true);
  update social_posts set status = 'removed', removed_at = now(), removed_by = auth.uid(), removed_how = p_how
   where id = p_id and status = 'posted'
   returning news_post_id into v_news;
  perform set_config('app.social_manual', 'off', true);
  if v_news is null then raise exception 'not a posted post' using errcode = 'P0002'; end if;
  if p_unpublish then update news_posts set status = 'draft' where id = v_news and status = 'published'; end if;
  return v_news;
end $$;
revoke all on function public.mark_social_removed(uuid, text, boolean) from public, anon;
grant execute on function public.mark_social_removed(uuid, text, boolean) to authenticated;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.115.0','feature','Remove a social post',
  'Admin → Website → Social media: a post that went out with wrong information can be removed. Facebook, X and LinkedIn posts are deleted by the app; Instagram and TikTok posts are deleted in the app and then marked as removed. The news article can be taken off the website at the same time, and the corrected post can go out again.','2026-12-16')
on conflict (version) do nothing;
