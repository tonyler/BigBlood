// Copies the game and its one library into site/v3, and its page to the site root, which GitHub Pages serves as is.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { guarded } from './scripts/guard.mjs'
import { renew } from './scripts/stamp.mjs'
import { TILES } from './src/tiles.js'
await renew()
const here = new URL('./', import.meta.url), out = new URL('../site/v3/', here), three = new URL('./node_modules/three/', here)
await rm(out, { recursive: true, force: true })
await mkdir(new URL('vendor/', out), { recursive: true })
await cp(new URL('src/', here), new URL('src/', out), { recursive: true })
await cp(new URL('fonts/', here), new URL('fonts/', out), { recursive: true })
for (const file of ['three.module.js', 'three.core.js']) await cp(new URL('build/' + file, three), new URL('vendor/' + file, out))
await cp(new URL('LICENSE', three), new URL('vendor/LICENSE', out))
// What lets players find each other and talk directly, loaded when somebody enters.
const net = new URL('vendor/trystero/', out), from = name => new URL('./node_modules/' + name, here)
await mkdir(net, { recursive: true })
for (const part of ['core', 'nostr']) await cp(from(`@trystero-p2p/${part}/dist/`), new URL(part + '/', net), { recursive: true, filter: file => !/\.(ts|mts|map)$/.test(file) })
await cp(from('@trystero-p2p/core/LICENSE'), new URL('LICENSE', net))
await cp(from('@noble/secp256k1/index.js'), new URL('secp256k1.js', net))
await cp(from('@noble/secp256k1/LICENSE'), new URL('LICENSE-secp256k1', net))
// What talks to Claude for whoever builds with it (src/builder.js), loaded with the first wish: many small files, laid together
// as one, and beside it the licences of all that is in it.
const { metafile: { inputs } } = await build({ stdin: { contents: "export { default } from '@anthropic-ai/sdk'", resolveDir: fileURLToPath(here) }, bundle: true, format: 'esm', platform: 'browser', target: 'es2022', minify: true, metafile: true, preserveSymlinks: true, logLevel: 'warning', legalComments: 'none', absWorkingDir: fileURLToPath(here), outfile: fileURLToPath(new URL('vendor/anthropic.js', out)) })
const used = [...new Set(Object.keys(inputs).map(f => /^node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(f)?.[1]).filter(Boolean))].sort(), papers = []
for (const name of used) {
  const file = (await readdir(from(name + '/'))).find(f => /^licen[cs]e/i.test(f)), { version, license } = JSON.parse(await readFile(from(name + '/package.json'), 'utf8'))
  papers.push(`${name} ${version} (${license})\n\n${file ? (await readFile(from(`${name}/${file}`), 'utf8')).trim() : 'Its package holds no text of the licence.'}\n`)
}
if (!used.includes('@anthropic-ai/sdk')) throw Error('The licences of what talks to Claude were not found.')
await writeFile(new URL('vendor/LICENSE-anthropic', out), papers.join('\n' + '-'.repeat(80) + '\n\n'))
// Workers know no import map, so the library is named by its place; its small half where that is enough.
const words = text => text.split(',').map(w => w.trim().split(/\s+as\s+/).at(-1)).filter(Boolean)
const core = new Set(words(/export \{([^}]*)\};?\s*$/.exec(await readFile(new URL('vendor/three.core.js', out), 'utf8'))[1]))
const src = new URL('src/', out), files = (await readdir(src, { recursive: true })).filter(f => f.endsWith('.js')).map(f => f.replaceAll('\\', '/')), needs = new Map()
for (const file of files) {
  const at = new URL(file, src), code = await readFile(at, 'utf8'), up = '../'.repeat(file.split('/').length)
  const done = code.replace(/import \{([^}]*)\} from 'three'/g, (_, names) => `import {${names}} from '${up}vendor/three.${words(names.replace(/\s+as\s+\w+/g, '')).every(n => core.has(n)) ? 'core' : 'module'}.js'`)
  if (/from 'three'/.test(done)) throw Error(`${file} takes three.js in a way the build does not know`)
  if (done !== code) await writeFile(at, done)
  needs.set(at.href, [...done.matchAll(/^\s*(?:import|export)\b[^'"(]*?from '(\.[^']+)'|^import '(\.[^']+)'/gm)].map(m => new URL(m[1] ?? m[2], at).href))
}
// Everything the first picture needs is fetched at once, not one after the other as it is found; the title before all.
const all = new Set([new URL('src/first.js', out).href, new URL('src/main.js', out).href, new URL('vendor/three.module.js', out).href, new URL('vendor/three.core.js', out).href])
for (const more of needs.get([...all][0])) all.add(more)
for (const file of all) for (const more of needs.get(file) ?? []) all.add(more)
const ahead = [...all].map(file => `<link rel="modulepreload" href="./v3/${file.slice(out.href.length)}">`).join('\n')
// One address plays the game. The one it had before leads there.
const page = await readFile(new URL('index.html', here), 'utf8')
await writeFile(new URL('../index.html', out), guarded(page.replace(/"\.\/(src|vendor|fonts)\//g, '"./v3/$1/').replace('</title>', () => `</title>\n${ahead}`)))
for (const file of ['title.webp', ...TILES.length ? ['wear.webp'] : []]) await cp(new URL(file, here), new URL('../' + file, out))
// What there is to know about the game, a page of its own beside it.
await writeFile(new URL('../faq.html', out), (await readFile(new URL('faq.html', here), 'utf8')).replaceAll('"./fonts/', '"./v3/fonts/'))
await writeFile(new URL('index.html', out), `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>BigBlood · Sunvale</title>
<link rel="icon" href="data:,">
<link rel="canonical" href="https://tonyler.github.io/BigBlood/">
<style>body{margin:0;background:#91cfdc}</style>
<script>location.replace('../' + location.search + location.hash)</script>
<noscript><meta http-equiv="refresh" content="0;url=../"></noscript>
</html>
`)
console.log('Built site/v3 and site/index.html')
