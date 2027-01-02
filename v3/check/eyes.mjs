// The whole game out of the dog's own eyes, in a real Chrome: on foot, in every kind of ride, in every game with one, falling and
// under a parachute. Checks that the dog itself never stands in its own picture. PICTURES=folder for pictures.
import { mkdirSync, writeFileSync } from 'node:fs'
import { end, page, within } from './chrome.mjs'
within(4)
const OUT = process.env.PICTURES ?? '/tmp/sunvale-eyes'; mkdirSync(OUT, { recursive: true })
let bad = 0; const t0 = Date.now(), must = (ok, what) => { console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s ${ok ? 'fine  ' : 'BROKEN'} ${what}`); if (!ok) bad++ }
const only = process.argv[2]?.split(','), p = await page('full')
try {
  await p.ask('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false })
  await p.until('return!!window.sunvale', 120, 'loads')
  await p.run(`window.s=sunvale;s.enter('Rex');blind(true);window.out=()=>{const w=s.walker;if(w.ride?.car)w.ride.car.who[w.ride.seat]=null;w.ride=null;w.tumble=w.dive=null};window.tap=(code,on)=>window[on?'onkeydown':'onkeyup']({code,repeat:false,target:document.body,preventDefault(){}});await __step(30)`)
  const sees = async (n, go = '') => {
    if (only && !only.some(o => n.startsWith(o))) return
    try {
      await p.run(`${go};blind(false);await __step(3)`)
      const own = await p.run(`return!s.watch.shown`), { data } = await p.ask('Page.captureScreenshot', { format: 'jpeg', quality: 80 })
      writeFileSync(`${OUT}/eyes-${n}.jpg`, Buffer.from(data, 'base64')); await p.run('blind(true)'); must(own, n)
    } catch (e) { must(false, `${n}: ${e.message.slice(0, 200)}`); await p.run('blind(true)').catch(() => {}) }
  }
  await sees('foot')
  // The keys of before do nothing any more, and nothing offers them.
  await p.run(`tap('KeyV',true);tap('KeyV',false);await __step(40)`); await sees('foot-v')
  must(await p.run(`return !/behind|outside view/i.test(document.body.textContent)`), 'nothing speaks of a view from behind')
  const kinds = await p.run(`return[...new Set(s.rides.list.filter(r=>!r.spare).map(r=>r.kind??r.family))]`); console.log(kinds.join(' '))
  for (const k of kinds) await sees(`ride-${k}`, `out();const w=s.walker,r=s.rides.list.find(r=>!r.spare&&(r.kind??r.family)==='${k}');w.x=r.x+1.6;w.z=r.z;w.foot=r.y;s.rides.board(w,r,0);w.ride.way=null;await __step(50);w.yaw=r.yaw;w.pitch=0`)
  await sees('plane-up', `const r=s.rides.list.find(r=>r.family==='plane'),w=s.walker;out();w.x=r.x+1.6;w.z=r.z;w.foot=r.y;s.rides.board(w,r,0);w.ride.way=null;await __step(30);r.y+=60;r.vx=Math.sin(r.yaw)*22;r.vz=-Math.cos(r.yaw)*22;r.pose?.();tap('KeyW',true);await __step(20);tap('KeyW',false)`)
  await sees('plane-far', `await __step(60)`)
  await sees('jet-sails', `out();const w=s.walker,r=s.rides.list.find(r=>r.kind==='jet');w.x=r.x+1.6;w.z=r.z;w.foot=r.y;s.rides.board(w,r,0);w.ride.way=null;await __step(20);w.yaw=r.yaw;tap('KeyW',true);await __step(90);tap('KeyW',false)`)
  await p.run('out();s.stand(0,80);await __step(5)')
  for (const [k, at] of [['race', 40], ['sled', 40], ['mail', 40], ['fetch', 40], ['parkour', 20], ['paint', 20]]) {
    if (!await p.run(`return!!s.arcade.games['${k}']`)) { console.log(`no ${k}`); continue }
    await sees(`game-${k}`, `const g=s.arcade.games['${k}'],m=${k === 'fetch' ? 'g.maps.find(m=>m.buggies)??' : ''}g.maps[0];await s.stages.want('${k}',m);s.arcade.play('${k}',m);await __step(30);tap('KeyW',true);for(let i=0;i<20;i++)await __step(${at > 20 ? 15 : 10});tap('KeyW',false)`)
    if (k === 'mail') for (const i of [1, 2, 3, 4]) await sees(`game-mail-${i}`, `tap('${i % 2 ? 'KeyS' : 'KeyW'}',true);await __step(40);tap('KeyS',false);tap('KeyW',false);await __step(50)`)
    if (k === 'race') await sees('game-race-2', `tap('KeyW',true);await __step(120);tap('KeyW',false)`)
    await p.run('s.arcade.leave();await __step(5)')
  }
  await sees('tumble', `out();const w=s.walker;w.foot+=9;w.y=w.foot;w.rise=0;await __step(75)`)
  await sees('landed', `await __step(25)`)
  await sees('falling', `out();const w=s.walker;s.stand(20,120);w.foot+=160;await __step(90)`)
  await sees('chute', `const w=s.walker;w.chute=true;w.dive?.open('chute',w);await __step(70)`)
  must(!p.errors.length, `no errors ${p.errors.slice(0, 3).join(' | ')}`)
} catch (e) { must(false, e.stack) }
await end(bad ? 1 : 0)
