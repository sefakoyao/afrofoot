-- 0166: release 0.180.1, a Finnish woman among the women on the girls' page. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.180.1','design','Girls'' page: a Finnish woman among the role models','Website: the support person in the pictures of the page /juniors/girls is a Finnish woman.','2026-12-29')
on conflict (version) do nothing;
