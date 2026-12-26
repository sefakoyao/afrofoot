-- 0131 "Edit the website" on the home page (release 0.149.0). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.149.0','feature','Edit the website from your home page','The communications people have a button for every page of the website at the top of their home page, and "Edit website" in the top bar.','2026-12-26')
on conflict (version) do nothing;
