#!/bin/bash
# Puts this version of the referee into /opt/sunvale-referee and starts it anew; when it does not
# answer, the version before comes back. Pages that are open find it again by themselves.
set -euo pipefail
HERE=$(cd "$(dirname "$0")/.." && pwd); TO=${TO:-/opt/sunvale-referee}; AT=${AT:-8090}; KEPT=${KEPT:-$HOME/.sunvale-referee-before}; BOOKS=${BOOKS:-$HOME/.sunvale-land}
[ -f "$TO/VERSION" ] || { echo "There is no referee in $TO."; exit 1; }
node -e "import('$HERE/scripts/stamp.mjs').then(async s => process.exit(await s.stamped() ? 0 : 1))" || { echo "Run npm run build first."; exit 1; }
rm -rf "$KEPT"; mkdir -p "$KEPT"; cp -r "$TO/." "$KEPT/"
# The service runs as a user of its own, which has to be able to read all of it. A start that is refused counts as none.
puts() { rsync -a --checksum --delete --chmod=D755,F644 "$1/server" "$1/src" "$1/node_modules" "$1/VERSION" "$TO/" && sudo -n /usr/bin/systemctl restart sunvale-referee; }
# All valleys are up, and it is this version that says so: an answer alone could be the old one's, or half of a new one.
answers() {
  local says; # $1: the port, $2: the version, or nothing when any will do
  sleep 1
  for _ in $(seq "${WAIT:-150}"); do
    says=$(curl -fsS -m 2 "http://127.0.0.1:$1/health" 2>/dev/null) || says=
    if [[ $says == *'"ok":true'* && ( -z $2 || $says == *"\"version\":\"$2\""* ) ]]; then echo "$says"; return 0; fi
    sleep 1
  done
  echo "Port $1 last said: ${says:-nothing}"; return 1
}
NEW=$(mktemp -d); trap 'rm -rf "$NEW"' EXIT
VERSION=$(git -C "$HERE" rev-parse --short HEAD)
cp -r "$HERE/server" "$HERE/src" "$NEW/"; echo "$VERSION" > "$NEW/VERSION"
cp "$TO/package.json" "$NEW/"
# The libraries are those the game was tested with: the versions in package-lock.json, no older ones that still lie there.
for lib in ws three @noble/secp256k1; do
  from=${MODULES:-$HERE/node_modules}/$lib; want=$(node -p "require('$HERE/package-lock.json').packages['node_modules/$lib'].version"); has=$(node -p "require('$from/package.json').version" 2>/dev/null || true)
  [ "$has" = "$want" ] || { echo "$lib is ${has:-missing}, tested was $want. Run npm ci first."; exit 1; }
  mkdir -p "$(dirname "$NEW/node_modules/$lib")"; cp -rL "$from" "$NEW/node_modules/$lib"
done
# First beside the running one, so that one that cannot start disturbs nobody.
(cd "$NEW" && HOST=127.0.0.1 PORT=$((AT + 2)) CORES=1 exec node server/serve.js) & TRY=$!
if answers $((AT + 2)) "$VERSION"; then kill $TRY; else kill $TRY 2>/dev/null || true; echo "The new one does not start. Nothing was changed."; exit 1; fi
# The book of land is carried over, up to the last moment before the new start. Without it nothing is changed, unless
# somebody has looked and says BOOK=none: then the referee goes on with the book it keeps itself.
if [ "${BOOK:-}" != none ]; then
  curl -fsS -m 5 http://127.0.0.1:$AT/land -o "$NEW/land.json" && node -e "import('$NEW/src/game/land.js').then(({ Book }) => process.exit(Book.from(JSON.parse(require('fs').readFileSync('$NEW/land.json', 'utf8'))) ? 0 : 1))" ||
    { echo "The running referee does not hand over its book of land. Nothing was changed."; exit 1; }
  install -m 644 "$NEW/land.json" "$TO/land.json.new" && mv "$TO/land.json.new" "$TO/land.json"
  # The last thirty stay here as well, for nobody else to read.
  (umask 077; mkdir -p "$BOOKS"; cp "$NEW/land.json" "$BOOKS/$(date -u +%Y%m%d-%H%M%S).json"; ls -1 "$BOOKS" | head -n -30 | while read -r old; do rm -f "$BOOKS/$old"; done)
fi
if puts "$NEW" && answers "$AT" "$VERSION"; then echo "The referee runs, version $VERSION."; exit 0; fi
echo "The new one did not start."; WAS=$(cat "$KEPT/VERSION")
if puts "$KEPT" && answers "$AT" ""; then echo "The version before is back: $WAS."; else echo "The version before does not answer either. Look at it: journalctl -u sunvale-referee"; fi
exit 1
