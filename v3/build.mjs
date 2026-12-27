// Copies the game and its one library into site/v3, which GitHub Pages serves as is.
import { cp, mkdir, rm } from 'node:fs/promises'
const here = new URL('./', import.meta.url), out = new URL('../site/v3/', here), three = new URL('./node_modules/three/', here)
await rm(out, { recursive: true, force: true })
await mkdir(new URL('vendor/', out), { recursive: true })
await cp(new URL('index.html', here), new URL('index.html', out))
await cp(new URL('src/', here), new URL('src/', out), { recursive: true })
for (const file of ['three.module.js', 'three.core.js']) await cp(new URL('build/' + file, three), new URL('vendor/' + file, out))
await cp(new URL('LICENSE', three), new URL('vendor/LICENSE', out))
console.log('Built site/v3')
