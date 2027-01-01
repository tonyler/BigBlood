import { mkdirSync, writeFileSync } from 'node:fs'
import { end, page, within } from './chrome.mjs'
within(4)
const OUT = process.env.PICTURES; mkdirSync(OUT, { recursive: true })
const p = await page('phone')
await p.ask('Emulation.setDeviceMetricsOverride', { width: 1120, height: 630, deviceScaleFactor: 1, mobile: false })
const shot = async n => { await p.run('blind(false);await __step(3)'); const { data } = await p.ask('Page.captureScreenshot', { format: 'jpeg', quality: 82 }); await p.run('blind(true)'); writeFileSync(`${OUT}/${n}.jpg`, Buffer.from(data, 'base64')) }
try {
  await p.until('return!!window.sunvale', 120, 'loads')
  await p.run(`window.s=sunvale;s.enter('Rex');blind(true);await __step(20);s.stand(63.5,79.0,0.05,0);await __step(150)`); await shot('shop')
  for (const i of [0, 1, 2]) {
    await p.run(`const m=s.mailing.maps[${i}];await s.stages.want('mail',m);s.arcade.play('mail',m);await __step(60)`); await shot(i + '-start')
    await p.run(`const r=s.mailing.racers[0].kart;s.mailing.kart.pilot=r.pilot;r.pilot=()=>({})`)
    for (let n = 0; n < 9; n++) { await p.run(`await __step(${n ? 150 : 400})`); await shot(i + '-' + n); console.log(i, n, JSON.stringify(await p.run('const k=s.mailing.kart;return{s:k.s|0,h:k.h,got:k.got,load:k.load,far:k.served,c:s.camera?.position?.toArray?.().map(v=>v|0),x:k.x|0,z:k.z|0}'))) }
    for (let n = 0; n < 40 && await p.run(`return s.arcade.phase!=='done'`); n++) await p.run('await __step(60)'); await p.run('await __step(90)'); await shot(i + '-over'); await p.run('s.arcade.leave();await __step(5)')
  }
} catch (e) { console.log('FAILED', e.message) }
console.log('errors', p.errors.join(' | ').slice(0, 600)); await end(0)
