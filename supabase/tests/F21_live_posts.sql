-- 0105 "We're LIVE" posts: queued at kick-off for streamed club games, once per game and platform, cancelled when the
-- game is no longer streamed or the switch is off; only the app (service role) queues them.
begin;
create or replace function t.service() returns void language plpgsql as $$ begin execute 'reset role'; perform set_config('request.jwt.claim.sub', '', true); end $$;
insert into auth.users (id, email, raw_user_meta_data) values
 ('f2110000-0000-0000-0000-000000000001', 'lp-admin@example.test', '{"first_name":"Lp","last_name":"Admin"}'),
 ('f2110000-0000-0000-0000-000000000002', 'lp-player@example.test', '{"first_name":"Lp","last_name":"Player"}');
update profiles set role = 'club_admin', status = 'active' where id = 'f2110000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id = 'f2110000-0000-0000-0000-000000000002';
insert into federation_competitions (external_id, name, show_publicly) values ('lp-c1', 'LP League', true), ('lp-c2', 'LP Hidden', false);
insert into federation_teams (external_id, name, is_club) values ('lp-club', 'Afro Foot Club', true), ('lp-other', 'Other FC', false), ('lp-third', 'Third FC', false)
  on conflict (external_id) do nothing;
insert into federation_matches (external_id, competition_external_id, home_external_id, away_external_id, home_name, away_name, kickoff_at, status) values
 ('lp-m1', 'lp-c1', 'lp-club', 'lp-other', 'Afro Foot Club', 'Other FC', now() + interval '1 hour', 'fixture'),
 ('lp-m2', 'lp-c1', 'lp-other', 'lp-club', 'Other FC', 'Afro Foot Club', now() + interval '3 hours', 'fixture'),
 ('lp-m3', 'lp-c1', 'lp-other', 'lp-third', 'Other FC', 'Third FC', now() + interval '2 hours', 'fixture'),
 ('lp-m4', 'lp-c2', 'lp-club', 'lp-other', 'Afro Foot Club', 'Other FC', now() + interval '2 hours', 'fixture'),
 ('lp-m5', 'lp-c1', 'lp-club', 'lp-third', 'Afro Foot Club', 'Third FC', now() + interval '5 days', 'fixture'),
 ('lp-m6', 'lp-c1', 'lp-club', 'lp-third', 'Afro Foot Club', 'Third FC', now() - interval '3 hours', 'played');
insert into match_streams (match_external_id, url) values
 ('lp-m1', 'https://app.veo.co/matches/lp1/'), ('lp-m3', 'https://app.veo.co/matches/lp3/'), ('lp-m4', 'https://app.veo.co/matches/lp4/'),
 ('lp-m5', 'https://app.veo.co/matches/lp5/'), ('lp-m6', 'https://app.veo.co/matches/lp6/');
insert into news_posts (id, slug, title, body_md, status, published_at) values ('f2120000-0000-0000-0000-000000000001', 'lp-news', 'Lp news', 'Body text', 'published', now());
delete from site_settings where key = 'live';
update site_settings set value = '{"facebook": true, "instagram": false, "linkedin": false, "x": true}' where key = 'social_posting';

select t.check('LIVE posts start switched on', (select value ->> 'on' from site_settings where key = 'live_posts') = 'true');
select t.check('the switch is not public', (select not is_public from site_settings where key = 'live_posts'));
select t.check('the publisher queues the streamed club game, for the switched-on platforms', public.queue_live_posts() = 2);
select t.check('…for that game only (no other clubs'' game, no hidden league, not 5 days ahead, not a played game)',
  (select array_agg(distinct match_external_id) from social_posts where match_external_id like 'lp-%') = array['lp-m1']);
select t.check('…at kick-off', (select bool_and(post_at = (select kickoff_at from federation_matches where external_id = 'lp-m1')) from social_posts where match_external_id = 'lp-m1'));
select t.check('…waiting, with no article', (select bool_and(status = 'waiting' and news_post_id is null) from social_posts where match_external_id = 'lp-m1'));
select t.check('the caption links to the game''s page', (select caption like '%LIVE NOW: Afro Foot Club – Other FC%https://www.afrofoot.club/results/lp-m1%' from social_posts where match_external_id = 'lp-m1' and platform = 'facebook'));
select t.check('the X caption fits 280 characters', (select char_length(caption) <= 280 from social_posts where match_external_id = 'lp-m1' and platform = 'x'));
select t.check('a second run queues nothing new', public.queue_live_posts() = 0);
select t.check('another site address can be given', (select position('https://www.afrofoot.club' in caption) > 0 from social_posts where match_external_id = 'lp-m1' and platform = 'x'));

