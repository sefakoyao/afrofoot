-- 0135 Page texts: every text on its page (release 0.153.0). Only the release note; re-runnable.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.153.0','fix','Page texts show every text','Admin → Website → Page texts now lists every text of a page, in the order it comes on the page, including the texts inside boxes. Before, some were only under Forms, and a long page stopped after 120 texts.','2026-12-26')
on conflict (version) do nothing;
