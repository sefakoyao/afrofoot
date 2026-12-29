-- 0162: release 0.177.0, the girls' page opens with "All girls, one team". No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.177.0','design','Girls'' page: one opening','Website: the yellow top of the page /juniors/girls is gone; the page opens with "All girls, one team".','2026-12-29')
on conflict (version) do nothing;
