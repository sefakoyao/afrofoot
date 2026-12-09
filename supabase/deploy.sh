#!/bin/sh
# Applies the database updates (supabase/migrations) that the production database does not have yet, in order.
# Run by .github/workflows/database.yml after a merge to main; can also be run by hand:
#   SUPABASE_DB_URL='postgresql://…' sh supabase/deploy.sh            (apply)
#   SUPABASE_DB_URL='postgresql://…' sh supabase/deploy.sh --dry-run  (only list what would run)
# Each update runs in ONE transaction together with its bookkeeping row: it is applied completely or not at all.
# Applied updates are recorded in supabase_migrations.schema_migrations (the same table the Supabase CLI uses).
set -eu
cd "$(dirname "$0")"
: "${SUPABASE_DB_URL:?SUPABASE_DB_URL is not set}"
DRY=${1:-}
export PGCONNECT_TIMEOUT=20 PGAPPNAME=afrofoot-deploy
q() { psql "$SUPABASE_DB_URL" -X -q -At -v ON_ERROR_STOP=1 "$@"; }

has_table=$(q -c "select to_regclass('supabase_migrations.schema_migrations') is not null")
has_data=$(q -c "select to_regclass('public.payments') is not null")
if [ "$has_table" != "t" ] || [ "$(q -c "select count(*) from supabase_migrations.schema_migrations")" = "0" ]; then
  if [ "$has_data" = "t" ]; then
    echo "::error::The database already has the club's tables but no record of which updates are applied."
    echo "Run the one-time catch-up SQL from docs/02-database.md (Deploying) in the Supabase SQL editor first. Nothing was changed."
    exit 1
  fi
fi
[ "$has_table" = "t" ] || [ -n "$DRY" ] || q -c "create schema if not exists supabase_migrations; create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text); alter table supabase_migrations.schema_migrations enable row level security; revoke all on schema supabase_migrations from anon, authenticated;"

applied=$( [ "$has_table" = "t" ] && q -c "select version from supabase_migrations.schema_migrations" || true )
count=0
for f in migrations/*.sql; do
  file=$(basename "$f" .sql)
  version=${file%%_*}
  name=${file#*_}
  if printf '%s\n' "$applied" | grep -qx "$version"; then continue; fi
  count=$((count + 1))
  if [ -n "$DRY" ]; then echo "would apply $file"; continue; fi
  echo "apply $file"
  psql "$SUPABASE_DB_URL" -X -q -v ON_ERROR_STOP=1 --single-transaction \
    -f "$f" \
    -c "insert into supabase_migrations.schema_migrations (version, name) values ('$version', '$name')"
done

if [ "$count" = "0" ]; then echo "The database is up to date."; exit 0; fi
if [ -z "$DRY" ]; then
  q -c "notify pgrst, 'reload schema'"
  echo "Applied $count update(s); the API schema cache is reloading."
fi
