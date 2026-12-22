#!/usr/bin/env bash
# Audits every screen listed in <folder>/screens.txt (written by states.sh)
# with axe-core, in light and dark mode, laid out as on a screen 320 px wide,
# and checks what the scene menu may hide (menu-check.js).
# Free: axe-core is fetched once from npm into the folder. Exits with 1 when
# a screen fails.
# Usage: .agents/skills/run-app/audit.sh <app folder>

set -uo pipefail

skill=$(realpath "$(dirname "$0")")
folder=$(realpath "${1:?Usage: audit.sh <app folder>}")
source "$folder/env.sh"
audit=$folder/audit
mkdir -p "$audit/pages"
if [ ! -f "$audit/axe.min.js" ]; then
  (cd "$audit" && npm pack axe-core@4.14.1 --silent >/dev/null && tar xzf axe-core-4.14.1.tgz \
    && cp package/axe.min.js .)
fi
cp "$skill/audit-page.js" "$audit/"

port=$((${PUBLIC_URL##*:} + 1))
# Waits for the server to say it listens, or to stop (a port already taken).
coproc server { exec node "$skill/audit-server.js" "$audit" "$port"; }
server_pid=$server_PID # bash forgets server_PID once the server stops
trap 'kill $server_pid 2>/dev/null' EXIT
if ! read -r -t 10 _ <&"${server[0]}"; then
  echo "The audit server did not start on port $port." >&2
  exit 1
fi

# Headless Chromium never makes its window narrower than 500 px: a zoom of
# 500/320 lays the page out as on a screen 320 px wide (WCAG 1.4.10).
# Without a background of its own, a page is taken to be white by axe, even
# in dark mode: the app's style sheet sets one.
failed=0
total=0
while IFS='|' read -r name url cookie curl_options; do
  [ -z "$name" ] && continue
  # shellcheck disable=SC2086 # curl_options holds several arguments.
  curl -s ${cookie:+-H "Cookie: $cookie"} $curl_options "$url" \
    | sed "s|href=\"/app.css\"|href=\"$PUBLIC_URL/app.css\"|;
      s|src=\"/app.js\"|src=\"$PUBLIC_URL/app.js\"|;
      s|</head>|<style>html { zoom: 1.5625 }</style></head>|;
      s|</body>|<script src=\"/axe.min.js\"></script><script src=\"/audit-page.js\"></script></body>|" \
      >"$audit/pages/$name.html"
  for scheme in light dark; do
    dark_flags=()
    [ "$scheme" = dark ] && dark_flags=(--force-dark-mode --blink-settings=preferredColorScheme=0)
    total=$((total + 1))
    chromium-browser --headless=new --no-sandbox --disable-gpu --window-size=500,1250 \
      "${dark_flags[@]}" --user-data-dir="$audit/browser" --virtual-time-budget=10000 \
      --dump-dom "http://127.0.0.1:$port/pages/$name.html" 2>/dev/null \
      | node "$skill/audit-report.js" "$name ($scheme)" || failed=$((failed + 1))
  done
  # What the scene menu may hide, in a browser that draws every frame.
  if grep -q 'class="contents"' "$audit/pages/$name.html"; then
    total=$((total + 1))
    node "$skill/menu-check.js" "http://127.0.0.1:$port/pages/$name.html" "$audit" "$name" \
      || failed=$((failed + 1))
  fi
done <"$folder/screens.txt"
echo "$((total - failed)) of $total screens pass."
[ "$failed" -eq 0 ]
