// Copies the game and its one library into site/v3, and its page to the site root, which GitHub Pages serves as is.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
const here = new URL('./', import.meta.url), out = new URL('../site/v3/', here), three = new URL('./node_modules/three/', here)
await rm(out, { recursive: true, force: true })
await mkdir(new URL('vendor/', out), { recursive: true })
await cp(new URL('index.html', here), new URL('index.html', out))
await cp(new URL('src/', here), new URL('src/', out), { recursive: true })
for (const file of ['three.module.js', 'three.core.js']) await cp(new URL('build/' + file, three), new URL('vendor/' + file, out))
await cp(new URL('LICENSE', three), new URL('vendor/LICENSE', out))
// The main address plays the same files.
const page = await readFile(new URL('index.html', here), 'utf8')
await writeFile(new URL('../index.html', out), page.replace(/"\.\/(src|vendor)\//g, '"./v3/$1/'))
console.log('Built site/v3 and site/index.html')
