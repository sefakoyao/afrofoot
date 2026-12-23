-- 0111 The monthly fee in the player contract. Uses the t.* helpers of 10_rls.sql.
begin;
select t.check('template: EUR 20 per month under Membership fee and in the obligations', (select body like E'%## Membership fee\nThe membership fee is EUR 20 per month.%'
  and body like '%- To pay the membership fee of EUR 20 per month on time%' and body not like '%To pay the membership fee on time%' from contract_templates where is_default));
select t.check('template: payment options and the rest kept, no blanks', (select body like '%Payment options: {{team_fee}}.%' and body like '%{{included_list}}%'
  and body like '%## Fee exemption%' and body not like '%for the season: {{team_fee}}%' and position('[[' in body) = 0 from contract_templates where is_default));
select t.check('said twice, not more', (select (length(body) - length(replace(body, 'EUR 20 per month', ''))) / length('EUR 20 per month') = 2 from contract_templates where is_default));
select t.check('the earlier template is not touched', (select body not like '%EUR 20 per month%' from contract_templates where name = 'Player contract'));
select t.check('release 0.138.0 present', exists (select 1 from app_releases where version = '0.138.0'));
rollback;
