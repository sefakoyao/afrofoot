-- 0089 Sponsors managed in the app (Admin → Website → Sponsors) instead of the website's code.
--  main_year: the year a main sponsor is the main sponsor (the home page's next-match card shows that year's logo).
--  One active main sponsor per year. Checks as in the app's form; existing rows are not rechecked (not valid).

alter table sponsors add column if not exists main_year int;
do $$ begin
  alter table sponsors add constraint sponsors_main_year check (main_year is null or main_year between 2000 and 2100) not valid;
  alter table sponsors add constraint sponsors_name_len check (char_length(name) between 2 and 120) not valid;
  alter table sponsors add constraint sponsors_description_len check (description is null or char_length(description) <= 600) not valid;
  alter table sponsors add constraint sponsors_logo_path check (logo_path is null or logo_path ~ '^sponsors/[0-9a-f-]{36}/[0-9a-f-]{36}\.png$') not valid;
  alter table sponsors add constraint sponsors_sort_order check (sort_order between 0 and 999) not valid;
  alter table sponsors add constraint sponsors_year_only_main check (main_year is null or tier = 'main') not valid;
exception when duplicate_object then null; end $$;
create unique index if not exists sponsors_one_main_per_year on sponsors (main_year) where tier = 'main' and active and main_year is not null;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.96.0','feature','Sponsors from the app',
  'Admins manage the sponsors in Admin → Website → Sponsors: logo, website, description and the year of the main sponsor. The website''s Sponsors page and the home page''s next-match card (with the main sponsor''s logo) read them from there.','2026-12-04')
on conflict (version) do nothing;
