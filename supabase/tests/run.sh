#!/usr/bin/env bash
# Menjalankan semua migration + uji RLS di Postgres polos (tanpa Docker/Supabase CLI).
# Pakai: PGHOST=... PGPORT=... PGUSER=postgres ./supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB=couplet_test
for mode in false true; do
  label=$([ "$mode" = true ] && echo "project lama (grant otomatis)" || echo "project baru (tanpa grant otomatis)")
  echo "== Mode: $label"
  psql -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
  run() { psql -q -t -d "$DB" -v ON_ERROR_STOP=1 -v legacy_grants=$mode -f "$1"; }
  run tests/supabase_auth_stub.sql
  for f in migrations/*.sql; do run "$f"; done
  run tests/rls_privacy_test.sql 2>&1 | grep -E "OK|GAGAL|ERROR|LULUS"
  run tests/rls_phase3_test.sql 2>&1 | grep -E "OK|GAGAL|ERROR|LULUS"
done
