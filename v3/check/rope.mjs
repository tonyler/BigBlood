// node check/rope.mjs: two whole games in a real Chrome and a referee. One throws a rope past a wall and over it, walks
// round the corner, and the other takes the far end between its teeth. PICTURES=folder (it has to be there) for pictures.
import { writeFileSync } from 'node:fs'
process.env.FLAGS = '--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=IntensiveWakeUpThrottling ' + (process.env.FLAGS ?? '')
const { hand } = await import('../server/copy.js'), { serve } = await import('../server/serve.js'), { page, end, within } = await import('./chrome.mjs')
const { ground } = await import('../src/world/terrain.js'), { rope } = await import('../tests/lines.js')
within(6)
const begun = Date.now(), wait = ms => new Promise(r => setTimeout(r, ms)), say = (...a) => console.log(`${((Date.now() - begun) / 1000).toFixed(0).padStart(4)}s`, ...a)
let bad = 0; const must = (ok, what) => { say(ok ? 'fine:  ' : 'BROKEN:', what); if (!ok) bad++ }
const until = async (ok, ms = 12000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(100)) if (await ok()) return true; return false }
// The hedge by the market: 3.4 m wide, 1.5 m high.
const HEDGE = [49.2, 91.87, 52.6, 92.13], [west, north, east, south] = HEDGE, HIGH = 2.55
try {
  const place = await serve({ port: +(process.env.PORT ?? 0), most: 4, slow: true, hand }), judge = place.judges[0]
  const comes = async name => {
    const p = await page('low', '', `http://127.0.0.1:${place.port}/`)
    await p.until('return!!window.sunvale', 330, 'the page'); await p.ask('Emulation.setFocusEmulationEnabled', { enabled: true }); await p.ask('Emulation.setDeviceMetricsOverride', { width: 1000, height: 560, deviceScaleFactor: 1, mobile: false })
    await p.run(`window.s=sunvale;window.w=s.walker;await __step(3);const f=document.querySelector('#name');f.querySelector('input').value='${name}';f.requestSubmit();await __step(3);blind(true);let t=performance.now();setInterval(()=>{const n=performance.now();if(window.stays||n-t<12)return;__now(Math.min(100,n-t));t=n},8)
      window.key=(code,on=true)=>dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}));window.tap=async code=>{key(code);await new Promise(r=>setTimeout(r,120));key(code,false)}
      window.button=(q,type)=>document.querySelector(q).dispatchEvent(new PointerEvent(type,{pointerId:1,bubbles:false}));window.line=()=>s.hand.held?.line;window.looks=(x,z,up=0)=>{w.yaw=Math.atan2(x-w.x,w.z-z);w.pitch=up}`)
    p.dog = () => [...judge.players.values()].find(o => o.name === name)
    if (!await until(() => p.dog(), 20000)) throw Error(name + ' does not get in')
    p.shot = async what => { if (!process.env.PICTURES) return; await p.run('window.stays=true;blind(false);await __step(1)'); const { data } = await p.ask('Page.captureScreenshot', { format: 'jpeg', quality: 85 }); await p.run('blind(true);window.stays=false'); writeFileSync(`${process.env.PICTURES}/${name}-${what}.jpg`, Buffer.from(data, 'base64')) }
    p.puts = (x, z, foot = ground(x, z, 3)) => { const d = p.dog(), at = { x, z, foot }; Object.assign(d.w, at); Object.assign(d.place, at); judge.fix(d, '', 0) }
    return p
  }
  const a = await comes('Rex'); await a.run('window.stays=true'); const b = await comes('Ada'); await a.run('window.stays=false')
  must(await until(async () => await a.run('return s.company.friends.length===1') && await b.run('return s.company.friends.length===1')), 'they are together')
  // The bends of the cord, and how many places of the line that is drawn lie in the hedge. `its`, `by`: the cord and who holds it, on page p.
  const inside = async (p, its = 'line()', by = 'w') => {
    const [bends, path] = await p.run(`const l=${its},o=${by},v=a=>[a.x,a.y,a.z];return[l.bends.map(v),l.path(l.end.at.clone().set(o.x,o.foot+.6,o.z)).map(v)]`)
    const wrong = path.filter(([x, y, z]) => x > west + 0.06 && x < east - 0.06 && z > north + 0.06 && z < south - 0.06 && y < HIGH - 0.06).length
    return { n: bends.length, wrong, where: `${bends.length} bends ${bends.map(b => b.map(v => v.toFixed(1)).join()).join(' | ')}, ${wrong} of ${path.length} places in the hedge`, top: Math.max(0, ...bends.map(b => b[1])) }
  }
  const i = rope(61.1, 101.9), { at } = judge.item(i)
  a.puts(at.x + 0.6, at.z + 0.6); await wait(800)
  for (const up of [0.2, 0, -0.2, -0.4, -0.6, -0.8]) if (!await a.run(`return s.hand.near===s.items[${i}]`)) { await a.run(`looks(${at.x},${at.z},${up})`); await wait(300) }
  const near = await a.run(`const o=s.items[${i}];return[s.hand.near?.kind,o?.kind,o?.state,o&&[o.at.x,o.at.y,o.at.z].map(v=>+v.toFixed(2)),[w.x,w.foot,w.z].map(v=>+v.toFixed(2)),s.hand.held?.kind]`)
  await a.run('await tap("KeyE")'); must(await until(() => a.run('return !!line()')), `Rex has a rope, ${JSON.stringify(near)}`)
  const throws = async (x, z, up, t) => { await a.run(`looks(${x},${z},${up});button('#throw','pointerdown')`); await wait(t); await a.run("button('#throw','pointerup')"); await wait(1800) }
  // Past the corner, then round it.
  a.puts(east + 0.7, south + 2.2); await wait(600); await throws(east + 0.7, north - 6, 0.12, 900)
  must(await a.run('return line().out&&!line().hook'), 'the rope lies there'); say('its end:', await a.run('const e=line().end.at;return[e.x.toFixed(2),e.y.toFixed(2),e.z.toFixed(2)].join()'), (await inside(a)).where); await a.shot('1-thrown')
  await a.run('looks(40,w.z);key("KeyW")'); await until(() => a.run(`return w.x<${west + 0.9}`), 6000); await a.run('key("KeyW",false)'); await wait(700)
  const c = await inside(a); must(c.n > 0 && !c.wrong, `it goes round the corner: ${c.where}`); await a.run(`looks(${east},${north},-0.25)`); await wait(300); await a.shot('2-corner')
  const e = await a.run('const e=line().end.at;return[e.x,e.z]'); b.puts(e[0] + 0.7, e[1] - 0.5); await wait(900)
  await b.run(`looks(${east},${south},-0.2)`); await wait(300); const d = await inside(b, 's.company.friends[0].line', 's.company.friends[0]'); must(d.n > 0 && !d.wrong, `Ada sees it the same way: ${d.where}`); say('the button says:', await b.run("return document.querySelector('#act').getAttribute('aria-label')")); await b.run("s.device.use('touch')"); await wait(300); await b.shot('3-end'); await b.run("s.device.use('keys')")
  must(await b.run('return !!s.company.ropes.near'), 'Ada can take the end'); await b.run('await tap("KeyE")')
  must(await until(() => a.dog().cord?.to === b.dog().id), 'the referee has Ada at the other end'); await wait(600)
  must(await a.run('return !!line().to') && await b.run('return !!s.company.ropes.bitten'), 'both pages know'); await b.shot('4-bitten'); await a.shot('4-bitten')
  // Ada walks off until the rope is at its end.
  await b.run(`looks(${east + 4},${north - 30});key("KeyW")`); await wait(4500); await b.run('key("KeyW",false)'); await wait(600)
  const far = () => Math.hypot(a.dog().w.x - b.dog().w.x, a.dog().w.z - b.dog().w.z), was = far(); must(was < 9.5 && was > 4, `no farther than the rope is long: ${was.toFixed(1)} m`); must(!!a.dog().cord?.to, 'and it holds')
  await b.run(`looks(${east},${south},-0.15)`); await wait(300); await b.shot('5-tight')
  await a.run('key("KeyF")'); await wait(1800); await a.run('key("KeyF",false)'); await wait(600); must(far() < was - 0.8, `Rex pulls Ada along: ${was.toFixed(1)} then ${far().toFixed(1)} m`)
  for (const p of [a, b]) { const [x, foot, z] = await p.run('return[w.x,w.foot,w.z]'), d = p.dog(); must(Math.hypot(d.w.x - x, d.w.foot - foot, d.w.z - z) < 0.1, `page and referee agree about ${d.name}, put right ${d.fixed} times, refused ${JSON.stringify(d.refused)}`) }
  await b.run('await tap("KeyE")'); must(await until(() => !a.dog().cord?.to), 'Ada lets go')
  await a.run('await tap("KeyE")'); await wait(900)
  // Over the hedge.
  if (await a.run('return !!line()?.out')) { await a.run('key("KeyF")'); await until(() => a.run('return !line().out')); await a.run('key("KeyF",false)') }
  a.puts((west + east) / 2, south + 1.6); await wait(700); await throws((west + east) / 2, north - 6, 0.5, 900)
  const over = await a.run('const e=line().end.at;return[e.x,e.y,e.z]'), o = await inside(a); must(over[2] < north && o.n > 0 && o.top > HIGH && !o.wrong, `over the hedge it lies on top: ${o.where}, its end at ${over.map(v => v.toFixed(1))}`)
  await a.run('w.yaw+=0.35;w.pitch=-0.1'); await wait(300); await a.shot('6-over'); b.puts(east + 1.5, north - 2.5); await wait(700); await b.run(`looks(${(west + east) / 2},${north},-0.1)`); await wait(300); await b.shot('6-over')
  must(!a.errors.length && !b.errors.length, `no errors ${[...a.errors, ...b.errors].slice(0, 2)}`)
} catch (e) { must(false, e.stack) }
say(bad ? `${bad} broken` : 'All fine'); end(bad ? 1 : 0)
