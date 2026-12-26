-- 0138 Training ideas for admins (release 0.155.1). Only the release note; re-runnable.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.155.1','fix','Training ideas for admins','Admin → Teams & events → Training ideas: admins see the page too, for every team. The saved plan shows on the page of the training (Events → the training → Edit).','2026-12-26')
on conflict (version) do nothing;
