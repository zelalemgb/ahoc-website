#!/usr/bin/env bash
set -euo pipefail
: "${AHOC_LOCAL_PG_BIN:?Path to PostgreSQL binaries required}"
: "${AHOC_LOCAL_PG_CLIENT:?Path to PostgreSQL client binaries required}"
: "${CHROMIUM:?Path to headless Chromium required}"
export PATH="$AHOC_LOCAL_PG_CLIENT:$PATH"
export AHOC_STAFF_STAGE_LOCK=true AHOC_CMS_DATABASE_URL=postgres://postgres@127.0.0.1:55433/ahoc_release
export AHOC_ADMIN_SESSION_SECRET=local-synthetic-qa-secret-not-for-production AHOC_ADMIN_DEMO_PASSWORD=Local-Preview-Test-AHOC
export AHOC_STAFF_HOSTS=127.0.0.1:18082 AHOC_PUBLIC_HOSTS=public.test:18082 AHOC_PUBLIC_RELEASE_READY=true
export AHOC_AGENT_ENABLED=true OPENAI_API_KEY=local-mock-not-a-key PAYLOAD_CONFIG_PATH=src/payload.config.ts NEXT_TELEMETRY_DISABLED=1
unset DATABASE_URL PAYLOAD_SECRET
export AHOC_TEST_ONLY_CONFIRM=LOCAL_EPHEMERAL_FIXTURES AHOC_TEST_BASE=http://127.0.0.1:18082 AHOC_TEST_DB="$AHOC_CMS_DATABASE_URL" AHOC_TEST_PASSWORD="$AHOC_ADMIN_DEMO_PASSWORD"
if pg_isready -h 127.0.0.1 -p 55433 -q; then echo 'Port already in use; refusing to touch DB' >&2;exit 1;fi
work=$(mktemp -d); pg_pid=''; app_pid=''; trap '[[ -z "$app_pid" ]] || kill "$app_pid" 2>/dev/null || true; [[ -z "$pg_pid" ]] || kill "$pg_pid" 2>/dev/null || true' EXIT
"$AHOC_LOCAL_PG_BIN/initdb" -D "$work/pg" -U postgres --auth=trust --no-locale -E UTF8 > "$work/init.log"
"$AHOC_LOCAL_PG_BIN/postgres" -D "$work/pg" -p 55433 -h 127.0.0.1 -c unix_socket_directories='' -c shared_buffers=32MB > "$work/pg.log" 2>&1 & pg_pid=$!
for i in {1..40};do pg_isready -h 127.0.0.1 -p 55433 && break;sleep .25;done
kill -0 "$pg_pid";createdb -h 127.0.0.1 -p 55433 -U postgres -E UTF8 -T template0 ahoc_release
node_modules/.bin/payload migrate;node_modules/.bin/payload run src/cms/seed-content.ts
NODE_OPTIONS="--require=$PWD/tests/mock-agent-provider.cjs" node node_modules/next/dist/bin/next start --port 18082 --hostname 127.0.0.1 > "$work/next.log" 2>&1 & app_pid=$!
for i in {1..90};do curl -sf --max-time 2 -H 'Host: public.test:18082' http://127.0.0.1:18082/coming-soon >/dev/null 2>&1 && break;sleep 1;done
if [[ ${AHOC_CONTEXT_UAT:-0} == 1 ]]; then python tests/preview-context-uat.py || { tail -100 "$work/next.log"; exit 1; }; exit 0; fi
if [[ ${AHOC_SECTION_UAT:-0} == 1 ]]; then python tests/section-editor-uat.py || { tail -100 "$work/next.log"; exit 1; }; exit 0; fi
if [[ ${AHOC_UAT_ONLY:-0} != 1 ]]; then python tests/preview-context-uat.py || { tail -100 "$work/next.log"; exit 1; }; python tests/chat-workspace-smoke.py || { tail -100 "$work/next.log"; exit 1; }; fi
python tests/cms-uat.py || { tail -100 "$work/next.log"; exit 1; }
