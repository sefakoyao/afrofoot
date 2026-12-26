-- 0141 The juniors' free trial sessions are in March and April (release 0.156.1). The default texts change in packages/i18n;
-- texts edited in Page texts (site_texts, 0108) replace those defaults, so the month is changed inside them too and the
-- rest of each edited text stays. Undo works as usual: the change is in the history. Re-runnable.
update site_texts set value = regexp_replace(regexp_replace(value, 'sessions in March(?! and April)', 'sessions in March and April', 'g'), 'the March trial', 'the March and April trial', 'g')
 where locale = 'en' and key in ('site.jr_gb2_v', 'site.jr_a3', 'site.ji_trial', 'site.jr_regLead') and value ~ 'sessions in March(?! and April)|the March trial';
update site_texts set value = replace(replace(replace(value, 'maaliskuun', 'maalis-huhtikuun'), 'Maaliskuun', 'Maalis-huhtikuun'), 'kokeilutreeneisttä', 'kokeilutreeneistä')
 where locale = 'fi' and key in ('site.jr_gb2_v', 'site.jr_a3', 'site.ji_trial', 'site.jr_regLead') and value ~ '[Mm]aaliskuun|kokeilutreeneisttä';
-- The timeline: only where the label is the month alone or the month and the year.
update site_texts set value = regexp_replace(btrim(value), '^March', 'March–April') where locale = 'en' and key in ('site.jr_step2', 'site.jr_step2_s') and btrim(value) ~ '^March( 2027)?$';
update site_texts set value = case key when 'site.jr_step2' then 'Maalis–huhtikuu 2027' else 'Maalis–huhti' end -- the short one has to fit beside the ball on a phone
 where locale = 'fi' and key in ('site.jr_step2', 'site.jr_step2_s') and btrim(value) ~ '^Maaliskuu( 2027)?$';
insert into app_releases (version, kind, title, notes, released_at) values
 ('0.156.1','content','Juniors: free trials in March and April','The junior pages now say that the free trial sessions are in March and April 2027, in all four languages. Texts edited in Page texts keep their other changes.','2026-12-26')
on conflict (version) do nothing;
