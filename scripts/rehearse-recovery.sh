#!/usr/bin/env bash
# Requires two fresh isolated local PostgreSQL databases (ahoc_source and ahoc_restored).
# No existing destination is ever cleaned/overwritten; restore exits on error.
set -euo pipefail
umask 077
: "${AHOC_RECOVERY_SOURCE:?local synthetic source URL required}"
: "${AHOC_RECOVERY_DESTINATION:?empty local synthetic destination URL required}"
: "${AHOC_ADMIN_SESSION_SECRET:?test session secret required}"
: "${AHOC_ADMIN_DEMO_PASSWORD:?test password required}"
node --input-type=module -e 'for (const [n,p] of [["AHOC_RECOVERY_SOURCE","/ahoc_source"],["AHOC_RECOVERY_DESTINATION","/ahoc_restored"]]) { const u=new URL(process.env[n]); if (!["localhost","127.0.0.1"].includes(u.hostname)||u.pathname!==p) throw new Error("Refusing non-synthetic recovery target") }'
export AHOC_STAFF_STAGE_LOCK=true PAYLOAD_CONFIG_PATH=src/payload.config.ts
export AHOC_CMS_DATABASE_URL="$AHOC_RECOVERY_SOURCE"
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
# Read source snapshot in a consistent pg_dump transaction.
# This local test has no real credentials or production data.
node_modules/.bin/payload migrate
node_modules/.bin/payload run src/cms/seed-content.ts
AHOC_RECOVERY_FIXTURE_MODE=prepare node_modules/.bin/payload run scripts/restore-rehearsal.ts | grep '^{' | tail -1 >"$work/source.json"
pg_dump -d "$AHOC_RECOVERY_SOURCE" -Fc --no-owner --no-acl --file="$work/source.dump"
pg_restore --single-transaction --exit-on-error --no-owner --no-acl -d "$AHOC_RECOVERY_DESTINATION" "$work/source.dump"
AHOC_CMS_DATABASE_URL="$AHOC_RECOVERY_DESTINATION" AHOC_RECOVERY_FIXTURE_MODE=verify node_modules/.bin/payload run scripts/restore-rehearsal.ts | grep '^{' | tail -1 >"$work/restored.json"
cmp "$work/source.json" "$work/restored.json"
cat "$work/restored.json"
echo 'PASS: published bilingual event, newer private draft, history and media bytes recovered from a consistent dump.'
