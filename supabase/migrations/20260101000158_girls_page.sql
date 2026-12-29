-- 0158: release 0.173.0, "Girls in the game": the website's side page of the juniors. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.173.0','feature','Girls in the game','Website: a side page of the juniors, /juniors/girls, for partners, for women who invite, support and coach, and for families. The juniors page stays as it was, with one line that leads to it.','2026-12-29')
on conflict (version) do nothing;
