-- 0160: release 0.175.0, the girls' page in the look of the juniors page. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.175.0','design','Girls'' page with moving figures','Website: the page /juniors/girls has the look of the juniors page, with girls and icons that move when they come into view or are tapped.','2026-12-29')
on conflict (version) do nothing;
