-- 0140 More warm-ups and players in the club's kit in Training ideas (release 0.156.0). Only the release note: saved plans
-- keep only the names of their exercises (0137), so nothing in the database changes. Re-runnable.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.156.0','feature','More warm-ups and players in our kit','Training ideas: nine warm-ups instead of one. Each theme starts with its own, and Swap shows the others. The drawings show running players in the club''s kit instead of circles with numbers.','2026-12-26')
on conflict (version) do nothing;
