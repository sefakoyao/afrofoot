-- 0119 Two junior age groups on the website (release 0.144.0). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.144.0','feature','Two junior age groups','The juniors page shows two groups, ages 6–7 and 8–9, with birth years and game format, instead of one group for ages 6–9.','2026-12-25')
on conflict (version) do nothing;
