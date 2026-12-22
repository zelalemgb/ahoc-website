#!/usr/bin/env bash
# Local, disposable AHOC browser sandbox. Never connects to a hosted database or provider.
set -euo pipefail
cd "$(dirname "$0")/.."
if ! command -v node >/dev/null || ! command -v npm >/dev/null; then echo 'Install a compatible Node.js 24 release first.' >&2; exit 1; fi
if [[ -z "${AHOC_LOCAL_PG_BIN:-}" ]]; then
 if command -v pg_config >/dev/null; then AHOC_LOCAL_PG_BIN="$(pg_config --bindir)"
 elif command -v brew >/dev/null && brew --prefix postgresql@17 >/dev/null 2>&1; then AHOC_LOCAL_PG_BIN="$(brew --prefix postgresql@17)/bin"
 else echo 'Install PostgreSQL 17 locally, or set AHOC_LOCAL_PG_BIN to its bin directory.' >&2; exit 1; fi
fi
export PATH="$AHOC_LOCAL_PG_BIN:$PATH"
for tool in initdb postgres pg_isready createdb; do if ! command -v "$tool" >/dev/null; then echo "Missing local PostgreSQL tool: $tool" >&2; exit 1; fi; done
# All credentials, hosts and paths below are synthetic and explicitly local.
unset DATABASE_URL AHOC_CMS_DATABASE_URL PAYLOAD_SECRET OPENAI_API_KEY
export AHOC_STAFF_STAGE_LOCK=true AHOC_CMS_DATABASE_URL=postgres://postgres@127.0.0.1:55433/ahoc_release
export AHOC_ADMIN_SESSION_SECRET=local-synthetic-qa-secret-not-for-production AHOC_ADMIN_DEMO_PASSWORD=Local-Preview-Test-AHOC
export AHOC_STAFF_HOSTS=127.0.0.1:18082 AHOC_PUBLIC_HOSTS=public.test:18082 AHOC_PUBLIC_RELEASE_READY=false
export AHOC_AGENT_ENABLED=true OPENAI_API_KEY=local-mock-not-a-key PAYLOAD_CONFIG_PATH=src/payload.config.ts NEXT_TELEMETRY_DISABLED=1
export AHOC_TEST_ONLY_CONFIRM=LOCAL_EPHEMERAL_FIXTURES AHOC_INTERACTIVE_FIXTURES=1
if pg_isready -h 127.0.0.1 -p 55433 -q; then echo 'Port 55433 already in use. Refusing to touch any existing database.' >&2; exit 1; fi
if curl -s --max-time 1 http://127.0.0.1:18082/ >/dev/null; then echo 'Port 18082 already in use. Refusing to replace the running app.' >&2; exit 1; fi
work=$(mktemp -d "${TMPDIR:-/tmp}/ahoc-local-review.XXXXXX"); pg_pid=''; app_pid=''
cleanup(){ if [[ -n "$app_pid" ]];then kill "$app_pid" 2>/dev/null||true;fi; if [[ -n "$pg_pid" ]];then kill "$pg_pid" 2>/dev/null||true;fi; echo "Local review stopped. Temporary data retained at $work"; }
trap cleanup EXIT; trap 'exit 130' INT; trap 'exit 143' TERM
if [[ ! -x node_modules/.bin/payload ]]; then npm ci;fi
if [[ ! -f .next/BUILD_ID ]]; then npm run build;fi
"$AHOC_LOCAL_PG_BIN/initdb" -D "$work/pg" -U postgres --auth=trust --no-locale -E UTF8 > "$work/init.log"
"$AHOC_LOCAL_PG_BIN/postgres" -D "$work/pg" -p 55433 -h 127.0.0.1 -c unix_socket_directories='' -c shared_buffers=32MB > "$work/pg.log" 2>&1 & pg_pid=$!
for i in {1..40}; do pg_isready -h 127.0.0.1 -p 55433 && break; sleep .25; done
kill -0 "$pg_pid";createdb -h 127.0.0.1 -p 55433 -U postgres -E UTF8 -T template0 ahoc_release
node_modules/.bin/payload migrate;node_modules/.bin/payload run src/cms/seed-content.ts
NODE_OPTIONS="--require=$PWD/tests/mock-agent-provider.cjs" node node_modules/next/dist/bin/next start --port 18082 --hostname 127.0.0.1 > "$work/next.log" 2>&1 & app_pid=$!
ready=false
for i in {1..90}; do if curl -sf --max-time 2 http://127.0.0.1:18082/cms/login >/dev/null; then ready=true; break; fi; sleep 1; done
if [[ "$ready" != true ]]; then tail -40 "$work/next.log"; exit 1; fi
printf '\nLOCAL AHOC STUDIO (simulated agent; no hosted access)\nhttp://127.0.0.1:18082/admin\nEmail: preview@ahoc.local\nPassword: Local-Preview-Test-AHOC\nKeep this terminal open. Ctrl+C stops only this local sandbox.\n\n'
wait "$app_pid"
