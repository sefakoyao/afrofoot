-- 0145 Trainings to download and play without internet (release 0.160.0). Only the release note. Re-runnable.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.160.0','feature','Training ideas without internet','Coaches can download a training or a single exercise to their phone and play it at the pitch without a connection. Tap Download in Training ideas or on a saved plan.','2026-12-27')
on conflict (version) do nothing;
