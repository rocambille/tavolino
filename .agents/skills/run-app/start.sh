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

cat >"$folder/env.sh" <<EOF
export PUBLIC_URL=$PUBLIC_URL
export CREATION_LINK=$creation_link
export APP_FOLDER=$folder
export DATABASE_PATH=$DATABASE_PATH
EOF
.agents/skills/run-app/restart.sh "$folder"
echo "In each later command: source $folder/env.sh"
