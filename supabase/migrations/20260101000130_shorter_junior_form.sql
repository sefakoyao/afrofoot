-- 0130 Shorter junior interest form (release 0.148.2). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.148.2','content','Shorter junior interest form','The two help lines under the birth year and girl or boy are gone; the form still shows the child''s group.','2026-12-26')
on conflict (version) do nothing;
