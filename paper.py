"""Stamp the hand-drawn entry point with one release over all of its files."""
from pathlib import Path
import hashlib, re

root = Path(__file__).parent / 'site'
art = root / 'v2'
digest = hashlib.sha256((root / 'walk.wasm').read_bytes())
for name in ['host.js', 'vert', 'frag', 'cutouts.png', 'sky.png', 'meadow.png', 'dirt.png', 'wood.png', 'water.png', 'item.vert', 'item.frag', 'items.png']:
    digest.update((art / name).read_bytes())
release = digest.hexdigest()[:12]
index = art / 'index.html'
html, count = re.subn(r'host[.]js[?]v=[0-9a-f]+', 'host.js?v=' + release, index.read_text())
assert count == 1
index.write_text(html)
print('Ink release', release)
