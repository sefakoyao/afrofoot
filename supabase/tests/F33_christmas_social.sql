-- 0118: the Christmas posts are queued once, with the poster; the slogan is corrected; other picture paths stay refused
begin;
insert into news_posts (slug, title, status, published_at) values ('f33-news', 'F33', 'published', now()) on conflict do nothing;
\i migrations/20260101000117_christmas_2026.sql
\i migrations/20260101000118_christmas_social.sql
create temp table f33 as select s.* from social_posts s join news_posts n on n.id = s.news_post_id where n.slug = 'merry-christmas-2026';
select case when count(*) = case when now() < timestamptz '2026-12-27 00:00 Europe/Helsinki' then 4 else 0 end then 'PASS' else 'FAIL' end || ' one Christmas post per connected platform, none after Christmas' from f33;
select case when coalesce(bool_and(image_path = 'social/christmas-2026.jpg' and status = 'waiting' and post_at > now() and caption like '%Afro Foot Club, where the world plays as one, and grows as one.%' and (platform <> 'x' or char_length(caption) <= 280)), true) then 'PASS' else 'FAIL' end || ' the posts carry the poster and the slogan, and wait for the new version' from f33;
select case when body_md like '%**Afro Foot Club, where the world plays as one, and grows as one**' and translations -> 'fr' ->> 'body_md' like '%**Afro Foot Club, where%' and translations -> 'fi' ->> 'body_md' like '%**Afro Foot Club, missä%' and translations -> 'ar' ->> 'body_md' like '%**Afro Foot Club، حيث%' and cover_path like '%/poster.jpg' then 'PASS' else 'FAIL' end || ' the article has the slogan in full in four languages' from news_posts where slug = 'merry-christmas-2026';
update social_posts set status = 'cancelled' where id in (select id from f33);
\i migrations/20260101000118_christmas_social.sql
select case when count(*) = (select count(*) from f33) then 'PASS' else 'FAIL' end || ' a cancelled Christmas post is not queued again' from social_posts s join news_posts n on n.id = s.news_post_id where n.slug = 'merry-christmas-2026';
do $$ begin
  insert into social_posts (news_post_id, platform, caption, image_path) select id, 'tiktok', 'x', 'social/../secret.jpg' from news_posts where slug = 'f33-news';
  raise notice 'FAIL a path outside the picture folder is refused';
exception when check_violation then raise notice 'PASS a path outside the picture folder is refused';
end $$;
rollback;
