-- 0159: release 0.174.0, a new message on the girls' page. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.174.0','content','Give a girl a place in the team','Website: the page /juniors/girls opens with a new message, with one text for families and one for partners.','2026-12-29')
on conflict (version) do nothing;
