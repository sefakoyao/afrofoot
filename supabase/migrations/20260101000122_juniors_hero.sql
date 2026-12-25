-- 0122 A lower hero on the juniors page (release 0.145.2). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.145.2','design','Lower top section on the juniors page','The introduction is shorter and stands on the yellow, above the children. The top section takes less of the screen.','2026-12-25')
on conflict (version) do nothing;
