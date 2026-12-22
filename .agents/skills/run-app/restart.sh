#!/usr/bin/env bash
# Starts again the server of a folder made by start.sh, on the same
# database: after a change to the code, to keep the plays already made, or
# to see open pages reconnect. Same fake key, so it stays free.
# Usage: .agents/skills/run-app/restart.sh <folder made by start.sh>

set -euo pipefail

folder=$(realpath "${1:?Usage: restart.sh <folder made by start.sh>}")
cd "$(dirname "$0")/../../.."
source "$folder/env.sh"

if [ -f "$folder/server.pid" ]; then
  kill "$(cat "$folder/server.pid")" 2>/dev/null || true
  for _ in $(seq 50); do
    curl -s -o /dev/null "$PUBLIC_URL/" || break
    sleep 0.1
  done
fi

# A photo missing from the cache fails with a 401, for free, instead of being
# read. HOME hides the `ant auth login` profile from the server.
env -u ANTHROPIC_AUTH_TOKEN -u ANTHROPIC_PROFILE \
  PORT="${PUBLIC_URL##*:}" DATABASE_PATH="$folder/tavolino.sqlite" PUBLIC_URL="$PUBLIC_URL" \
  ANTHROPIC_API_KEY=not-a-real-key HOME="$folder/home" XDG_CONFIG_HOME="$folder/home/.config" \
  node src/server/main.ts >>"$folder/server.log" 2>&1 &
echo $! >"$folder/server.pid"
for _ in $(seq 50); do
  curl -s -o /dev/null "$PUBLIC_URL/" && break
  sleep 0.1
done
echo "Tavolino runs on $PUBLIC_URL (pid $(cat "$folder/server.pid"), log $folder/server.log)."
