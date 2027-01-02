// node check/dress.mjs folder [sheet,…] [list.mjs]: pictures of what a Huahua can wear, from all sides, in motion, fat and
// thin and with every hair and ear; for whoever draws something new and has to look at it. Nothing needs to be built for it.
// node check/dress.mjs tiles: makes wear.webp, the pictures on the shop's buttons, and src/tiles.js, which says what is where.
// One sheet for each new kind of piece; `list.mjs` gives sheets of one's own: { name: { code, cols, size } }, see below.
import { createServer } from 'node:http'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { CHOICES, SPECIAL } from '../src/character/looks.js'
import { end, page, within } from './chrome.mjs'

const here = fileURLToPath(new URL('.', import.meta.url)), [, , folder, only, list] = process.argv, TYPES = { '.html': 'text/html', '.js': 'text/javascript' }
if (!folder) { console.error('Where shall the pictures go? node check/dress.mjs folder'); await end(1) }
within(8); if (folder !== 'tiles') await mkdir(folder, { recursive: true })
const server = createServer(async (q, r) => {
  const { pathname: at } = new URL(q.url, 'http://x')
  try { const body = await readFile(at === '/' ? join(here, 'dress.html') : join(here, '../..', at)); r.writeHead(200, { 'content-type': TYPES[extname(at) || '.html'] ?? 'application/octet-stream' }).end(body) } catch { r.writeHead(404).end(); if (at !== '/favicon.ico') console.log('There is no', at) }
})
await new Promise(done => server.listen(0, '127.0.0.1', done))

const sheets = {}
for (const key of ['hat', 'glasses', 'neck', 'top', 'bottom', 'shoes', 'back']) for (const word of Object.keys(CHOICES[key]?.options ?? {}).filter(w => w !== 'none')) {
  const on = `${key}:'${word}'`
  sheets[`${key}-${word}`] = { cols: 7, size: 0.6, code: `frame(${key === 'hat' ? '{ high: 0.70, dist: 3.1 }' : '{}'})
    wear({${on}}); for (const t of [0, .7, 1.57, 2.4, 3.14, 4.7]) snap('${word} ' + t, t, { steps: 30 }); snap('far', .5, { level: 2, steps: 5 })
    wear({${on},weight:1,ears:'floppy'}); for (const t of [0, 1.57, 2.6]) snap('round', t, { steps: 30 })
    wear({${on},weight:-1,ears:'half',top:${key === 'top' ? `'${word}'` : "'hoodie'"}}); for (const t of [.6, 2.6]) snap('slim', t, { steps: 30 })
    wear({${on},hair:'long'}); for (const t of [.5, 2.6]) snap('long hair', t, { steps: 30 })
    wear({${on},hair:'curls',bottom:${key === 'bottom' ? `'${word}'` : "'skirt'"}}); snap('runs', 1.57, { steps: 70, doing: 'run' }); snap('runs', 2.6, { steps: 20, doing: 'run' })
    wear({${on},hair:'mohawk'}); snap('sits', .8, { steps: 60, doing: { sit: 1, spot: true } }); snap('jumps', 2.4, { steps: 34, doing: 'jump', high: 0.95, dist: 3.4 })
    wear({${on},hair:'quiff'}, 'pack'); snap('packed', 2.6, { steps: 60, doing: { pack: 'pack' } }); wear({${on},hair:'bun'}); snap('bun', .7); snap('above', 2.6, { rise: .7 })` }
}
Object.assign(sheets, list && (await import(pathToFileURL(resolve(list)))).default)
const p = await page('phone', '', `http://127.0.0.1:${server.address().port}/`)
await p.until('return window.ready', 20, 'The dog')
if (folder === 'tiles') {
  // For each place: turned how far, looked at how high, from how far, and how much from above.
  const SIDE = 132, WIDE = 12, EYES = {
    marks: [0.45, 0.60, 2.35], hair: [0.5, 0.94, 1.45], eyes: [0, 0.85, 1.05], ears: [0, 0.97, 1.4], brows: [0, 0.89, 1.05], mouth: [0.3, 0.76, 0.9], beard: [0.3, 0.75, 1.0], cheeks: [0.45, 0.78, 0.8],
    hat: [0.5, 1.02, 1.5], glasses: [0.3, 0.86, 1.15], neck: [0.3, 0.62, 1.0], top: [0.4, 0.48, 1.2], bottom: [0.5, 0.27, 1.0], shoes: [0.55, 0.11, 0.8, 0.4], back: [2.75, 0.52, 1.5]
  }
  const all = Object.entries(CHOICES).flatMap(([key, c]) => Object.keys(c.options ?? {}).filter(word => word !== 'none' && !Object.hasOwn(SPECIAL, word)).map(word => [key, word]))
  const data = await p.run(`return tiles(${JSON.stringify(all.map(([key, word]) => [{ [key]: word }, ...EYES[key]]))}, ${WIDE}, ${SIDE})`), file = Buffer.from(data.split(',')[1], 'base64')
  await writeFile(join(here, '../wear.webp'), file)
  await writeFile(join(here, '../src/tiles.js'), `// What is on wear.webp, the pictures on the shop's buttons: so many in a row, and in this order. Written by \`node check/dress.mjs tiles\`.\nexport const WIDE = ${WIDE}\nexport const TILES = [\n${Object.keys(EYES).map(key => '  ' + all.filter(a => a[0] === key).map(a => `'${a.join(':')}'`).join(', ')).join(',\n')}\n]\n`)
  console.log(`wear.webp: ${all.length} pictures, ${(file.length / 1024).toFixed()} KB`, p.errors.join(' | ').slice(0, 800))
  server.close(); await end(p.errors.length ? 1 : 0)
}
for (const [name, { code, cols = 5, size = 0.7 }] of Object.entries(sheets)) {
  if (only && !only.split(',').some(o => name.startsWith(o))) continue
  try {
    const said = await p.run(code)
    await writeFile(join(folder, name + '.jpg'), Buffer.from((await p.run(`return sheet(${cols},${size})`)).split(',')[1], 'base64'))
    console.log(name, said === undefined ? '' : JSON.stringify(said))
  } catch (e) { console.log(name, 'FAILED', String(e.message).slice(0, 600)) }
}
if (p.errors.length) console.log([...new Set(p.errors)].join('\n').slice(0, 2000))
server.close(); await end(p.errors.length ? 1 : 0)
