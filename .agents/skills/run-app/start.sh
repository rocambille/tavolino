#!/usr/bin/env bash
# Starts Tavolino on a throwaway database where reading a photo never costs
# money: the server gets a fake key and no other credentials, and the pages
# already read are seeded. Writes <folder>/env.sh for the next commands.
# Usage: .agents/skills/run-app/start.sh <new or empty folder> [port]

set -euo pipefail

folder=$(realpath -m "${1:?Usage: start.sh <new or empty folder> [port]}")
port=${2:-3990}
cd "$(dirname "$0")/../../.."

if [ -n "$(ls -A "$folder" 2>/dev/null)" ]; then
  echo "$folder is not empty: give a new folder." >&2
  exit 1
fi
if curl -s -o /dev/null "http://localhost:$port/"; then
  echo "Port $port is taken: give another one." >&2
  exit 1
fi
mkdir -p "$folder/home"

export PORT=$port
export DATABASE_PATH=$folder/tavolino.sqlite
export PUBLIC_URL=http://localhost:$port

shopt -s nullglob
node scripts/seed-read-pages.ts "$DATABASE_PATH" test/fixtures/*/ input/*/
creation_link=$(node scripts/create-creation-link.ts "run-app")

# A photo missing from the cache fails with a 401, for free, instead of being
# read. HOME hides the `ant auth login` profile from the server.
env -u ANTHROPIC_AUTH_TOKEN -u ANTHROPIC_PROFILE \
  ANTHROPIC_API_KEY=not-a-real-key HOME="$folder/home" XDG_CONFIG_HOME="$folder/home/.config" \
  node src/server/main.ts >"$folder/server.log" 2>&1 &
echo $! >"$folder/server.pid"
for _ in $(seq 50); do
  curl -s -o /dev/null "$PUBLIC_URL/" && break
  sleep 0.1
done

cat >"$folder/env.sh" <<EOF
export PUBLIC_URL=$PUBLIC_URL
export CREATION_LINK=$creation_link
export APP_FOLDER=$folder
EOF
echo "Tavolino runs on $PUBLIC_URL (pid $(cat "$folder/server.pid"), log $folder/server.log)."
echo "In each later command: source $folder/env.sh"
