#!/usr/bin/env bash
# Runs the access-rule tests on a throwaway local Postgres (needs postgresql + pgTAP).
# The shim imitates the parts of Supabase the migration relies on.
set -euo pipefail
cd "$(dirname "$0")/.."
DB=series_tracker_test
dropdb --if-exists "$DB"; createdb "$DB"
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f scripts/supabase-shim.sql
for f in supabase/migrations/*.sql; do psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f"; done
pg_prove -d "$DB" supabase/tests/database/*.test.sql
