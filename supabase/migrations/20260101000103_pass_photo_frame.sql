-- 0103 Adjust the photo on the player pass (release 0.116.0): zoom, position, opacity, colour boost and tone, like the
-- announcement posters' photo controls. Saved on the player record, because the pass is drawn whenever it is opened.
--  * players.photo_zoom (100–200 %), photo_x / photo_y (the focus point, 0–100 %), photo_opacity (30–100 %),
--    photo_vivid (colour boost, 0–100), photo_tone ('natural' | 'green' | 'mono'). Empty = the defaults (the pass picks the
--    face automatically, full opacity, a light colour boost, natural colours).
--  * The player may set these on their own record (like their photo): restrict_columns lists them; admins set them too.
-- Safe to run more than once.

alter table players add column if not exists photo_zoom int;
alter table players add column if not exists photo_x int;
alter table players add column if not exists photo_y int;
alter table players add column if not exists photo_opacity int;
alter table players add column if not exists photo_vivid int;
alter table players add column if not exists photo_tone text;
alter table players drop constraint if exists players_photo_frame;
alter table players add constraint players_photo_frame check (
  (photo_zoom is null or photo_zoom between 100 and 200)
  and (photo_x is null or photo_x between 0 and 100) and (photo_y is null or photo_y between 0 and 100)
  and (photo_opacity is null or photo_opacity between 30 and 100)
  and (photo_vivid is null or photo_vivid between 0 and 100)
  and (photo_tone is null or photo_tone in ('natural', 'green', 'mono')));

-- the player's own editable fields (0073) plus the photo framing
drop trigger if exists restrict_cols on players;
create trigger restrict_cols before update on players for each row
  execute function app.restrict_columns('preferred_foot','height_cm','weight_kg','bio','photo_path','show_publicly','website_hidden','date_of_birth',
    'photo_zoom','photo_x','photo_y','photo_opacity','photo_vivid','photo_tone','updated_at');

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.116.0','feature','Adjust the photo on the pass and the tryout poster',
  'The photo on the player pass can be zoomed, moved, faded and given more colour or another tone, by the player on their profile or by an admin. The tryout poster''s background photo gets the same zoom, drag-to-move, opacity and colour controls as the announcement posters.','2026-12-16')
on conflict (version) do nothing;
