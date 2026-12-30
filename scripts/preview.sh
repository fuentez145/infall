#!/usr/bin/env bash
# Type-check, build and restart the local preview on 127.0.0.1:4330. Touches only that port.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p review
npx tsc --noEmit
npm run build > review/build.log 2>&1 || { tail -30 review/build.log; exit 1; }
fuser -k 4330/tcp > /dev/null 2>&1 || true
sleep 1
setsid nohup npm run start > review/server.log 2>&1 < /dev/null &
for _ in $(seq 1 30); do
  sleep 0.5
  if curl -sf -o /dev/null http://127.0.0.1:4330/; then echo "preview ready"; exit 0; fi
done
echo "preview did not start"; tail -20 review/server.log; exit 1
