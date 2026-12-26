-- 0142 Full view for the exercises in Training ideas (release 0.157.0). Only the release note. Re-runnable.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.157.0','feature','See an exercise on the full screen','Training ideas and saved plans: Full view shows the moving picture as big as the screen, with the steps and what happens beside it. Turn the phone sideways for an even bigger picture. Close or Esc goes back.','2026-12-26')
on conflict (version) do nothing;
