-- 0163: release 0.178.0, titles and picture buttons on the girls' page. No change to the data.
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.178.0','design','Girls'' page: new titles and picture buttons','Website: on the page /juniors/girls the texts for families and partners begin with a question and its answer, and the buttons have a football, a glove or a whistle that moves.','2026-12-29')
on conflict (version) do nothing;