insert into site_settings (key, value, is_public) values ('live', '{"youtube_channel": "UCBR8-60-B28hp2BmDPdntcQ"}', true);
select public.queue_live_posts();
select t.check('with the club''s YouTube channel every public club game is queued', (select count(*) from social_posts where match_external_id = 'lp-m2') = 2
  and (select count(*) from social_posts where match_external_id like 'lp-%') = 4);

select t.login('f2110000-0000-0000-0000-000000000001');
select t.check('an admin sees the LIVE posts', (select count(*) from social_posts where match_external_id like 'lp-%') = 4);
select t.check('…edits the caption before it goes out', t.rows($$update social_posts set caption = caption || ' Come on!' where match_external_id = 'lp-m1' and platform = 'facebook'$$) = 1);
select t.check('…cancels one', t.rows($$update social_posts set status = 'cancelled' where match_external_id = 'lp-m2' and platform = 'x'$$) = 1);
select t.check('people cannot queue LIVE posts themselves', t.raises($$select public.queue_live_posts()$$));
select t.check('…nor run the queue', t.raises($$select app.queue_live_posts()$$));
select t.check('a post is about an article or a game, not both', t.raises($$insert into social_posts (news_post_id, match_external_id, platform, caption) values ('f2120000-0000-0000-0000-000000000001', 'lp-m1', 'linkedin', 'Both')$$));
select t.check('…and about something', t.raises($$insert into social_posts (platform, caption) values ('linkedin', 'Nothing')$$));
select t.check('one LIVE post per game and platform', t.raises($$insert into social_posts (match_external_id, platform, caption) values ('lp-m1', 'facebook', 'Again')$$));
select t.login('f2110000-0000-0000-0000-000000000002');
select t.check('members see no LIVE posts', (select count(*) from social_posts) = 0);
select t.anon();
select t.check('visitors cannot read the LIVE switch', (select count(*) from site_settings where key = 'live_posts') = 0);

select t.service();
select public.queue_live_posts();
select t.check('a post an admin cancelled is not queued again', (select status from social_posts where match_external_id = 'lp-m2' and platform = 'x' and status <> 'cancelled') is null);
update federation_matches set kickoff_at = kickoff_at + interval '30 minutes' where external_id = 'lp-m1';
select public.queue_live_posts();
select t.check('a kick-off that moves takes the waiting post with it', (select bool_and(post_at = (select kickoff_at from federation_matches where external_id = 'lp-m1')) from social_posts where match_external_id = 'lp-m1'));
select t.check('…and the edited caption stays', (select caption like '% Come on!' from social_posts where match_external_id = 'lp-m1' and platform = 'facebook'));
delete from site_settings where key = 'live';
select public.queue_live_posts();
select t.check('without the channel, a game without its own Veo link is cancelled', (select bool_and(status = 'cancelled') from social_posts where match_external_id = 'lp-m2'));
select t.check('…the game with its Veo link stays', (select bool_and(status = 'waiting') from social_posts where match_external_id = 'lp-m1'));
update federation_matches set status = 'cancelled' where external_id = 'lp-m1';
select public.queue_live_posts();
select t.check('a cancelled game cancels its LIVE posts', (select bool_and(status = 'cancelled') from social_posts where match_external_id = 'lp-m1'));
update federation_matches set status = 'fixture', kickoff_at = now() + interval '20 minutes' where external_id = 'lp-m4';
update federation_competitions set show_publicly = true where external_id = 'lp-c2';
select app.ping_social_publisher();
select t.check('the 10-minute job queues them too', (select count(*) from social_posts where match_external_id = 'lp-m4') = 2);
update site_settings set value = '{"on": false}' where key = 'live_posts';
select t.check('switched off: nothing is queued', public.queue_live_posts() = 0);
select t.check('…and the waiting LIVE posts are cancelled', (select bool_and(status = 'cancelled') from social_posts where match_external_id = 'lp-m4'));
select t.check('article posts are left alone', not exists (select 1 from social_posts where news_post_id is not null and status = 'cancelled' and error like 'Not posted: the game%'));
delete from federation_matches where external_id = 'lp-m4';
select t.check('a game removed from the results service takes its posts with it', not exists (select 1 from social_posts where match_external_id = 'lp-m4'));
rollback;
