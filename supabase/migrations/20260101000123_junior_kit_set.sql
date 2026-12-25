-- 0123 The junior team set: shirt, shorts and socks (release 0.145.3). Release note only: no schema change.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.145.3','content','Junior team set: shirt, shorts and socks','The parents page now says that the club sells the team shirt, shorts and socks. Boots, ball and drinking bottle come from sports shops.','2026-12-25')
on conflict (version) do nothing;
