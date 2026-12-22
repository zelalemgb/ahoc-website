#!/usr/bin/env bash
# Run with local disposable PG 17 binaries and a prebuilt Next.js app.
# Never points at an existing database or network host. No provider calls.
set -euo pipefail
: "${AHOC_LOCAL_PG_BIN:?Directory containing initdb and postgres required}"
: "${AHOC_LOCAL_PG_CLIENT:?Directory containing psql and createdb required}"
export PATH="$AHOC_LOCAL_PG_CLIENT:$PATH"
export AHOC_STAFF_STAGE_LOCK=true AHOC_CMS_DATABASE_URL=postgres://postgres@127.0.0.1:55433/ahoc_release
export AHOC_ADMIN_SESSION_SECRET=local-synthetic-qa-secret-not-for-production AHOC_ADMIN_DEMO_PASSWORD=Local-Preview-Test-AHOC
export AHOC_STAFF_HOSTS=127.0.0.1:18082 AHOC_PUBLIC_HOSTS=public.test:18082 AHOC_PUBLIC_RELEASE_READY=true
export AHOC_AGENT_ENABLED=false PAYLOAD_CONFIG_PATH=src/payload.config.ts NEXT_TELEMETRY_DISABLED=1
unset OPENAI_API_KEY DATABASE_URL PAYLOAD_SECRET
export AHOC_TEST_ONLY_CONFIRM=LOCAL_EPHEMERAL_FIXTURES
export AHOC_TEST_BASE=http://127.0.0.1:18082 AHOC_TEST_DB="$AHOC_CMS_DATABASE_URL" AHOC_TEST_PASSWORD="$AHOC_ADMIN_DEMO_PASSWORD" AHOC_TEST_PUBLIC_HOST="$AHOC_PUBLIC_HOSTS" PSQL="$AHOC_LOCAL_PG_CLIENT/psql"
if pg_isready -h 127.0.0.1 -p 55433 -q; then echo "Fixture port 55433 already in use; refusing to touch existing DB" >&2; exit 1; fi
work=$(mktemp -d); pg_pid=''; app_pid='';
cleanup(){ if [[ -n "$app_pid" ]]; then kill "$app_pid" 2>/dev/null || true; fi; if [[ -n "$pg_pid" ]]; then kill "$pg_pid" 2>/dev/null || true; fi; }
trap cleanup EXIT
"$AHOC_LOCAL_PG_BIN/initdb" -D "$work/pg" -U postgres --auth=trust --no-locale -E UTF8 > "$work/init.log"
"$AHOC_LOCAL_PG_BIN/postgres" -D "$work/pg" -p 55433 -h 127.0.0.1 -c unix_socket_directories='' -c shared_buffers=32MB > "$work/pg.log" 2>&1 & pg_pid=$!
for i in {1..40}; do pg_isready -h 127.0.0.1 -p 55433 && break; sleep .25; done
kill -0 "$pg_pid"
createdb -h 127.0.0.1 -p 55433 -U postgres -E UTF8 -T template0 ahoc_release
node_modules/.bin/payload migrate
node_modules/.bin/payload run src/cms/seed-content.ts
node node_modules/next/dist/bin/next start --port 18082 --hostname 127.0.0.1 > "$work/next.log" 2>&1 & app_pid=$!
for i in {1..90}; do curl -sf --max-time 2 -H 'Host: public.test:18082' http://127.0.0.1:18082/coming-soon >/dev/null 2>&1 && break; sleep 1; done
python tests/public-release-smoke.py || { tail -100 "$work/next.log"; exit 1; }
python "${AHOC_DESIGN_SMOKE_FILE:-tests/design-release-smoke.py}" || { tail -100 "$work/next.log"; exit 1; }
echo 'PASS: integrated public launch, approved design, and private review boundary.'
