// node check/shop.mjs [folder]: the screen of Fur & Thread by itself, without the valley behind it, on screens of all sizes:
// is everything in sight, are the buttons big enough for a thumb, how much must be scrolled. Nothing needs to be built, and no
// graphics chip is asked for anything. With a folder it leaves pictures there. ONLY=740x340,… for some sizes.
import { createServer } from 'node:http'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { end, page, within } from './chrome.mjs'

const here = fileURLToPath(new URL('..', import.meta.url)), folder = process.argv[2], TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2' }
within(2); if (folder) await mkdir(folder, { recursive: true })
const alone = (await readFile(join(here, 'index.html'), 'utf8')).replace(/<script[^]*<\/script>/, `<script type="importmap">{"imports":{"three":"./node_modules/three/build/three.module.js"}}</script><script type="module">
import { Closet } from './src/closet.js'
const $ = q => document.querySelector(q); $('#name')?.remove(); $('#load')?.remove(); document.body.className = 'dressing'
addEventListener('error', e => console.error(e.message))
window.said = []; window.closet = new Closet($('#closet'), $('#moves'), { wear() {}, close() { said.push('close') }, behind() {}, turns: b => said.push(b) }); closet.open(true)
</script>`)
const server = createServer(async (q, r) => {
  const at = new URL(q.url, 'http://x').pathname
  try { const body = at === '/' ? alone : await readFile(join(here, at)); r.writeHead(200, { 'content-type': TYPES[extname(at) || '.html'] ?? 'application/octet-stream' }).end(body) } catch { r.writeHead(404).end() }
})
await new Promise(done => server.listen(0, '127.0.0.1', done))
const p = await page('phone', '', `http://127.0.0.1:${server.address().port}/`), sizes = [[740, 340], [568, 320], [844, 390], [932, 430], [390, 844], [1280, 720], [1920, 1080]]
// Something is worn everywhere, so every row of colours is there and the last picture of a place must be found.
const WORN = { hair: 'bun', brows: 'bushy', beard: 'beard', cheeks: 'freckles', hat: 'wizard', glasses: 'hearts', neck: 'bow', top: 'jumper', bottom: 'skirt', shoes: 'slippers', back: 'wings', marks: 'plain', coat: 'mint' }
let bad = 0
const must = (ok, what) => { if (!ok) bad++; console.log(ok ? 'fine  ' : 'BROKEN', what) }
await p.until('return !!window.closet', 20, 'the shop')
await p.ask('Emulation.setTouchEmulationEnabled', { enabled: true })
for (const [width, height] of sizes) {
  const name = `${width}x${height}`, touch = Math.min(width, height) < 500
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) continue
  await p.ask('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: touch ? 'coarse' : 'fine' }, { name: 'hover', value: touch ? 'none' : 'hover' }] })
  await p.ask('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: touch ? 2 : 1, mobile: touch })
  const rows = []
  for (const [tab, place] of await p.run(`const { CHOICES, TABS } = await import('./src/character/looks.js'), { placesOf } = await import('./src/closet.js'); return TABS.flatMap(t => placesOf(t).map(k => [t, k]))`)) {
    const o = await p.run(`closet.tab = '${tab}'; closet.at['${tab}'] = '${place}'; closet.set(${JSON.stringify(WORN)}); closet.show(); await new Promise(r => setTimeout(r, 30))
      const laid = innerHeight > innerWidth && ${touch}, box = e => { const r = e.getBoundingClientRect(); return laid ? [r.top, innerWidth - r.right, r.height, r.width] : [r.left, r.top, r.width, r.height] }, [W, H] = laid ? [innerHeight, innerWidth] : [innerWidth, innerHeight], out = [], small = [], cut = []
      const body = document.querySelector('#closet .body'), [, by,, bh] = box(body)
      for (const e of document.querySelectorAll('#closet button, #moves button')) {
        if (!e.getClientRects().length) continue
        const [x, y, w, h] = box(e), word = e.getAttribute('aria-label') ?? e.textContent
        if (e.closest('#moves')) { if (y + h > H + 1) out.push(word); continue }
        if (x < 0 || x + w > W + 1 || y < 0 || !body.contains(e) && y + h > H + 1) out.push(word)
        if (h < 38 || w < (e.matches('.dye') ? 22 : 38)) small.push(word + ' ' + w.toFixed() + 'x' + h.toFixed())
        for (const t of [e, ...e.querySelectorAll('span')]) if (t.scrollWidth > t.clientWidth + 1 && t.clientWidth) cut.push(word)
      }
      const a = box(document.querySelector('#closet')), worn = body.querySelector('[aria-pressed=true]'), at = worn && box(worn)
      return { out, small, cut: [...new Set(cut)], hides: body.scrollHeight - body.clientHeight, room: bh, panel: a[2] / W, worn: !worn || at[1] >= by - 3 && at[1] + at[3] <= by + bh + 3 }`)
    if (o.out.length || o.small.length || o.cut.length || !o.worn) must(false, `${name} ${place}: out of sight ${o.out}; small ${o.small}; cut ${o.cut}; what is worn is ${o.worn ? '' : 'not '}in sight`)
    rows.push(`${place} ${o.hides > 1 ? 'scrolls ' + o.hides : 'fits'} (${o.room.toFixed()})`)
    if (folder && ['coat', 'marks', 'hat', 'eyes', 'hair', 'weight', 'back'].includes(place)) { const { data } = await p.ask('Page.captureScreenshot', { format: 'jpeg', quality: 85 }); await writeFile(join(folder, `${name}-${place}.jpg`), Buffer.from(data, 'base64')) }
  }
  console.log(name, rows.join(', '))
}
// How it behaves.
const o = await p.run(`const $ = q => document.querySelector(q), all = q => [...document.querySelectorAll(q)], tap = (q, word) => all(q).find(b => (b.getAttribute('aria-label') ?? b.textContent) === word).click(), out = {}
  localStorage.clear(); closet.set({}); said.length = 0
  tap('#closet .tabs button', 'Clothes'); tap('#closet .places button', 'Hat'); out.bare = $('#closet .strip').hidden
  tap('#closet .tile', 'Beret'); out.hat = closet.look.hat; out.strip = all('#closet .strip button').length
  tap('#closet .dye', 'Navy'); out.dye = closet.look.hatColour; out.kept = JSON.parse(localStorage['sunvale.look']).hatColour
  tap('#closet .foot button', 'Original look'); out.plain = closet.look.hat; tap('#closet .foot button', 'Undo'); out.undone = closet.look.hat
  tap('#closet .places button', 'Back'); tap('#closet .tabs button', 'Face'); tap('#closet .tabs button', 'Clothes'); out.place = closet.place; tap('#closet .foot button', 'Done'); out.said = said.join(); return out`)
must(JSON.stringify(o) === JSON.stringify({ bare: true, hat: 'beret', strip: 11, dye: 'navy', kept: 'navy', plain: 'none', undone: 'beret', place: 'back', said: '1,0,1,0,1,close' }), 'one can dress: ' + JSON.stringify(o))
// The trial pieces are switched on only in this page. No network, no signing, no wallet.
await p.run(`const { opens, SPECIAL } = await import('./src/character/looks.js'), { Boutique } = await import('./src/boutique.js')
  opens()
  const wallet = '2nr64LAR6QDFq3WaWRoQf5ymgQLxmD5weAVynJLWKDBw'
  const pieces = Object.fromEntries(Object.keys(SPECIAL).map(id => [id, { price: 50000000, most: 50, left: 44, sale: true }]))
  closet.preview = look => window.trying = look
  window.shop = new Boutique(closet, { up: () => true, book: { wallet }, wants: async () => ({ wallet, owns: { dragon: 7 }, known: true, shelf: { known: true, pieces } }) }, () => {}, () => { throw Error('no wallet') })
  closet.open(true); closet.tab = 'Clothes'; closet.at.Clothes = 'back'; closet.set({ back: 'cape' }); closet.show()
  await shop.refresh()`)
for (const [width, height] of sizes) {
  const name = `${width}x${height}`, touch = Math.min(width, height) < 500
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) continue
  await p.ask('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: touch ? 'coarse' : 'fine' }, { name: 'hover', value: touch ? 'none' : 'hover' }] })
  await p.ask('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: touch ? 2 : 1, mobile: touch })
  const shot = async what => { if (folder) { const { data } = await p.ask('Page.captureScreenshot', { format: 'jpeg', quality: 85 }); await writeFile(join(folder, `${name}-${what}.jpg`), Buffer.from(data, 'base64')) } }
  await shot('pieces')
  const o = await p.run(`const pick = key => document.querySelector('#closet [data-pick=back' + key + ']').click()
    const hit = key => shop.root.querySelector('[data-key=' + key + ']').click(), bad = []
    const check = () => {
      for (const b of shop.root.querySelectorAll('button')) {
        const r = b.getBoundingClientRect()
        if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1 || Math.min(r.width, r.height) < 43 || b.scrollWidth > b.clientWidth + 1) bad.push(b.textContent)
      }
      if (closet.tabs.getClientRects().length || shop.root.querySelector('.details').clientHeight < 80) bad.push('room')
    }
    pick('royal'); await shop.refresh(); hit('buy'); check()
    if (!shop.root.textContent.includes('Confirm 0.05 test SOL') || trying.back !== 'royal' || closet.look.back !== 'cape') bad.push('preview')
    hit('back'); if (trying.back !== 'cape') bad.push('restore')
    pick('dragon'); await shop.refresh(); check(); hit('give')
    shop.input.value = 'Ft8LunAaBJ9yvaEGV3Z9fgjCcC4ZwRQVrjPHoeLwbD1z'; shop.input.oninput(); hit('hand'); check()
    if (!shop.root.textContent.includes('Confirm gift') || !shop.root.textContent.includes('No. 7 of 50')) bad.push('gift')
    return bad`)
  must(!o.length, name + ' private preview, buy and gift ' + o.join(', '))
  await shot('gift')
  await p.run(`shop.back(); document.querySelector('#closet [data-pick=backroyal]').click(); await shop.refresh()`); await shot('buy')
  await p.run('shop.back()')
}
must(!p.errors.length, 'no errors ' + p.errors.join(' | ').slice(0, 600))
server.close(); await end(bad ? 1 : 0)
