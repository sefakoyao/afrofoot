-- 0080 Website preview passes: admins only, stored as a fingerprint, valid 8 hours.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('fee00000-0000-0000-0000-000000000001', 'pv-admin@example.test', '{"first_name":"Pv","last_name":"Admin"}'),
 ('fee00000-0000-0000-0000-000000000002', 'pv-player@example.test', '{"first_name":"Pv","last_name":"Player"}');
update profiles set role = 'club_admin', status = 'active' where id = 'fee00000-0000-0000-0000-000000000001';
update profiles set role = 'player', status = 'active' where id = 'fee00000-0000-0000-0000-000000000002';
create temp table pv (token text); grant all on pv to public;

select t.login('fee00000-0000-0000-0000-000000000002');
select t.check('a player cannot create a preview pass', t.raises($$select create_site_preview()$$));
select t.login('fee00000-0000-0000-0000-000000000001');
insert into pv select create_site_preview();
select t.check('an admin gets a 64-character pass', (select token ~ '^[0-9a-f]{64}$' from pv));
select t.check('…the website accepts it', (select site_preview_ok(token) from pv));
select t.check('an admin cannot read the passes table', t.raises($$select * from site_previews$$));
select t.anon();
select t.check('the website (anonymous) checks a pass', (select site_preview_ok(token) from pv));
select t.check('a wrong pass is refused', not site_preview_ok(repeat('a', 64)));
select t.check('rubbish is refused', not site_preview_ok('x'') or true --') and not coalesce(site_preview_ok(null), false));
select t.check('anonymous cannot create passes', t.raises($$select create_site_preview()$$));
select t.check('anonymous cannot read the passes table', t.raises($$select * from site_previews$$));
reset role;
select t.check('only the fingerprint is stored, never the pass', not exists (select 1 from site_previews s, pv where s.token_hash = pv.token));
update site_previews set expires_at = now() - interval '1 minute';
select t.anon();
select t.check('an expired pass is refused', not (select site_preview_ok(token) from pv));
rollback;
