-- 0167: release 0.181.0, boots, socks and hands for the children in the juniors' drawings. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.181.0','design','Junior pages: boots, socks and hands','Website: the children in the drawings on the junior pages have football boots, long socks and hands with fingers.','2026-12-30')
on conflict (version) do nothing;
