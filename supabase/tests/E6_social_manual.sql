-- 0081 An admin marks a social post (e.g. TikTok) as posted by hand; nobody else, and the app's own rules stay.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('fef00000-0000-0000-0000-000000000001', 'sm-admin@example.test', '{"first_name":"Sm","last_name":"Admin"}'),
 ('fef00000-0000-0000-0000-000000000002', 'sm-player@example.test', '{"first_name":"Sm","last_name":"Player"}');
update profiles set role = 'club_admin', status = 'active' where id = 'fef00000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id = 'fef00000-0000-0000-0000-000000000002';
insert into news_posts (id, slug, title, body_md, status, published_at) values ('fef10000-0000-0000-0000-000000000001', 'sm-news', 'Sm news', 'Body text', 'published', now()),
 ('fef10000-0000-0000-0000-000000000002', 'sm-news-2', 'Sm news 2', 'Body text', 'published', now());
insert into social_posts (id, news_post_id, platform, caption) values
 ('fef20000-0000-0000-0000-000000000001', 'fef10000-0000-0000-0000-000000000001', 'tiktok', 'On TikTok'),
 ('fef20000-0000-0000-0000-000000000002', 'fef10000-0000-0000-0000-000000000002', 'tiktok', 'Cancelled one');
update social_posts set status = 'cancelled' where id = 'fef20000-0000-0000-0000-000000000002';

select t.login('fef00000-0000-0000-0000-000000000002');
select t.check('a player cannot mark a post as posted', t.raises($$select mark_social_posted('fef20000-0000-0000-0000-000000000001')$$));
select t.login('fef00000-0000-0000-0000-000000000001');
select t.check('an admin still cannot set "posted" directly', t.raises($$update social_posts set status = 'posted' where id = 'fef20000-0000-0000-0000-000000000001'$$));
select t.check('a link that is not https is refused', t.raises($$select mark_social_posted('fef20000-0000-0000-0000-000000000001', 'javascript:alert(1)')$$));
select t.check('a cancelled post cannot be marked', t.raises($$select mark_social_posted('fef20000-0000-0000-0000-000000000002')$$));
select mark_social_posted('fef20000-0000-0000-0000-000000000001', 'https://www.tiktok.com/@afrofootclub/video/1');
select t.check('marked by hand: posted, with the time and the link', (select status = 'posted' and posted_at is not null and external_url = 'https://www.tiktok.com/@afrofootclub/video/1' from social_posts where id = 'fef20000-0000-0000-0000-000000000001'));
select t.check('…only once', t.raises($$select mark_social_posted('fef20000-0000-0000-0000-000000000001')$$));
select t.check('after it, the lock is back: a posted post cannot be changed', t.raises($$update social_posts set caption = 'x' where id = 'fef20000-0000-0000-0000-000000000001'$$));
rollback;
