-- 0121 The juniors form asks for girl or boy (release 0.145.1). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.145.1','fix','Girl or boy on the juniors form','Parents choose girl, boy or prefer not to say. Before, prefer not to say was already chosen.','2026-12-25')
on conflict (version) do nothing;
