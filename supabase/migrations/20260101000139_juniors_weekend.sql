-- 0139 Weekend in the juniors' example week (release 0.155.2). Only the release note; re-runnable.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.155.2','content','Weekend in the juniors'' example week','Juniors page, Twice a week: the example week shows Saturday and Sunday too, with a ball on one weekday and one weekend day.','2026-12-26')
on conflict (version) do nothing;
