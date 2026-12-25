-- 0120 The juniors page in two pages (release 0.145.0). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.145.0','feature','Info for parents','The juniors page is two pages: Juniors, and Info for parents with the kit, phones, questions and how to help. The footer and the player guides carry the current slogan.','2026-12-25')
on conflict (version) do nothing;
