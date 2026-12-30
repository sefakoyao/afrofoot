-- 0170: release 0.181.3, one title for families and one for partners on the girls' page. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.181.3','design','Girls'' page: one title each for families and partners','Website: on the page /juniors/girls the free trial and the price of a season are small tags beside the buttons.','2026-12-30')
on conflict (version) do nothing;
