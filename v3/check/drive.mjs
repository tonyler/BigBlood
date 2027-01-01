// Driving with two thumbs in a real Chrome: every vehicle, real touches, screens of all sizes. PICTURES=folder for pictures.
import { mkdirSync, writeFileSync } from 'node:fs'
import { end, page, within } from './chrome.mjs'
within(4)
const OUT = process.env.PICTURES ?? '/tmp/sunvale-drive'; mkdirSync(OUT, { recursive: true })
let bad = 0; const t0 = Date.now(), must = (ok, what) => { console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s ${ok ? 'fine  ' : 'BROKEN'} ${what}`); if (!ok) bad++ }
const p = await page('pocket'), size = (width, height) => p.ask('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true })
try {
  await p.ask('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); await p.ask('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }, { name: 'hover', value: 'none' }] }); await size(740, 340)
  await p.until('return!!window.sunvale', 120, 'loads')
  await p.run(`window.s=sunvale;window.$=q=>document.querySelector(q);s.enter('Rex');blind(true);window.mid=q=>{const r=$(q).getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]};window.seen=q=>!!$(q).offsetWidth;await __step(20)`)
  const step = (n = 1) => p.run(`await __step(${n})`), touch = async (type, ...points) => { await p.ask('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id })) }); if (type === 'touchMove') await new Promise(y => setTimeout(y, 60)) } // A browser hands moves on with its own frames.
  const shot = async n => { await p.run('blind(false);await __step(3)'); const { data } = await p.ask('Page.captureScreenshot', { format: 'jpeg', quality: 82 }); await p.run('blind(true)'); writeFileSync(`${OUT}/${n}.jpg`, Buffer.from(data, 'base64')) }
  const at = q => p.run(`return mid('${q}')`)
  // Which buttons lie on each other, leave the screen, or come close to a thumb at rest.
  const fits = async n => must(!(await p.run(`const b=[...document.querySelectorAll('nav button,#gear')].filter(e=>e.offsetWidth).map(e=>[e.id,e.getBoundingClientRect()]),out=[];b.forEach(([i,r],k)=>{if(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight)out.push(i+' outside');b.slice(k+1).forEach(([j,o])=>{const dx=Math.abs(r.left+r.right-o.left-o.right)/2,dy=Math.abs(r.top+r.bottom-o.top-o.bottom)/2,w=(r.width+o.width)/2,h=(r.height+o.height)/2;if(dx<w&&dy<h&&Math.hypot(dx,dy)<Math.min(w,h))out.push(i+' on '+j)})});window.lies=out;return out.length`)), `${n}: every button in sight and by itself ${await p.run('return lies.join()')}`)
  const sits = async (kind, put = '') => {
    await p.run(`const w=s.walker,r=s.rides.list.find(r=>!r.spare&&r.kind==='${kind}'||!r.spare&&r.family==='${kind}');window.r=r;if(w.ride)w.ride.car.who[0]=null;w.ride=null;${put};w.x=r.x+1.6;w.z=r.z;w.foot=r.y;s.rides.board(w,r,0);w.ride.way=null;await __step(50)`)
    must(await p.run(`return s.walker.ride?.car===r&&seen('#gas')&&seen('#brake')&&!seen('#jump')&&!seen('#crouch')`), `${kind}: two pedals, and nothing to jump or crouch with`)
  }
  // The road again, standing still: nothing that came before may count.
  const road = 'Object.assign(r,{x:-2,z:76,yaw:Math.PI,y:1.2,vx:0,vz:0,vy:0,spin:0,wheel:0});r.pose()'
  await sits('truck', road)
  for (const [w, h] of [[568, 320], [844, 390], [932, 430], [740, 340]]) { await size(w, h); await step(4); await shot(`truck-${w}x${h}`); await fits(`${w}x${h}`) }
  const far = await p.run(`const d=(a,b)=>{const p=$(a).getBoundingClientRect(),q=$(b).getBoundingClientRect();return Math.hypot(Math.max(0,q.left-p.right,p.left-q.right),Math.max(0,q.top-p.bottom,p.top-q.bottom))};return['#gas','#brake','#use','#stick'].map(b=>Math.round(d('#act',b)))`)
  must(far.every(d => d > 50), `getting out is far from every thumb: ${far} px`)
  const gas = await at('#gas'), brake = await at('#brake'), left = [110, 250]
  await touch('touchStart', [...gas, 1]); await step(45)
  const v = await p.run('return r.speed'); must(v > 4, `the gas drives: ${v.toFixed(1)} m/s`)
  const a = await p.run('return r.yaw'); await touch('touchStart', [...gas, 1], [...left, 2]); await touch('touchMove', [...gas, 1], [left[0] + 52, left[1] - 30, 2]); await step(20)
  const b = await p.run('return r.yaw'); const turned = (b - a + 9.4248) % 6.2832 - 3.1416; must(turned > 0.1, `the left thumb steers, whatever it does up and down: ${turned.toFixed(2)}`); await shot('steers')
  await touch('touchMove', [...gas, 1], [...left, 2]); await step(15)
  // Rolled over to the brake, without letting go.
  await touch('touchMove', [...brake, 1], [...left, 2]); await step(2); must(await p.run(`return $('#brake').classList.contains('down')&&!$('#gas').classList.contains('down')`), 'the thumb rolls from the gas to the brake')
  await step(40); const w = await p.run('return r.speed'); must(w < -1, `it brakes, then goes backwards: ${w.toFixed(1)} m/s`)
  await touch('touchEnd'); await p.run(road); await step(10)
  // The lock: up from the gas and off.
  await touch('touchStart', [...gas, 1]); await touch('touchMove', [gas[0], gas[1] - 90, 1]); await step(2); await shot('lock'); await touch('touchEnd'); await step(60)
  must(await p.run(`return $('#gas').getAttribute('aria-pressed')==='true'&&r.speed>2`), `slid up and let go, the gas stays on: ${(await p.run('return r.speed')).toFixed(1)} m/s`)
  await touch('touchStart', [...left, 2]); await touch('touchMove', [left[0] - 45, left[1], 2]); await step(5); must(await p.run('return s.stick.locked&&r.wheel<-.02'), 'steering leaves it on'); await touch('touchEnd')
  await touch('touchStart', [...brake, 1]); await step(3); must(await p.run('return !s.stick.locked'), 'the brake ends it'); await touch('touchEnd')
  // Looking round leaves the wheel alone.
  await p.run(road); await step(10); await touch('touchStart', [...gas, 1]); await step(20); const y0 = await p.run('return r.yaw'); await touch('touchStart', [...gas, 1], [480, 90, 3]); for (let i = 1; i < 8; i++) { await touch('touchMove', [...gas, 1], [480 + i * 12, 90, 3]); await step(2) }
  const [y1, view] = await p.run('return[r.yaw,s.walker.yaw]'); must(Math.abs(y1 - y0) < 0.1 && Math.abs(view - y1) > 0.15, `looking round does not steer: view ${(view - y1).toFixed(2)}, car ${(y1 - y0).toFixed(3)}`); await touch('touchEnd')
  // A hundred hasty touches round the pedals never throw anybody out.
  let seed = 5; const any = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let i = 0; i < 60; i++) { const q = i % 3 ? [gas, brake][i % 2] : await at('#use'); await touch('touchStart', [Math.min(736, q[0] + (any() - 0.5) * 90), Math.min(336, q[1] + (any() - 0.5) * 90), 1]); await step(1); await touch('touchEnd') }
  must(await p.run('return s.walker.ride?.car===r&&!s.walker.ride.way'), 'sixty hasty touches round the pedals, and still on the seat')
  await p.run('r.vx=r.vz=0;await __step(20)'); await touch('touchStart', [...await at('#act'), 1]); await touch('touchEnd'); await step(90); must(await p.run('return !s.walker.ride'), 'one touch on Get out, and one is out')
  must(await p.run(`return seen('#jump')&&!seen('#gas')&&!seen('#brake')&&!document.body.classList.contains('leaving')`), 'on foot the old buttons are back')
  for (const kind of ['buggy', 'boat']) { await sits(kind); await shot(kind); await fits(kind) }
  await sits('plane', `Object.assign(r,{x:0,z:300,y:90,yaw:0});r.pose();r.flying=true;r.s=14;r.power=.5`); await fits('plane')
  await touch('touchStart', [...left, 2]); await touch('touchMove', [left[0] + 30, left[1] - 50, 2]); await step(40); const [ph, py] = await p.run('return[s.walker.pitch,s.walker.yaw]'); must(ph > 0.25 && Math.abs(py) > 0.2, `in a plane the left thumb climbs and turns: ${ph.toFixed(2)} ${py.toFixed(2)}`); await shot('plane'); await touch('touchEnd'); await step(60); must(await p.run('return Math.abs(s.walker.pitch)<.1&&s.walker.ride?.car===r'), 'let go, it levels out')
  // In the games.
  await p.run(`s.walker.ride.car.who[0]=null;s.walker.ride=null;await __step(3);const m=s.arcade.games.race.maps.filter(m=>m.wild)[0];await s.stages.want('race',m);s.arcade.play('race',m);for(let i=0;i<40&&!(s.arcade.game?.kart?.u>8);i++)await __step(15)`)
  await shot('kart'); await fits('kart'); must(await p.run(`return seen('#brake')&&seen('#jump')&&!seen('#gas')&&document.body.classList.contains('karting')`), 'a kart: drift and brake')
  const k = () => p.run('return s.arcade.game.kart.u'), u = await k(); await touch('touchStart', [...await at('#brake'), 1]); await step(40); const n = await k(); must(n < u - 4, `it brakes: ${u.toFixed(1)} to ${n.toFixed(1)}`); await touch('touchEnd')
  await p.run(`await s.stages.want('fetch',s.fetch.maps[0]);s.arcade.play('fetch',s.fetch.maps[0]);await __step(40)`); await shot('fetch'); await fits('fetch')
  const wheels = await p.run(`const m=s.fetch.maps.find(m=>m.buggies);if(!m)return'';await s.stages.want('fetch',m);s.arcade.play('fetch',m);await __step(60);return m.name`)
  if (wheels) { await shot('fetch-wheels'); await fits(`fetch on wheels, ${wheels}`) }
  // A mail plane: the thumb climbs and turns, and the big button lets go of a parcel.
  await p.run(`const m=s.mailing.maps[0];await s.stages.want('mail',m);s.arcade.play('mail',m);for(let i=0;i<60&&!(s.mailing.kart.h>2);i++)await __step(15)`); await fits('mail')
  must(await p.run(`return seen('#jump')&&!seen('#brake')&&!seen('#gas')&&!seen('#use')&&!$('#jump').classList.contains('waits')`), 'a mail plane: one big button, and no pedals')
  const fly = () => p.run('const k=s.mailing.kart;return[k.high,k.off,k.load]'), f0 = await fly(); await touch('touchStart', [...left, 2]); await touch('touchMove', [left[0] + 40, left[1] - 50, 2]); await step(30); const f1 = await fly(); must(f1[0] > f0[0] + 1 && f1[1] > 0.1, `the left thumb climbs and turns: ${f0.map(v => v.toFixed(1))} to ${f1.map(v => v.toFixed(1))}`); await touch('touchEnd')
  await touch('touchStart', [...await at('#jump'), 1]); await step(3); await shot('mail'); await touch('touchEnd'); const f2 = await fly(); must(f2[2] === f0[2] - 1, 'one touch, one parcel')
  // A phone held upright lies on its side, and everything works there too.
  await p.run(`s.arcade.leave?.();await __step(20);s.walker.ride=null`); await size(390, 844); await step(5)
  await sits('buggy'); await shot('upright'); const g = await at('#gas'); await touch('touchStart', [...g, 1]); await touch('touchMove', [g[0] + 90, g[1], 1]); await step(2); await touch('touchEnd'); await step(5); must(await p.run('return s.stick.locked'), 'upright phone: the lock is up from the gas there as well')
  must(!p.errors.length, 'no errors ' + p.errors.join(' | '))
} catch (e) { console.error(e.message, p.errors.join(' | ')); bad++ }
console.log(bad ? `${bad} BROKEN` : 'All fine.'); await end(bad ? 1 : 0)
