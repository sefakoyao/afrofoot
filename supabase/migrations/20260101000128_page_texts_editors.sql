-- 0128 Page texts for the communications people (release 0.148.0). Release note only: the database already lets them
-- (app.can_publish, migrations 0064 and 0108); now the app shows them the page.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.148.0','feature','Page texts for the communications people','The communications people (Admin → Website → Suggestions) can now also edit every text on the website, in all four languages. They do not see members, fees or the junior families.','2026-12-26')
on conflict (version) do nothing;
