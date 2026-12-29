-- 0161: release 0.176.0, "All girls, one team" on the girls' page. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.176.0','design','Girls'' page: all girls, one team','Website: the page /juniors/girls says that girls with an immigrant background are especially invited and that every girl is welcome. New open design without boxes.','2026-12-29')
on conflict (version) do nothing;
