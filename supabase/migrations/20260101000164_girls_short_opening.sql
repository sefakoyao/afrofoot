-- 0164: release 0.179.0, a shorter opening on the girls' page. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.179.0','design','Girls'' page: shorter opening','Website: the page /juniors/girls opens with the headline and the girls only.','2026-12-29')
on conflict (version) do nothing;
