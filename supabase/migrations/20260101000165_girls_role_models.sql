-- 0165: release 0.180.0, young women as role models on the girls' page. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.180.0','content','Girls'' page: young women as role models','Website: the page /juniors/girls says that most of the coaches are young women who are role models for the girls.','2026-12-29')
on conflict (version) do nothing;
