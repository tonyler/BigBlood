// node check/mirror.mjs folder: a player before the mirror in Fur & Thread, in the whole valley: pictures of the dog and of the
// screen, for every place of the dog, on screens of all sizes. ONLY=740x340,… for some. Build first. See shop.mjs for the buttons.
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { end, page, within } from './chrome.mjs'
const folder = process.argv[2] ?? '/tmp/sunvale-mirror'; within(8); await mkdir(folder, { recursive: true })
const SIZES = { '740x340': ['hat', 'back', 'shoes', 'weight'], '568x320': ['hat', 'back'], '844x390': ['hat', 'coat', 'eyes', 'neck', 'top', 'back'], '932x430': ['hat', 'bottom'], '390x844': ['glasses', 'back'], '1280x720': ['coat', 'hat', 'back', 'shoes', 'top'], '1920x1080': ['hair', 'back'] }
const WORN = { hair: 'curls', hat: 'daisies', glasses: 'hearts', neck: 'bow', top: 'flowery', bottom: 'shorts', shoes: 'sneakers', back: 'wings', backColour: 'cream' }
let bad = 0
const must = (ok, what) => { if (!ok) bad++; console.log(ok ? 'fine  ' : 'BROKEN', what) }, p = await page('high')
await p.until('return !!window.sunvale', 200, 'the valley')
await p.run(`localStorage.clear(); window.s = sunvale; window.w = s.walker; await __step(70); document.querySelector('#name input').value = 'Rex'; document.querySelector('#name').requestSubmit(); await __step(40); document.body.classList.remove('making', 'loading')
  const [x, y, z] = s.spots.uses.find(u => u.does === 'closet').at; window.at = [x, y, z]
  for (const [a, b] of [[.9, 0], [-.9, 0], [0, .9], [0, -.9]]) { s.stand(x + a, z + b, Math.atan2(-a, b), -.1, y + .3); await __step(12)
    for (const t of ['keydown', 'keyup']) { dispatchEvent(new KeyboardEvent(t, { code: 'KeyE', bubbles: true })); await __step(4) } if (s.watch.dressing) break }`)
must(await p.run('return s.watch.dressing && !document.querySelector("#closet").hidden'), 'the mirror opens the shop')
await p.run(`s.closet.set(${JSON.stringify(WORN)}); await __step(30)`)
for (const [size, places] of Object.entries(SIZES)) {
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(size)) continue
  const [width, height] = size.split('x').map(Number), touch = Math.min(width, height) < 500
  await p.ask('Emulation.setTouchEmulationEnabled', { enabled: touch }); await p.ask('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: touch ? 'coarse' : 'fine' }, { name: 'hover', value: touch ? 'none' : 'hover' }] })
  await p.ask('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: touch ? 2 : 1, mobile: touch })
  for (const place of places) {
    await p.run(`const { CHOICES } = await import('./v3/src/character/looks.js'); s.closet.tab = CHOICES['${place}'].tab; s.closet.at[s.closet.tab] = '${place}'; s.closet.show(); await __step(70)`)
    await writeFile(join(folder, `${size}-${place}.jpg`), Buffer.from((await p.ask('Page.captureScreenshot', { format: 'jpeg', quality: 84 })).data, 'base64'))
  }
}
must(!p.errors.length, 'no errors ' + p.errors.join(' | ').slice(0, 500)); await end(bad ? 1 : 0)
