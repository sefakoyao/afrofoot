-- 0117 Christmas greeting 2026: a news article in the four languages, with the poster as its picture (release 0.143.1).
-- The picture is part of the website: apps/web/public/news/merry-christmas-2026/cover.jpg. Safe to run more than once:
-- an article that is already there, also one edited in the app, is left as it is. An empty, newly installed database gets none.
insert into news_posts (slug, title, excerpt, body_md, cover_path, status, published_at, translations)
select
  'merry-christmas-2026', 'Merry Christmas from Afro Foot Club', 'To our players, staff and supporters: thank you for 2026.',
  'Merry Christmas from Afro Foot Club! Eleven on the tree, one club behind it. To our players, staff and supporters: thank you for 2026. Rest well, eat well and enjoy the people around you. See you in 2027.

## Players

To our players: thank you for every training, every sprint and every time you picked a teammate up. You wear the shirt with heart. Enjoy Christmas, let your legs rest, and come back hungry for 2027. Merry Christmas!

## Staff members

To our coaches and staff: you are there before the first whistle and after the last player has gone home. The club runs because of you. Thank you for your time, your patience and your care. Merry Christmas, and a well-earned rest!

## Supporters

To our supporters: every cheer, every message and every cold evening by the pitch counts. You are our twelfth player. Thank you for standing with us in 2026. Merry Christmas to you and your family, and see you at the pitch in 2027!

**Where the world plays as one, and grows as one**',
  '/news/merry-christmas-2026/cover.jpg', 'published', now(),
  '{"fi": {"title": "Hyvää joulua Afro Foot Clubilta", "excerpt": "Pelaajille, toimihenkilöille ja kannattajille: kiitos vuodesta 2026.", "body_md": "Hyvää joulua Afro Foot Clubilta! Kuusessa on yksitoista, ja niiden takana yksi seura. Pelaajille, toimihenkilöille ja kannattajille: kiitos vuodesta 2026. Levätkää, syökää hyvin ja nauttikaa läheisistänne. Nähdään vuonna 2027.\n\n## Pelaajat\n\nPelaajillemme: kiitos jokaisesta harjoituksesta, jokaisesta juoksusta ja jokaisesta kerrasta, kun autoitte joukkuekaverin ylös. Kannatte paitaa sydämellä. Nauttikaa joulusta, antakaa jalkojen levätä ja palatkaa nälkäisinä vuoteen 2027. Hyvää joulua!\n\n## Toimihenkilöt\n\nValmentajillemme ja toimihenkilöillemme: olette paikalla ennen ensimmäistä vihellystä ja vielä silloin, kun viimeinen pelaaja on lähtenyt kotiin. Seura toimii teidän ansiostanne. Kiitos ajastanne, kärsivällisyydestänne ja välittämisestänne. Hyvää joulua ja ansaittua lepoa!\n\n## Kannattajat\n\nKannattajillemme: jokainen kannustus, jokainen viesti ja jokainen kylmä ilta kentän laidalla merkitsee. Te olette kahdestoista pelaajamme. Kiitos, että seisoitte rinnallamme vuonna 2026. Hyvää joulua teille ja perheillenne, nähdään kentällä vuonna 2027!\n\n**Missä maailma pelaa yhtenä ja kasvaa yhtenä**"}, "fr": {"title": "Joyeux Noël de la part d’Afro Foot Club", "excerpt": "À nos joueurs, à notre staff et à nos supporters : merci pour 2026.", "body_md": "Joyeux Noël de la part d’Afro Foot Club ! Onze dans le sapin, un seul club derrière. À nos joueurs, à notre staff et à nos supporters : merci pour 2026. Reposez-vous, régalez-vous et profitez de vos proches. Rendez-vous en 2027.\n\n## Joueurs\n\nÀ nos joueurs : merci pour chaque entraînement, chaque sprint et chaque main tendue à un coéquipier. Vous portez le maillot avec le cœur. Profitez de Noël, reposez vos jambes et revenez avec la faim en 2027. Joyeux Noël !\n\n## Staff\n\nÀ nos entraîneurs et à notre staff : vous êtes là avant le premier coup de sifflet et encore après le départ du dernier joueur. Le club avance grâce à vous. Merci pour votre temps, votre patience et votre attention. Joyeux Noël et bon repos bien mérité !\n\n## Supporters\n\nÀ nos supporters : chaque encouragement, chaque message et chaque soirée froide au bord du terrain comptent. Vous êtes notre douzième homme. Merci d’avoir été à nos côtés en 2026. Joyeux Noël à vous et à vos familles, et rendez-vous au bord du terrain en 2027 !\n\n**Where the world plays as one, and grows as one**"}, "ar": {"title": "عيد ميلاد مجيد من Afro Foot Club", "excerpt": "إلى لاعبينا وجهازنا ومشجعينا: شكرًا لكم على عام 2026.", "body_md": "عيد ميلاد مجيد من Afro Foot Club! أحد عشر على الشجرة، ونادٍ واحد خلفهم. إلى لاعبينا وجهازنا ومشجعينا: شكرًا لكم على عام 2026. استريحوا واستمتعوا بوقتكم مع أحبّتكم. نلتقي في 2027.\n\n## اللاعبون\n\nإلى لاعبينا: شكرًا لكم على كل تدريب وكل انطلاقة وكل مرة ساعدتم فيها زميلًا على النهوض. ترتدون القميص من القلب. استمتعوا بالعيد وأريحوا أقدامكم، وعودوا بشغف في 2027. عيد ميلاد مجيد!\n\n## أعضاء الجهاز\n\nإلى مدربينا وأعضاء جهازنا: أنتم هناك قبل الصافرة الأولى وبعد مغادرة آخر لاعب. بفضلكم يسير النادي. شكرًا لوقتكم وصبركم واهتمامكم. عيد ميلاد مجيد وراحة تستحقونها!\n\n## المشجعون\n\nإلى مشجعينا: كل هتاف وكل رسالة وكل أمسية باردة بجانب الملعب لها قيمتها. أنتم لاعبنا الثاني عشر. شكرًا لوقوفكم معنا في 2026. عيد ميلاد مجيد لكم ولعائلاتكم، ونلتقي في الملعب في 2027!\n\n**حيث يلعب العالم كفريق واحد، وينمو كفريق واحد**"}}'::jsonb
where exists (select 1 from news_posts)
on conflict (slug) do nothing;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.143.1','feature','Christmas greeting on the website','A Christmas article for players, staff members and supporters, in four languages, with the Christmas poster.','2026-12-24')
on conflict (version) do nothing;
