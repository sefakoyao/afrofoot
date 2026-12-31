-- 0175: the New Year article in four languages, and one post per platform at midnight, once
begin;
insert into news_posts (slug, title, status, published_at) values ('f49-news', 'F49', 'published', now()) on conflict do nothing;
\i migrations/20260101000175_new_year_2027.sql
create temp table f49 as select s.* from social_posts s join news_posts n on n.id = s.news_post_id where n.slug = 'happy-new-year-2027';
select case when count(*) = case when now() < timestamptz '2027-01-04 00:00 Europe/Helsinki' then 4 else 0 end then 'PASS' else 'FAIL' end || ' one New Year post per platform, none from 4 January' from f49;
select case when coalesce(bool_and(image_path = 'social/new-year-2027.jpg' and status = 'waiting' and post_at > now() and post_at >= timestamptz '2027-01-01 00:00 Europe/Helsinki' and caption like '%Afro Foot Club, where the world plays as one, and grows as one.%' and (platform <> 'x' or char_length(caption) <= 280)), true) then 'PASS' else 'FAIL' end || ' the posts carry the poster and the slogan, and wait for the new year' from f49;
select case when body_md like '%**Afro Foot Club, where the world plays as one, and grows as one**' and (select count(*) from jsonb_each(translations) t where t.key in ('fi', 'fr', 'ar') and t.value ->> 'title' like '%2027%' and t.value ->> 'body_md' like '%**Afro Foot Club%') = 3 and status = 'published' then 'PASS' else 'FAIL' end || ' the article is there in four languages with the slogan' from news_posts where slug = 'happy-new-year-2027';
update social_posts set status = 'cancelled' where id in (select id from f49);
update news_posts set title = 'Edited' where slug = 'happy-new-year-2027';
\i migrations/20260101000175_new_year_2027.sql
select case when count(*) = (select count(*) from f49) and min(n.title) is not distinct from (select case when count(*) > 0 then 'Edited' end from f49) then 'PASS' else 'FAIL' end || ' a second run queues nothing and keeps an edited article' from social_posts s join news_posts n on n.id = s.news_post_id where n.slug = 'happy-new-year-2027';
rollback;
