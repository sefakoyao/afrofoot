-- 0111 The monthly membership fee is written out in the player contract. Release 0.138.0.
-- The default template only had the club's fee line for the season ({{team_fee}}), so EUR 20 per month was easy to miss, or
-- not there at all when the club had written its own line. New contracts say it in "Membership fee" and in the player's
-- obligations. Only the template changes: contracts already sent or signed keep their text (locked, with a fingerprint).
-- An admin can have edited the template: then the new sentence goes in right under the "Membership fee" heading.
do $m$
declare
  v_old constant text := 'The player pays the club''s membership fee for the season: {{team_fee}}.';
  v_fee constant text := 'The membership fee is EUR 20 per month. The player pays it for every month of this agreement, also for months with fewer training sessions or matches.';
  v_opt constant text := 'The club sends the invoice through the Afro Foot Club app, and the player pays it by the due date on the invoice. Payment options: {{team_fee}}.';
  v_duty constant text := '- To pay the membership fee on time, or agree a payment plan with the club.';
  v_body text; v_new text;
begin
  select body into v_body from contract_templates where is_default for update;
  if v_body is null or v_body like '%EUR 20 per month%' then return; end if;
  if position(v_old in v_body) > 0 then
    v_new := replace(v_body, v_old, v_fee || E'\n' || v_opt);
  elsif v_body ~ '(^|\n)## Membership fee[ \t]*\r?\n' then
    v_new := regexp_replace(v_body, '((^|\n)## Membership fee[ \t]*\r?\n)', '\1' || v_fee || E'\n');
  else
    v_new := v_body || E'\n## Membership fee\n' || v_fee;
  end if;
  v_new := replace(v_new, v_duty, '- To pay the membership fee of EUR 20 per month on time, or agree a payment plan with the club.');
  update contract_templates set body = v_new where is_default;
end $m$;

insert into app_releases (version, kind, title, notes, released_at) values
 ('0.138.0','feature','The monthly fee in the player contract',
  'New player contracts say clearly that the membership fee is EUR 20 per month, under "Membership fee" and in the player''s obligations. Contracts already sent or signed are not changed.','2026-12-23')
on conflict (version) do nothing;
