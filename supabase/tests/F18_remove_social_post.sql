-- 0102 Remove a posted social post: admins only, only a posted one; the article may go back to draft; a corrected post can follow.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('f1900000-0000-0000-0000-000000000001', 'rm-admin@example.test', '{"first_name":"Rm","last_name":"Admin"}'),
 ('f1900000-0000-0000-0000-000000000002', 'rm-player@example.test', '{"first_name":"Rm","last_name":"Player"}');
update profiles set role = 'club_admin', status = 'active' where id = 'f1900000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id = 'f1900000-0000-0000-0000-000000000002';
insert into news_posts (id, slug, title, body_md, status, published_at) values
 ('f1910000-0000-0000-0000-000000000001', 'rm-news', 'Rm news', 'Wrong date', 'published', now()),
 ('f1910000-0000-0000-0000-000000000002', 'rm-news-2', 'Rm news 2', 'Body', 'published', now());
insert into social_posts (id, news_post_id, platform, caption) values
 ('f1920000-0000-0000-0000-000000000001', 'f1910000-0000-0000-0000-000000000001', 'facebook', 'On Facebook'),
 ('f1920000-0000-0000-0000-000000000002', 'f1910000-0000-0000-0000-000000000001', 'instagram', 'On Instagram'),
 ('f1920000-0000-0000-0000-000000000003', 'f1910000-0000-0000-0000-000000000002', 'facebook', 'Still waiting');
-- the app posted the first two (no claims: the service)
update social_posts set status = 'posted', posted_at = now(), external_id = '104_999', external_url = 'https://www.facebook.com/104_999' where id = 'f1920000-0000-0000-0000-000000000001';
update social_posts set status = 'posted', posted_at = now(), external_id = '1789', external_url = 'https://www.instagram.com/p/abc/' where id = 'f1920000-0000-0000-0000-000000000002';

select t.check('a removed status is allowed', exists (select 1 from pg_constraint where conname = 'social_posts_status_check' and pg_get_constraintdef(oid) like '%removed%'));
select t.login('f1900000-0000-0000-0000-000000000002');
select t.check('a player cannot remove a post', t.raises($$select mark_social_removed('f1920000-0000-0000-0000-000000000001', 'platform')$$));
select t.login('f1900000-0000-0000-0000-000000000001');
select t.check('an admin still cannot set "removed" directly', t.raises($$update social_posts set status = 'removed', removed_at = now(), removed_how = 'by_hand' where id = 'f1920000-0000-0000-0000-000000000001'$$));
select t.check('how must be platform or by hand', t.raises($$select mark_social_removed('f1920000-0000-0000-0000-000000000001', 'magic')$$));
select t.check('a post not sent yet cannot be removed (cancel it instead)', t.raises($$select mark_social_removed('f1920000-0000-0000-0000-000000000003', 'platform')$$));
select t.check('an admin removes the Facebook post (deleted by the app)', mark_social_removed('f1920000-0000-0000-0000-000000000001', 'platform') = 'f1910000-0000-0000-0000-000000000001');
select t.check('it shows as removed, with who and how', (select status = 'removed' and removed_how = 'platform' and removed_by = 'f1900000-0000-0000-0000-000000000001' and removed_at is not null from social_posts where id = 'f1920000-0000-0000-0000-000000000001'));
select t.check('the article stays published unless asked', (select status from news_posts where id = 'f1910000-0000-0000-0000-000000000001') = 'published');
select t.check('it cannot be removed twice', t.raises($$select mark_social_removed('f1920000-0000-0000-0000-000000000001', 'platform')$$));
select t.check('a removed post cannot be brought back', t.raises($$update social_posts set status = 'waiting' where id = 'f1920000-0000-0000-0000-000000000001'$$));
select t.check('the Instagram post is marked removed by hand and the article goes back to draft', mark_social_removed('f1920000-0000-0000-0000-000000000002', 'by_hand', true) is not null);
select t.check('the article is now a draft (off the website)', (select status from news_posts where id = 'f1910000-0000-0000-0000-000000000001') = 'draft');
select t.check('the corrected post can go out again on the same platform', t.rows($$insert into social_posts (news_post_id, platform, caption) values ('f1910000-0000-0000-0000-000000000001', 'facebook', 'Corrected')$$) = 1);
select t.anon();
select t.check('visitors cannot call it', t.raises($$select mark_social_removed('f1920000-0000-0000-0000-000000000002', 'by_hand')$$));
select t.admin();
select t.check('the removal is in the audit trail', exists (select 1 from audit_log where table_name = 'social_posts' and record_id = 'f1920000-0000-0000-0000-000000000001' and new_data ->> 'status' = 'removed'));
rollback;
