#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export SOJ_BACKEND_DIR="$(cd "${SOJ_BACKEND_DIR:-$ROOT_DIR/../SOJ}" && pwd)"
COMPOSE_FILE="$SOJ_BACKEND_DIR/deploy/docker-compose.yaml"
export SOJ_HTTP_API_PORT="${SOJ_HTTP_API_PORT:-8080}"
if [[ ! "$SOJ_HTTP_API_PORT" =~ ^[1-9][0-9]{0,4}$ ]] || (( SOJ_HTTP_API_PORT > 65535 )); then
  echo "Invalid SOJ_HTTP_API_PORT" >&2
  exit 1
fi

if [[ "${SOJ_HTTP_REUSE_BACKEND:-0}" != "1" ]]; then
  # Only clean up containers and volumes created by this invocation.
  export COMPOSE_PROJECT_NAME="soj-web-http-$$"
  trap 'docker compose -f "$COMPOSE_FILE" down -v --remove-orphans' EXIT
  docker compose -f "$COMPOSE_FILE" up --build -d api
fi

ready_url="http://127.0.0.1:$SOJ_HTTP_API_PORT/readyz"
for _ in $(seq 1 60); do
  if curl -fs "$ready_url" >/dev/null; then
    break
  fi
  sleep 1
done
curl -fsS "$ready_url" >/dev/null

cd "$ROOT_DIR"
# The pagination suite binds its own fixture server and runs separately in CI.
npx playwright test -c playwright.http.config.ts tests/http/problem-authoring-http.spec.ts "$@"
