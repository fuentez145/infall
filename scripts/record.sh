#!/usr/bin/env bash
# Records the full scroll, desktop then phone. Expects the site on port 4330.
cd "$(dirname "$0")/.."
export CHROME="${CHROME:-$HOME/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome}"
node scripts/capture.mjs video desktop > review/vid-d.log 2>&1
node scripts/capture.mjs video phone > review/vid-p.log 2>&1
tail -n 14 review/vid-d.log review/vid-p.log
ls -la review/*.mp4
