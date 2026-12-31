-- 0175 New Year greeting 2027 (release 0.185.1).
--  * A published news article in the four languages with the New Year picture (apps/web/public/news/happy-new-year-2027/poster.jpg).
--  * One post each for Facebook, Instagram, LinkedIn and X with the poster (apps/app/public/posters/social/new-year-2027.jpg), due at
--    midnight in Helsinki when the year changes, or 20 minutes after this runs if that is later (the new app must be live first).
--    The publisher sends them on the platforms that are switched on. None from 4 January, none where the article already has a post.
-- Safe to run more than once; an article already there, also one edited in the app, is left as it is. An empty database gets none.
insert into news_posts (slug, title, excerpt, body_md, cover_path, status, published_at, translations)
select 'happy-new-year-2027', 'Happy New Year 2027 from Afro Foot Club', 'To our players, families, staff and supporters: thank you for 2026. Let’s play 2027 together.',
  'Happy New Year from Afro Foot Club! Two shirts, one year: 20 and 27. To our players, families, staff and supporters: thank you for 2026. Let’s play 2027 together.

## Players

Thank you for every training and every match. A new season is a new start: come fit, come on time and bring the best out of the teammate next to you.

## Juniors and families

In spring 2027 our junior groups start for children aged 6 to 9. We look forward to meeting you by the pitch.

## Coaches and staff

Thank you for the evenings, the planning and the patience. The club grows because of you.

## Supporters

Thank you for every cheer. In 2027 we play the league and the Suomen Cup, and we want you with us.

**Afro Foot Club, where the world plays as one, and grows as one**',
  '/news/happy-new-year-2027/poster.jpg', 'published', now(),
  '{"fi": {"title": "Hyvää uutta vuotta 2027 Afro Foot Clubilta", "excerpt": "Pelaajille, perheille, toimihenkilöille ja kannattajille: kiitos vuodesta 2026. Pelataan vuosi 2027 yhdessä.", "body_md": "Hyvää uutta vuotta Afro Foot Clubilta! Kaksi paitaa, yksi vuosi: 20 ja 27. Pelaajille, perheille, toimihenkilöille ja kannattajille: kiitos vuodesta 2026. Pelataan vuosi 2027 yhdessä.\n\n## Pelaajat\n\nKiitos jokaisesta harjoituksesta ja jokaisesta ottelusta. Uusi kausi on uusi alku: tule kunnossa, tule ajoissa ja auta vieressäsi pelaavaa joukkuekaveria onnistumaan.\n\n## Juniorit ja perheet\n\nKeväällä 2027 alkavat junioriryhmämme 6–9-vuotiaille lapsille. Odotamme innolla, että tapaamme teidät kentän laidalla.\n\n## Valmentajat ja toimihenkilöt\n\nKiitos illoista, suunnittelusta ja kärsivällisyydestä. Seura kasvaa teidän ansiostanne.\n\n## Kannattajat\n\nKiitos jokaisesta kannustuksesta. Vuonna 2027 pelaamme sarjaa ja Suomen Cupia, ja haluamme teidät mukaan.\n\n**Afro Foot Club, missä maailma pelaa yhtenä ja kasvaa yhtenä**"}, "fr": {"title": "Bonne année 2027 de la part d’Afro Foot Club", "excerpt": "À nos joueurs, familles, staff et supporters : merci pour 2026. Jouons 2027 ensemble.", "body_md": "Bonne année de la part d’Afro Foot Club ! Deux maillots, une année : 20 et 27. À nos joueurs, familles, staff et supporters : merci pour 2026. Jouons 2027 ensemble.\n\n## Joueurs\n\nMerci pour chaque entraînement et chaque match. Une nouvelle saison est un nouveau départ : venez en forme, venez à l’heure et aidez le coéquipier à côté de vous à donner le meilleur.\n\n## Juniors et familles\n\nAu printemps 2027, nos groupes juniors commencent pour les enfants de 6 à 9 ans. Nous avons hâte de vous rencontrer au bord du terrain.\n\n## Entraîneurs et staff\n\nMerci pour les soirées, la préparation et la patience. Le club grandit grâce à vous.\n\n## Supporters\n\nMerci pour chaque encouragement. En 2027, nous jouons le championnat et la Suomen Cup, et nous voulons vous avoir avec nous.\n\n**Afro Foot Club, where the world plays as one, and grows as one**"}, "ar": {"title": "سنة جديدة سعيدة 2027 من Afro Foot Club", "excerpt": "إلى لاعبينا وعائلاتهم وجهازنا ومشجعينا: شكرًا لكم على عام 2026. لنلعب 2027 معًا.", "body_md": "سنة جديدة سعيدة من Afro Foot Club! قميصان وعام واحد: 20 و27. إلى لاعبينا وعائلاتهم وجهازنا ومشجعينا: شكرًا لكم على عام 2026. لنلعب 2027 معًا.\n\n## اللاعبون\n\nشكرًا لكم على كل تدريب وكل مباراة. الموسم الجديد بداية جديدة: احضروا بلياقة جيدة وفي الموعد، وساعدوا زميلكم على تقديم أفضل ما لديه.\n\n## الناشئون والعائلات\n\nفي ربيع 2027 تبدأ مجموعات الناشئين للأطفال من 6 إلى 9 سنوات. نتطلع إلى لقائكم بجانب الملعب.\n\n## المدربون وأعضاء الجهاز\n\nشكرًا لكم على الأمسيات والتحضير والصبر. النادي ينمو بفضلكم.\n\n## المشجعون\n\nشكرًا لكم على كل هتاف. في 2027 نلعب في الدوري وفي كأس فنلندا (Suomen Cup)، ونريدكم معنا.\n\n**Afro Foot Club، حيث يلعب العالم كفريق واحد، وينمو كفريق واحد**"}}'::jsonb
