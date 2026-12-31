-- 0172: release 0.183.0, shirt number and picture upload on Player announcement. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.183.0','feature','Player announcement: shirt number and picture upload','Admin: type the shirt number when the one on record is wrong, and upload a picture on the page itself; it goes straight onto the poster and is saved in the Media library.','2026-12-31')
on conflict (version) do nothing;
