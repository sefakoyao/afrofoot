-- 0127 Three junior groups (release 0.147.0). Release note only: no schema change (junior_interest already has the birth year and girl or boy).
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.147.0','feature','Three junior groups','Ages 6–7 play together, girls and boys; at ages 8–9 girls and boys have their own groups. The juniors page, the interest form and Admin → Junior interest show the three groups.','2026-12-26')
on conflict (version) do nothing;