where exists (select 1 from news_posts)
on conflict (slug) do nothing;

insert into social_posts (news_post_id, platform, caption, status, post_at, image_path)
select n.id, c.platform, c.caption, 'waiting', greatest(timestamptz '2027-01-01 00:00 Europe/Helsinki', now() + interval '20 minutes'), 'social/new-year-2027.jpg'
from news_posts n
cross join lateral (
  select 'Hyvää uutta vuotta Afro Foot Clubilta! Kaksi paitaa, yksi vuosi: 20 ja 27. Pelaajille, perheille, toimihenkilöille ja kannattajille: kiitos vuodesta 2026. Pelataan vuosi 2027 yhdessä.' as fi,
         'Happy New Year from Afro Foot Club! Two shirts, one year: 20 and 27. To our players, families, staff and supporters: thank you for 2026. Let’s play 2027 together.' as en,
         'Afro Foot Club, where the world plays as one, and grows as one.' as slogan,
         'https://www.afrofoot.club/news/happy-new-year-2027' as link
) t
cross join lateral (values
  ('facebook', concat_ws(E'\n\n', t.fi, t.en, t.slogan, t.link)),
  ('linkedin', concat_ws(E'\n\n', t.fi, t.en, t.slogan, t.link)),
  ('instagram', concat_ws(E'\n\n', t.fi, t.en, t.slogan, 'Linkki biossa / Link in bio', '#AfroFootClub #WhereTheWorldPlaysAsOne #HyvääUuttaVuotta #HappyNewYear #Helsinki')),
  ('x', concat_ws(E'\n\n', 'Hyvää uutta vuotta 2027! Happy New Year!', t.slogan, t.link, '#AfroFootClub'))
) c(platform, caption)
where n.slug = 'happy-new-year-2027' and n.status = 'published'
  and now() < timestamptz '2027-01-04 00:00 Europe/Helsinki'
  and not exists (select 1 from social_posts s where s.news_post_id = n.id and s.platform = c.platform);

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.185.1','content','New Year greeting 2027','A New Year article in four languages, and the New Year poster on the connected social media platforms at midnight.','2026-12-31')
on conflict (version) do nothing;
