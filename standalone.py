"""Pack the static demo for local use without a web server."""
from pathlib import Path
import base64
import json
import re

root = Path(__file__).parent / 'site'
page = (root / 'v1' / 'index.html').read_text().replace('<base href="../">\n', '')
host = (root / 'host.js').read_text()
wasm = base64.b64encode((root / 'walk.wasm').read_bytes()).decode()
host = host.replace("WebAssembly.instantiateStreaming(fetch('./walk.wasm'+version))",
                    f"WebAssembly.instantiate(Uint8Array.from(atob('{wasm}'), c=>c.charCodeAt(0)),{{}})")
shaders = {name: (root / name).read_text() for name in ['vert', 'frag', 'ink.vert', 'ink.frag', 'paw.vert', 'paw.frag']}
host = host.replace("await (await fetch('./'+file+version)).text()", json.dumps(shaders)+'[file]')
sound = (root / 'sound.js').read_text().replace('export ', '')
for clip in ['shots', 'piano', 'leaves', 'water']:
    path = f'./audio/{clip}.mp3'
    assert path in sound
    data = base64.b64encode((root / path).read_bytes()).decode()
    sound = sound.replace(path, 'data:audio/mpeg;base64,' + data)
loader = "const {hear,playAt}=await import('./sound.js'+version)"
assert loader in host
host = host.replace(loader, 'const {hear,playAt}=(()=>{\n'+sound+'\nreturn {hear,playAt}})()')
assert "fetch('./" not in host
page = re.sub(r'host[.]js[?]v=[0-9a-f]+', 'host.js', page)
print(page.replace(' src="./host.js">', '>\n'+host+'\n'))
