-- 0144 More exercises and warm-ups (release 0.159.0). Only the release note. Re-runnable.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.159.0','feature','16 new exercises for training','Training ideas: eight new drills and eight new warm-ups, one of each for every theme. Tap Swap or Add an exercise to see them.','2026-12-27')
on conflict (version) do nothing;
