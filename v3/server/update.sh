#!/bin/bash
# Puts this version of the referee into /opt/sunvale-referee and lets it take over from the one that plays, in well under a second:
# the gate there (gate.js) gets the new one ready beside the old one. When it does not answer, the version before goes on.
# Only when the gate itself is another one the service starts anew, and that takes as long as building the valley does.
# UNTIL: a command that ends when the time has come, for instance when the page of this version can be seen; if it fails nothing changes.
set -euo pipefail
HERE=$(cd "$(dirname "$0")/.." && pwd); TO=${TO:-/opt/sunvale-referee}; AT=${AT:-8090}; KEPT=${KEPT:-$HOME/.sunvale-referee-before}; BOOKS=${BOOKS:-$HOME/.sunvale-land}
[ -f "$TO/NOW" ] || [ -f "$TO/VERSION" ] || { echo "There is no referee in $TO."; exit 1; }
node -e "import('$HERE/scripts/stamp.mjs').then(async s => process.exit(await s.stamped() ? 0 : 1))" || { echo "Run npm run build first."; exit 1; }
VERSION=$(git -C "$HERE" rev-parse --short HEAD); WAS=$(cat "$TO/NOW" 2>/dev/null || cat "$TO/VERSION")
health() { curl -fsS -m 2 "http://127.0.0.1:$1/health" 2>/dev/null || true; }
# All valleys are up, and it is this version that says so: an answer alone could be the old one's, or half of a new one.
answers() {
  local says # $1: the port, $2: the version, or nothing when any will do
  for _ in $(seq $((${WAIT:-150} * 4))); do
    sleep 0.25; says=$(health "$1")
    if [[ $says == *'"ok":true'* && ( -z $2 || $says == *"\"ok\":true,\"version\":\"$2\""* ) ]]; then echo "$says"; return 0; fi
  done
  echo "Port $1 last said: ${says:-nothing}"; return 1
}
writes() { echo "$2" > "$TO/$1.new"; chmod 644 "$TO/$1.new"; mv "$TO/$1.new" "$TO/$1"; }
# The service runs as a user of its own, which has to be able to read all of it.
puts() { mkdir -p "$2"; rsync -a --checksum --delete --chmod=D755,F644 "$1/" "$2/"; }
NEW=$(mktemp -d); trap 'rm -rf "$NEW"' EXIT
mkdir "$NEW/it"; IT=$NEW/it
cp -r "$HERE/server" "$HERE/src" "$IT/"; echo "$VERSION" > "$IT/VERSION"; echo '{"private":true,"type":"module"}' > "$IT/package.json"
# The libraries are those the game was tested with: the versions in package-lock.json, no older ones that still lie there.
for lib in ws three; do
  from=${MODULES:-$HERE/node_modules}/$lib; want=$(node -p "require('$HERE/package-lock.json').packages['node_modules/$lib'].version"); has=$(node -p "require('$from/package.json').version" 2>/dev/null || true)
  [ "$has" = "$want" ] || { echo "$lib is ${has:-missing}, tested was $want. Run npm ci first."; exit 1; }
  mkdir -p "$(dirname "$IT/node_modules/$lib")"; cp -rL "$from" "$IT/node_modules/$lib"
