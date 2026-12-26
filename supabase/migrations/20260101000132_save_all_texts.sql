-- 0132 Page texts: one button saves every change (release 0.150.0). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.150.0','feature','Save all text changes at once','Page texts: change as many texts as you like and save them with one button at the bottom. The page is no longer loaded again, and unsaved changes are kept if the page reloads.','2026-12-26')
on conflict (version) do nothing;
