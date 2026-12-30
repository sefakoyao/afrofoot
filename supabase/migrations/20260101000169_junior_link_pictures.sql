-- 0169: release 0.181.2, new pictures in link previews of the junior pages. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.181.2','design','Junior pages: new pictures in link previews','Website: a shared link to the junior pages shows the children with boots and hands, and the girls'' page has its own picture.','2026-12-30')
on conflict (version) do nothing;
