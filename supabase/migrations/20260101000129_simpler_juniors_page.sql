-- 0129 Simpler juniors page (release 0.148.1). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.148.1','content','Simpler juniors page','A shorter top, only the ages and birth years for the three groups, and every child can bring a friend to the trial sessions.','2026-12-26')
on conflict (version) do nothing;
