-- 0125 The drawn children wear the junior kit (release 0.146.1). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.146.1','design','The drawn children wear the junior kit','The four children in the drawings on the junior pages wear the new kits. One of them is the goalkeeper.','2026-12-26')
on conflict (version) do nothing;
