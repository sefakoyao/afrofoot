-- 0136 Page texts in the order of the page (release 0.154.0). Only the release note; re-runnable.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.154.0','feature','Page texts follow the page','Admin → Website → Page texts now follows each page from top to bottom, in numbered parts with the headings of the page, and a list of the parts to jump to. The texts of a form are on the page the form is on.','2026-12-26')
on conflict (version) do nothing;
