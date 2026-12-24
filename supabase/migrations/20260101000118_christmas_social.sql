-- 0118 The Christmas greeting on social media, and the club's slogan in full (release 0.143.2).
--  * social_posts.image_path may also name a ready-made picture that is part of the app: social/<name>.jpg is
--    apps/app/public/posters/social/<name>.jpg.
--  * The Christmas article (0117) ends with "Afro Foot Club, where the world plays as one, and grows as one", in the four
--    languages, and gets the picture with the same words. Text edited in the app is left as it is.
--  * One post each for Facebook, Instagram, LinkedIn and X waits with the Christmas poster, due 20 minutes after this runs
--    (the new version of the app must be live first). The publisher sends them on the platforms that are switched on.
--    Not after Christmas, not for a platform where the article already has or had a post. Safe to run more than once.
alter table social_posts drop constraint if exists social_posts_image_path;
alter table social_posts add constraint social_posts_image_path check (image_path is null or image_path ~ '^(posters/published/[0-9a-f-]{36}|social/[a-z0-9-]{3,80})\.jpg$');

update news_posts set
  body_md = replace(body_md, '**Where the world plays as one, and grows as one**', '**Afro Foot Club, where the world plays as one, and grows as one**'),
  translations = replace(replace(replace(translations::text,
    '**Where the world plays as one, and grows as one**', '**Afro Foot Club, where the world plays as one, and grows as one**'),
    '**Missä maailma pelaa yhtenä ja kasvaa yhtenä**', '**Afro Foot Club, missä maailma pelaa yhtenä ja kasvaa yhtenä**'),
    '**حيث يلعب العالم كفريق واحد، وينمو كفريق واحد**', '**Afro Foot Club، حيث يلعب العالم كفريق واحد، وينمو كفريق واحد**')::jsonb,
  cover_path = case when cover_path = '/news/merry-christmas-2026/cover.jpg' then '/news/merry-christmas-2026/poster.jpg' else cover_path end
where slug = 'merry-christmas-2026';

insert into social_posts (news_post_id, platform, caption, status, post_at, image_path)
select n.id, c.platform, c.caption, 'waiting', now() + interval '20 minutes', 'social/christmas-2026.jpg'
from news_posts n
cross join lateral (
  select 'Hyvää joulua Afro Foot Clubilta! Kuusessa on yksitoista, ja niiden takana yksi seura. Pelaajille, toimihenkilöille ja kannattajille: kiitos vuodesta 2026. Levätkää, syökää hyvin ja nauttikaa läheisistänne. Nähdään vuonna 2027.' as fi,
         'Merry Christmas from Afro Foot Club! Eleven on the tree, one club behind it. To our players, staff and supporters: thank you for 2026. Rest well, eat well and enjoy the people around you. See you in 2027.' as en,
         'Afro Foot Club, where the world plays as one, and grows as one.' as slogan,
         'https://www.afrofoot.club/news/merry-christmas-2026' as link
) t
cross join lateral (values
  ('facebook', concat_ws(E'\n\n', t.fi, t.en, t.slogan, t.link)),
  ('linkedin', concat_ws(E'\n\n', t.fi, t.en, t.slogan, t.link)),
  ('instagram', concat_ws(E'\n\n', t.fi, t.en, t.slogan, 'Linkki biossa / Link in bio', '#AfroFootClub #WhereTheWorldPlaysAsOne #HyvääJoulua #MerryChristmas #Helsinki')),
  ('x', concat_ws(E'\n\n', 'Hyvää joulua! Merry Christmas!', t.slogan, t.link, '#AfroFootClub'))
) c(platform, caption)
where n.slug = 'merry-christmas-2026' and n.status = 'published'
  and now() < timestamptz '2026-12-27 00:00 Europe/Helsinki'
  and not exists (select 1 from social_posts s where s.news_post_id = n.id and s.platform = c.platform);

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.143.2','feature','Christmas greeting on social media','The Christmas poster goes out on the connected platforms, and the greeting carries the club''s slogan in full.','2026-12-24')
on conflict (version) do nothing;
