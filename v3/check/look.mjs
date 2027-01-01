// PICTURES=folder node check/look.mjs place=x,z[,from[,far[,high[,floor]]]] …: pictures of places in the valley, in a real Chrome.
// `from`: where the camera stands, in degrees clockwise from north; `far`, `high`: metres from it and above it; `floor`:
// how high it is there, where the ground does not say it (also down in a cave). PLAY='race Howlhorn Drop': while that is played. Not part of npm test.
import { writeFile } from 'node:fs/promises'
import { page, end, within } from './chrome.mjs'
import { ground } from '../src/world/terrain.js'
within(6)
const folder = process.env.PICTURES ?? '.', { sin, cos, atan2, hypot, PI } = Math
try {
  const p = await page(process.env.QUALITY ?? 'high')
  await p.ask('Emulation.setDeviceMetricsOverride', { width: 960, height: 600, deviceScaleFactor: 1, mobile: false })
  await p.until('return!!window.sunvale', 200, 'the page')
  await p.run(`window.s=sunvale;blind(true);await __step(3);const f=document.querySelector('#name');f.querySelector('input').value='Rex';f.requestSubmit();await __step(5)
    window.seen=null;const was=s.watch.jolt;s.watch.jolt=function(...a){was.apply(this,a);if(seen)Object.assign(this,seen,{over:1,roll:0})};const c=document.createElement('style');c.textContent='body>*:not(canvas):not(:has(canvas)){visibility:hidden!important}';document.head.append(c)`)
  if (process.env.PLAY) { const [, kind, map] = /^(\w+) (.+)$/.exec(process.env.PLAY); await p.run(`const m=s.arcade.games['${kind}'].maps.find(m=>m.name==='${map}');s.arcade.play('${kind}',m);await __step(40)`) }
  for (const a of process.argv.slice(2)) {
    const [name, at] = a.split('='), [x, z, from = 180, far = 9, high = 3, floor = ground(x, z)] = at.split(',').map(Number), t = from * PI / 180
    const ex = x + sin(t) * far, ez = z - cos(t) * far, over = floor < ground(x, z) - 6 ? () => floor : ground, eye = Math.max(floor + high, over(ex, ez) + 0.5), back = far + 3, bx = x + sin(t) * back, bz = z - cos(t) * back
    const seen = { x: ex, z: ez, eye, yaw: atan2(x - ex, ez - z), pitch: atan2(floor + 0.8 - eye, hypot(ex - x, ez - z)) }
    await p.run(`blind(true);if(!${!!process.env.PLAY})Object.assign(s.walker,{x:${bx},z:${bz},foot:${Math.max(over(bx, bz), floor)},rise:0});window.seen=${JSON.stringify(seen)};for(let i=0;i<40;i++)await __step(1);await new Promise(r=>setTimeout(r,400));await __step(20)`)
    if (over !== ground) await p.until('await __step(2);return s.view.under.done', 200, 'Carving the caves')
    await p.run('blind(false);await __step(3)')
    const { data } = await p.ask('Page.captureScreenshot', { format: 'jpeg', quality: 85 }); await writeFile(`${folder}/${name}.jpg`, Buffer.from(data, 'base64')); console.log(name)
  }
  if (p.errors.length) console.log('errors:', p.errors.slice(0, 3))
  await end(p.errors.length ? 1 : 0)
} catch (e) { console.error(e.stack); await end(1) }
