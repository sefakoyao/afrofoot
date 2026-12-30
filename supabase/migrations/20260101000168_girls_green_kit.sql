-- 0168: release 0.181.1, the green kit on the girls' page. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.181.1','design','Girls'' page: yellow and green kits','Website: two of the five girls on the page /juniors/girls wear the green kit.','2026-12-30')
on conflict (version) do nothing;
