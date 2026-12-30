"""Give the module and all of its requests one reproducible release URL."""
from pathlib import Path
import hashlib
import re

root = Path(__file__).parent.parent / 'site'
index = root / 'v1' / 'index.html'
html, count = re.subn(r'host[.]js[?]v=[0-9a-f]+', 'host.js?v=0', index.read_text())
assert count == 1
digest = hashlib.sha256(html.encode())
for name in ['host.js', 'sound.js', 'audio/shots.mp3', 'audio/piano.mp3', 'audio/leaves.mp3', 'audio/water.mp3', 'walk.wasm', 'vert', 'frag', 'ink.vert', 'ink.frag', 'paw.vert', 'paw.frag']:
    digest.update((root / name).read_bytes())
release = digest.hexdigest()[:12]
index.write_text(html.replace('host.js?v=0', 'host.js?v=' + release))
print('Sunvale release', release)
