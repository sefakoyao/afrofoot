-- 0151 Captions of the "We're LIVE" posts. Uses the t.* helpers of 10_rls.sql.
begin;
delete from social_posts where match_external_id is not null;
insert into federation_competitions (external_id, name, show_publicly) values ('lc-c1', 'LC League', true);
insert into federation_teams (external_id, name, is_club) values ('lc-club', 'Afro Foot Club', true), ('lc-other', 'Other FC', false);
insert into federation_matches (external_id, competition_external_id, home_external_id, away_external_id, home_name, away_name, kickoff_at, status) values
 ('9160001', 'lc-c1', 'lc-club', 'lc-other', 'Afro Foot Club', 'Other FC', now() + interval '2 hours', 'fixture');
insert into match_streams (match_external_id, url) values ('9160001', 'https://app.veo.co/matches/lc1/');
insert into site_settings (key, value, is_public) values ('live_posts', '{"on": true}', false) on conflict (key) do update set value = excluded.value;
insert into site_settings (key, value, is_public) values ('social_posting', '{"facebook": true, "instagram": true, "linkedin": true, "x": true}', false) on conflict (key) do update set value = excluded.value;
select public.queue_live_posts();
select t.check('0151: four captions, starting with LIVE NOW and no emoji', (select count(*) = 4 and bool_and(caption like 'LIVE NOW: Afro Foot Club – Other FC%' and caption !~ '[\U0001F300-\U0001FAFF]') from social_posts where match_external_id = '9160001'));
select t.check('0151: Instagram names the short address', (select caption like '%afrofoot.club/live (link in bio)%afrofoot.club/live (linkki biossa)%' from social_posts where match_external_id = '9160001' and platform = 'instagram'));
select t.check('0151: the others link to the game', (select bool_and(caption like '%https://www.afrofoot.club/results/9160001%') from social_posts where match_external_id = '9160001' and platform <> 'instagram'));
select t.check('0151: the X caption fits 280 characters', (select char_length(caption) <= 280 from social_posts where match_external_id = '9160001' and platform = 'x'));
rollback;
