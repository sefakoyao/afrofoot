-- 0124 The junior team kit on the parents page (release 0.146.0). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.146.0','feature','See the junior team kit and try your name on it','The parents page shows the four junior kits. Families can turn them round and children can try their name on the back. The name is not saved.','2026-12-25')
on conflict (version) do nothing;
