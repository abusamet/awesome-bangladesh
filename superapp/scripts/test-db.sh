#!/usr/bin/env bash
# Applies every migration + the seed to a throwaway database and runs the
# RLS/behaviour tests. Needs a local PostgreSQL ≥ 15 with PostGIS.
#   PGURI=postgres://postgres@localhost/postgres scripts/test-db.sh
set -euo pipefail
cd "$(dirname "$0")/.."
ADMIN_URI="${PGURI:-postgres:///postgres}"
DB="${KEEP:-abd_test_$$}"
psql "$ADMIN_URI" -qc "create database $DB" >/dev/null
[ -n "${KEEP:-}" ] || trap 'psql "$ADMIN_URI" -qc "drop database if exists $DB" >/dev/null' EXIT
URI="${ADMIN_URI%/*}/$DB"
run() { psql "$URI" -v ON_ERROR_STOP=1 -q -X -f "$1" >/dev/null && echo "  ok  $1"; }
echo "Applying to $DB"
run supabase/tests/00_supabase_shim.sql
for f in supabase/migrations/*.sql; do run "$f"; done
run supabase/seed.sql
run supabase/seed.sql   # second run proves the seed is idempotent
echo "Running tests"
psql "$URI" -v ON_ERROR_STOP=1 -q -X -f supabase/tests/01_schema_and_rls.sql
