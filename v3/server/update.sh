#!/bin/bash
# Puts this version of the referee into /opt/sunvale-referee and starts it anew; when it does not
# answer, the version before comes back. Pages that are open find it again by themselves.
set -euo pipefail
HERE=$(cd "$(dirname "$0")/.." && pwd); TO=/opt/sunvale-referee; KEPT=${KEPT:-$HOME/.sunvale-referee-before}
[ -f "$TO/VERSION" ] || { echo "There is no referee in $TO."; exit 1; }
node -e "import('$HERE/scripts/stamp.mjs').then(async s => process.exit(await s.stamped() ? 0 : 1))" || { echo "Run npm run build first."; exit 1; }
rm -rf "$KEPT"; mkdir -p "$KEPT"; cp -r "$TO/." "$KEPT/"
# The service runs as a user of its own, which has to be able to read all of it. Whether it started is asked afterwards.
puts() { rsync -a --checksum --delete --chmod=D755,F644 "$1/server" "$1/src" "$1/node_modules" "$1/VERSION" "$TO/"; sudo -n /usr/bin/systemctl restart sunvale-referee || true; }
answers() { sleep 3; for _ in $(seq 150); do curl -fsS -m 2 "http://127.0.0.1:$1/health" 2>/dev/null && return 0; sleep 1; done; return 1; }
NEW=$(mktemp -d); trap 'rm -rf "$NEW"' EXIT
cp -r "$HERE/server" "$HERE/src" "$NEW/"; git -C "$HERE" rev-parse --short HEAD > "$NEW/VERSION"
# First beside the running one, so that one that cannot start disturbs nobody.
cp -r "$TO/node_modules" "$TO/package.json" "$NEW/"
# A library that this version needs for the first time comes from where the game was built.
for lib in ws three @noble/secp256k1; do
  [ -d "$NEW/node_modules/$lib" ] || { mkdir -p "$(dirname "$NEW/node_modules/$lib")"; cp -rL "${MODULES:-$HERE/node_modules}/$lib" "$NEW/node_modules/$lib"; }
done
(cd "$NEW" && HOST=127.0.0.1 PORT=8092 CORES=1 exec node server/serve.js) & TRY=$!
if answers 8092; then kill $TRY; echo; else kill $TRY 2>/dev/null || true; echo "The new one does not start. Nothing was changed."; exit 1; fi
# The book of land is carried over, up to the last moment before the new start.
if curl -fsS -m 5 http://127.0.0.1:8090/land -o "$NEW/land.json" && [ -s "$NEW/land.json" ]; then install -m 644 "$NEW/land.json" "$TO/land.json.new" && mv "$TO/land.json.new" "$TO/land.json"; fi
puts "$NEW"
if answers 8090; then echo; echo "The referee runs, version $(cat "$TO/VERSION")."; exit 0; fi
puts "$KEPT"; answers 8090 && echo && echo "The new one did not start. The version before is back."; exit 1
