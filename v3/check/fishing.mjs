// Gone Fishing with a thumb and with a mouse in a real Chrome, without a referee: cast, wait, wind, and the book on
// screens of all sizes. PICTURES=folder for pictures. Not part of npm test.
import { mkdirSync, writeFileSync } from 'node:fs'
import { end, page, within } from './chrome.mjs'
import { FISH } from '../src/game/fishes.js'
within(6)
const OUT = process.env.PICTURES ?? '/tmp/sunvale-fishing'; mkdirSync(OUT, { recursive: true })
let bad = 0; const t0 = Date.now(), must = (ok, what) => { console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s ${ok ? 'fine  ' : 'BROKEN'} ${what}`); if (!ok) bad++ }
const wait = ms => new Promise(r => setTimeout(r, ms))
// One page on the jetty with a rod in its paw, water before it and the day at its brightest.
const opens = async touch => {
  const p = await page(touch ? 'phone' : 'high'), size = (width, height) => p.ask('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: touch ? 2 : 1, mobile: touch })
  if (touch) { await p.ask('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); await p.ask('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }, { name: 'hover', value: 'none' }] }) }
  await size(...touch ? [740, 340] : [1280, 720])
  await p.until('return!!window.sunvale', 200, 'the page')
  await p.run(`window.s=sunvale;window.$=q=>document.querySelector(q);window.f=s.company.fishing;s.enter('Rex');blind(true);await __step(10)
    const o=s.items.find(o=>o.at.x<-30&&o.at.x>-40&&Math.hypot(o.at.x+35.3,o.at.z-82.5)<0.6);Object.assign(s.walker,{x:o.at.x+0.3,z:o.at.z,foot:o.at.y+0.1,rise:0});await __step(20)
    window.key=(code,on=true)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}));blind(false);key('KeyE');await __step(3);key('KeyE',false);await __step(20);blind(true)
    for(let i=0;i<64&&![0.4,0.6,0.8].every(c=>f.aims(c));i++)s.walker.yaw+=Math.PI/32;f.own.chance=()=>0.3;await __step(10)`)
  const shot = async (n, steps = 2) => { await p.run(`blind(false);await __step(${steps})`); const { data } = await p.ask('Page.captureScreenshot', { format: 'jpeg', quality: 85 }); await p.run('blind(true)'); writeFileSync(`${OUT}/${n}.jpg`, Buffer.from(data, 'base64')) }
  const step = (n = 1) => p.run(`await __step(${n})`), goes = async (ok, ms) => { for (const t = Date.now(); Date.now() - t < ms;) { await step(1); if (await p.run(`return !!(${ok})`)) return true; await wait(20) } return false }
  must(await p.run('return f.may'), `${touch ? 'phone' : 'computer'}: a rod in the paw`)
  return { ...p, size, shot, step, goes }
}
// `on(bool)`: the key, the button or the mouse.
const plays = async (p, name, on) => {
  await p.shot(name + '-1-rod'); await on(true); await p.step(18); must(await p.run('return f.share>0.3'), 'it draws back'); await p.shot(name + '-2-draws'); await on(false); await p.step(3)
  must(await p.run('return f.busy'), 'the line is out'); await p.step(30); await p.shot(name + '-3-waits')
  must(await p.goes('f.bites', 12000), 'a fish bites'); await p.shot(name + '-4-bites'); await on(true); must(await p.goes('f.fight', 1000), 'it is on the hook'); await p.step(5); await p.shot(name + '-5-reels')
  let now = true, t = 0
  while (await p.run('return !!f.fight') && ++t < 900) { const want = await p.run('return !!f.fight&&!f.fight.pulls&&f.fight.tight<0.75'); if (want !== now) await on(now = want); if (await p.run('return !!f.fight?.pulls') && !p.pulled) { p.pulled = true; await p.step(3); await p.shot(name + '-6-pulls') } await p.step(2); await wait(33) }
  if (now) await on(false); must(await p.run('return f.known===1'), 'it is in the book'); await p.step(25); await p.shot(name + '-7-caught')
}
// Whatever is written has to be seen whole.
const fits = async (p, n) => must(!(await p.run(`const r=$('#book').getBoundingClientRect(),out=[];if(r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1)out.push('outside '+[r.left,r.top,r.right,r.bottom].map(Math.round));for(const e of document.querySelectorAll('#book .title,#book .foot,#book header *,#book .facts li'))if(e.scrollWidth>e.clientWidth+1&&e.clientWidth)out.push(e.className+' '+e.textContent);return out.slice(0,5).join('; ')`).then(t => (t && console.log(t), t))), `the book at ${n}`)
try {
  const only = process.env.ONLY?.split(',') ?? ['phone', 'computer', 'fish'], some = Object.fromEntries(FISH.flatMap((f, i) => i % 3 ? [[i, [i, f.cm[1]]]] : []))
  const phone = async () => {
    const p = await opens(true); await p.ask('Page.bringToFront'); await p.ask('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 370, y: 60, id: 1 }] }); await p.ask('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.step(5)
    const mid = await p.run(`const r=$('#use').getBoundingClientRect();if(!r.width)throw Error('no button');return[r.left+r.width/2,r.top+r.height/2]`)
    await plays(p, 'phone', on => p.ask('Input.dispatchTouchEvent', { type: on ? 'touchStart' : 'touchEnd', touchPoints: on ? [{ x: mid[0], y: mid[1], id: 1 }] : [] }))
    for (const [w, h] of [[568, 320], [844, 390], [932, 430], [390, 844], [740, 340]]) { await p.size(w, h); await p.step(4); if (w === 568) await p.shot('phone-568-caught'); await p.run(`f.book=${JSON.stringify(some)};s.book.show('They can hear you being in a hurry.');await __step(3)`); await p.shot(`book-${w}x${h}`); if (w > h) await fits(p, `${w}x${h}`); await p.run('s.book.hide();await __step(2)') }
    must(!p.errors.length, `no errors ${p.errors.slice(0, 2).join(' | ')}`); await p.close()
  }
  const computer = async () => {
    const p = await opens(false); await p.run('key("KeyV");await __step(2);key("KeyV",false);await __step(30)')
    await plays(p, 'computer', on => p.run(`key('KeyF',${on})`))
    await p.run(`f.book=${JSON.stringify(some)};s.book.show();await __step(3)`); await p.shot('book-1280x720'); await fits(p, '1280x720'); await p.run('s.book.hide();await __step(2)')
    must(!p.errors.length, `no errors ${p.errors.slice(0, 2).join(' | ')}`)
    if (!only.includes('fish')) return
    // All of them, one after the other, seen from their side.
    await p.run('key("KeyV");await __step(2);key("KeyV",false);s.walker.pitch=0.1;$("#catch").style.opacity=0;await __step(20)'); await p.size(640, 400); for (let i = 0; i < FISH.length; i++) { await p.run(`f.caught.set(f.id,{n:${i},cm:85,since:f.time-3.3});await __step(1)`); await p.shot(`fish-${String(i).padStart(2, '0')}`, 1) }
  }
  if (only.includes('phone')) await phone()
  if (only.includes('computer') || only.includes('fish')) await computer()
} catch (e) { must(false, e.stack) }
await end(bad ? 1 : 0)
