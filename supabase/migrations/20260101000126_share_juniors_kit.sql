-- 0126 Sharing picture with the junior kits (release 0.146.2). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.146.2','design','New sharing picture for the juniors','When someone shares a junior page, the picture shows the children in the new kits.','2026-12-26')
on conflict (version) do nothing;