done
# Does the gate stand there, and is it this one? Then nobody has to wait.
WARM=; if cmp -s "$HERE/server/gate.js" "$TO/server/serve.js" && [[ $(health "$AT") == *'"next":'* ]]; then WARM=1; fi
if [ -n "$WARM" ] && [ "$WAS" = "$VERSION" ] && [[ $(health "$AT") == *"\"ok\":true,\"version\":\"$VERSION\""* ]]; then echo "The referee runs already, version $VERSION."; exit 0; fi
# First beside the running one, so that one that cannot start disturbs nobody.
(cd "$IT" && HOST=127.0.0.1 PORT=$((AT + 2)) CORES=1 exec nice -n 10 node server/serve.js) & TRY=$!
if answers $((AT + 2)) "$VERSION"; then kill $TRY; else kill $TRY 2>/dev/null || true; echo "The new one does not start. Nothing was changed."; exit 1; fi
# The book of land is carried over, up to the last moment before the new one plays. Without it nothing is changed, unless
# somebody has looked and says BOOK=none: then the referee goes on with the book it keeps itself.
book() {
  [ "${BOOK:-}" != none ] || return 0
  curl -fsS -m 5 "http://127.0.0.1:$AT/land" -o "$NEW/land.json" && node -e "import('$IT/src/game/land.js').then(({ Book }) => process.exit(Book.from(JSON.parse(require('fs').readFileSync('$NEW/land.json', 'utf8'))) ? 0 : 1))" ||
    { echo "The running referee does not hand over its book of land. Nothing was changed."; return 1; }
  install -m 644 "$NEW/land.json" "$1/land.json.new" && mv "$1/land.json.new" "$1/land.json"
  # The last thirty stay here as well, for nobody else to read.
  (umask 077; mkdir -p "$BOOKS"; cp "$NEW/land.json" "$BOOKS/$(date -u +%Y%m%d-%H%M%S).json"; ls -1 "$BOOKS" | head -n -30 | while read -r old; do rm -f "$BOOKS/$old"; done)
}
until_() { [ -z "${UNTIL:-}" ] || bash -c "$UNTIL" || { echo "The time for it did not come. Nothing was changed."; return 1; }; }
tidies() { local at; for at in "$TO"/v/*/; do at=$(basename "$at"); [ "$at" = "$1" ] || [ "$at" = "$2" ] || rm -rf "${TO:?}/v/$at"; done; }
if [ -n "$WARM" ]; then
  # What is left there of an earlier try goes first, so that the gate does not start half of it.
  rm -f "$TO/NEXT"; puts "$IT" "$TO/v/$VERSION"; leaves() { rm -f "$TO/NEXT"; [ "$WAS" = "$VERSION" ] || rm -rf "${TO:?}/v/$VERSION"; }
  book "$TO/v/$VERSION" || { leaves; exit 1; }
  writes NEXT "$VERSION"; READY=
  for _ in $(seq $((${WAIT:-150} * 2))); do says=$(health "$AT"); if [[ $says == *"\"version\":\"$VERSION\",\"ready\":true"* ]]; then READY=1; break; elif [[ $says == *"\"bad\":\"$VERSION\""* ]]; then break; fi; sleep 1; done
  [ -n "$READY" ] || { leaves; echo "The new one does not get ready. Nothing was changed."; exit 1; }
  echo "It is ready and waits."
  until_ && book "$TO/v/$VERSION" || { leaves; exit 1; }
  writes NOW "$VERSION"
  if answers "$AT" "$VERSION"; then rm -f "$TO/NEXT"; tidies "$VERSION" "$WAS"; echo "The referee runs, version $VERSION. Nobody was sent away."; exit 0; fi
  writes NOW "$WAS"; rm -f "$TO/NEXT"; echo "The new one did not start."
else
  until_ || exit 1
  rm -rf "$KEPT"; mkdir -p "$KEPT"; cp -r "$TO/." "$KEPT/"
  book "$IT" || exit 1
  ALL=$NEW/all; mkdir -p "$ALL/server" "$ALL/v"; cp "$HERE/server/gate.js" "$ALL/server/serve.js"; cp "$IT/package.json" "$ALL/"; echo "$VERSION" > "$ALL/NOW"; mv "$IT" "$ALL/v/$VERSION"
  starts() { puts "$1" "$TO" && sudo -n /usr/bin/systemctl restart sunvale-referee; }
  # A start that is refused counts as none.
  if starts "$ALL" && answers "$AT" "$VERSION"; then echo "The referee runs, version $VERSION."; exit 0; fi
  echo "The new one did not start."; starts "$KEPT" || true
fi
if answers "$AT" "$WAS"; then echo "The version before is back: $WAS."; else echo "The version before does not answer either. Look at it: journalctl -u sunvale-referee"; fi
exit 1
