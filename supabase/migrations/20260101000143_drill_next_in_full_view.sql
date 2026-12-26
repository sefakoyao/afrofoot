-- 0143 The next exercise inside the full view (release 0.158.0). Only the release note. Re-runnable.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.158.0','feature','Go through the whole training on the full screen','Training ideas and saved plans: the full view now has Next and Previous, so you can go from the warm-up to the last exercise without closing it.','2026-12-26')
on conflict (version) do nothing;
