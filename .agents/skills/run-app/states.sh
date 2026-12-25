#!/usr/bin/env bash
# Puts the app started by start.sh in every state its screens can show, then
# lists those screens in <folder>/screens.txt for audit.sh: one per line,
# "name|address|cookie|curl options". Free: the photos sent are already read.
# Usage: .agents/skills/run-app/states.sh <app folder>

set -euo pipefail

folder=$(realpath "${1:?Usage: states.sh <app folder>}")
source "$folder/env.sh"
cd "$(dirname "$0")/../../.."

# A play of the whole book, with members, a vote, a casting, an alias, cuts
# and notes.
# Ids come from the book: 4 is a speech, 53 a scene, 7 a speech.
create_play() {
  curl -s -o /dev/null -w '%{redirect_url}' --form-string "title=$1" \
    -F "play=@output/moliere-et-ses-masques/play.md" "$CREATION_LINK/plays"
}
troupe_link_of() {
  curl -s "$1" | grep -o "$PUBLIC_URL/troupe/[A-Za-z0-9_-]*" | head -1
}
cookie_of_first_member() {
  local id
  id=$(curl -s "$1" | grep -o 'members/[0-9]*/identity' | head -1 | grep -o '[0-9]*')
  curl -s -D - -o /dev/null -X POST "$1/members/$id/identity" \
    | grep -i '^set-cookie' | sed 's/^[^:]*: //; s/;.*//'
}

T=$(create_play 'Molière et ses masques')
TR=$(troupe_link_of "$T")
curl -s -o /dev/null --data-urlencode $'firstNames=Marie\nPaul\nLéa' "$T/members"
C=$(cookie_of_first_member "$TR")
curl -s -o /dev/null -H "Cookie: $C" --data-urlencode 'scene=' \
  --data-urlencode 'character=Molière' --data-urlencode 'level=love' "$TR/votes"
curl -s -o /dev/null --data-urlencode 'scene=' --data-urlencode 'character=Molière' \
  --data-urlencode 'member=1' "$T/casting"
curl -s -o /dev/null --data-urlencode 'name=Attale' --data-urlencode 'character=Célie' \
  "$T/aliases"
curl -s -o /dev/null -X POST "$T/cuts/4"
curl -s -o /dev/null -X POST "$T/cuts/53"
curl -s -o /dev/null -H "Cookie: $C" --data-urlencode 'text=Plus fort ici' "$TR/passages/7/notes"
curl -s -o /dev/null -H "Cookie: $C" --data-urlencode 'text=Partagée' \
  --data-urlencode 'isShared=1' "$TR/passages/5/notes"

# The same play with its votes closed.
TC=$(create_play 'Votes clos')
TRC=$(troupe_link_of "$TC")
curl -s -o /dev/null --data-urlencode 'firstNames=Marie' "$TC/members"
CC=$(cookie_of_first_member "$TRC")
curl -s -o /dev/null -X POST "$TC/vote-closing"

# A play in preparation: two photos read, one failed (a byte changed, so it
# is not in the cache and the fake key makes its reading fail).
P=$(curl -s -o /dev/null -w '%{redirect_url}' --form-string 'title=En photos' \
  "$CREATION_LINK/plays" | sed 's/#.*//')
altered=$folder/altered.jpeg
cp test/fixtures/act-change/page-01.jpeg "$altered"
printf 'x' | dd of="$altered" bs=1 seek=$(($(stat -c%s "$altered") - 10)) conv=notrunc 2>/dev/null
curl -s -o /dev/null -F 'photos=@test/fixtures/act-change/page-01.jpeg' \
  -F 'photos=@test/fixtures/act-change/page-02.jpeg' -F "photos=@$altered" "$P/photos"
# Readings send no live update: ask until none is waiting, 10 s at most.
for _ in $(seq 100); do
  curl -s "$P" | grep -q 'en attente' || break
  sleep 0.1
done
if curl -s "$P" | grep -q 'en attente'; then
  echo "The photos were still being read after 10 s: see $folder/server.log." >&2
  exit 1
fi
PH=$PUBLIC_URL$(curl -s "$P" | grep -o '/teacher/[A-Za-z0-9_-]*/photos/[0-9]*' | head -1)

# A play deleted at once: the home page then says so.
D=$(curl -s -o /dev/null -w '%{redirect_url}' --form-string 'title=Supprimée' \
  "$CREATION_LINK/plays" | sed 's/#.*//')
DELETED=$(curl -s -o /dev/null -w '%{redirect_url}' -X POST "$D/deletion")

cat >"$folder/screens.txt" <<SCREENS
home|$PUBLIC_URL/||
home-after-deletion|$DELETED||
privacy|$PUBLIC_URL/privacy||
creation|$CREATION_LINK||
teacher|$T||
troupe-without-first-name|$TR||
troupe|$TR|$C|
votes-without-first-name|$TR/votes||
first-name-taken|$TR/members/1/identity||-X POST
votes|$TR/votes|$C|
votes-closed|$TRC/votes|$CC|
casting|$T/casting||
casting-hiding-cast|$T/casting?hide-cast||
casting-alias-error|$T/aliases||--data-urlencode name=Prusias
note|$TR/passages/7/notes|$C|
note-error|$TR/passages/7/notes|$C|--data-urlencode text=
correction|$T/passages/7||
correction-error|$T/passages/7||--data-urlencode text=#
personal-link|$T/members/2/personal-link||-X POST
preparation|$P||
photo|$PH||
imparato-text|$TR/imparato-text||
message|$PUBLIC_URL/troupe/unknown||
SCREENS
echo "$(grep -c . "$folder/screens.txt") screens listed in $folder/screens.txt."
