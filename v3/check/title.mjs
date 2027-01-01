// The title in a real Chrome: every way through it, and that all of it is in sight on screens of all sizes. PICTURES=folder for pictures.
import { createServer } from 'node:http'; import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'; import { extname } from 'node:path'
const OUT = process.env.PICTURES ?? '/tmp/sunvale-title'; mkdirSync(OUT, { recursive: true })
const { page, end, within } = await import(process.cwd() + '/check/chrome.mjs'); within(4)
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' }
const s = createServer((q, r) => { let u = q.url.split('?')[0]; if (u.endsWith('/')) u += 'index.html'; try { const b = readFileSync('../site' + u); r.writeHead(200, { 'content-type': T[extname(u)] ?? 'application/octet-stream' }).end(b) } catch { r.writeHead(404).end() } }); await new Promise(y => s.listen(0, '127.0.0.1', y))
const home = `http://127.0.0.1:${s.address().port}/`; let bad = 0; const t0 = Date.now()
const must = (ok, what) => { console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s ${ok ? 'fine  ' : 'BROKEN'} ${what}`); if (!ok) bad++ }
const does = async (kind, sizes, named) => {
  const p = await page(kind, '', home), touch = kind === 'pocket' || kind === 'phone'
  if (!named) { await p.run('localStorage.clear()'); await p.ask('Page.reload') } // Nobody has been here yet.
  const shot = async n => { await p.run('await __step(3)'); const { data } = await p.ask('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); writeFileSync(`${OUT}/${kind}-${n}.jpg`, Buffer.from(data, 'base64')) }
  const size = ([width, height]) => p.ask('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: touch ? 2 : 1, mobile: touch })
  await size(sizes[0]); await new Promise(y => setTimeout(y, 1200)); const l = await p.ask('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); writeFileSync(`${OUT}/${kind}-load.jpg`, Buffer.from(l.data, 'base64'))
  await p.until('return!!window.sunvale', 120, 'loads'); await p.run(`window.s=sunvale;window.key=c=>{for(const t of ['keydown','keyup'])(document.activeElement??document.body).dispatchEvent(new KeyboardEvent(t,{code:c,key:c,bubbles:true,cancelable:true}))};window.$=q=>document.querySelector(q);await __step(70);document.body.classList.remove('loading')`)
  const fits = async n => { const o = await p.run(`const out=[];for(const e of document.querySelectorAll('#name *')){if(!e.offsetParent||e.closest('svg'))continue;const r=e.getBoundingClientRect();if(r.width&&(r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1))out.push(e.className||e.tagName);if(e.matches('button,a')&&e.scrollWidth>e.clientWidth+1)out.push('cut '+e.textContent)}return out.join()`); must(!o, `${kind} ${n}: all in sight ${o}`) }
  const r = await p.run('const r=s.report();return[r.calls,Math.round(r.triangles/1000)]'); console.log(kind, 'calls and thousand triangles:', r.join(' '))
  for (const z of sizes) { await size(z); await p.run('await __step(4)'); await shot(z.join('x')); await fits(z.join('x')) }
  await size(sizes[0])
  if (!named) {
    must(await p.run(`return $('#name .as').hidden&&$('#name .who').hidden`), 'nobody yet: only the list'); await p.run(`$('#name .play').click()`); must(await p.run(`return !$('#name .who').hidden&&$('#name .first').hidden&&document.activeElement===$('#name input')`), 'Play asks for the name')
    for (const z of sizes) { await size(z); await p.run('await __step(3)'); await shot('who-' + z.join('x')); await fits('who ' + z.join('x')) } await size(sizes[0])
    await p.run(`key('Escape')`); must(await p.run(`return $('#name .who').hidden`), 'Escape goes back')
  }
  await p.run(`$('#name input').value='Rex';$('#name .play').click();`); if (named) return p
  return Object.assign(p, { shot, size, fits })
}
try {
  const big = async () => {
    const p = await does('high', [[1280, 720], [1920, 1080], [1024, 768]])
    must(await p.run(`await __step(3);return !document.body.classList.contains('naming')&&$('#name').hidden`), 'with a name Play enters'); const at = await p.run('await __step(30);const w=s.walker;return[w.x,w.foot,w.z,s.watch.over]'); must(Math.hypot(at[0] - 53.4, at[2] - 105) < 3 && at[3] < 0.05, 'it stands where all begin: ' + at.map(v => v.toFixed(2))); await p.shot('in')
  }
  const two = async () => {
    const p = await does('mid', [[1280, 720]], true); await p.run('await __step(2)'); await p.ask('Page.reload'); await new Promise(y => setTimeout(y, 1500)); await p.until('return!!window.sunvale', 120, 'again'); await p.run(`window.s=sunvale;window.key=c=>{for(const t of ['keydown','keyup'])(document.activeElement??document.body).dispatchEvent(new KeyboardEvent(t,{code:c,key:c,bubbles:true,cancelable:true}))};window.$=q=>document.querySelector(q);await __step(70);document.body.classList.remove('loading');await __step(3)`)
    must(await p.run(`return !$('#name .as').hidden&&$('#name .as b').textContent==='Rex'`), 'the next time it knows the name')
    const o = []; await p.run(`$('#name .play').focus()`); for (let i = 0; i < 4; i++) o.push(await p.run(`key('ArrowDown');return document.activeElement.textContent`)); must(new Set(o).size >= 3, 'the arrows go through the list: ' + o)
    for (const k of ['options', 'help']) { await p.run(`$('#name [data-sheet=${k}]').click();await __step(3)`); must(await p.run(`return !$('#menu').hidden&&$('#menu').dataset.sheet==='${k}'`), `${k} opens`); const { data } = await p.ask('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); writeFileSync(`${OUT}/mid-${k}.jpg`, Buffer.from(data, 'base64')); await p.run(k === 'help' ? `key('Escape')` : `$('#menu header button').click()`); must(await p.run(`return $('#menu').hidden&&!document.body.classList.contains('paused')&&document.activeElement===$('#name [data-sheet=${k}]')`), 'and closes again, back on its button') }
    await p.run(`$('#name .as').click()`); must(await p.run(`return !$('#name .who').hidden&&$('#name input').value==='Rex'`), 'the name can be changed'); await p.run(`$('#name').requestSubmit();await __step(5)`); await new Promise(y => setTimeout(y, 600))
    await p.run(`if($('#menu').hidden)key('Escape');await __step(3)`); must(await p.run(`return !$('#menu').hidden&&$('#menu').dataset.sheet===''`), 'in the valley Escape opens the menu as before'); await p.run(`[...document.querySelectorAll('#menu button')].find(b=>b.textContent==='Options').click();await __step(2);$('#menu header button').click()`); must(await p.run(`return !$('#menu').hidden&&$('#menu').dataset.sheet===''`), 'and its back button goes one step back'); must(!p.errors.length, 'no errors ' + p.errors.join('|').slice(0, 300))
  }
  const small = async () => { const p = await does('pocket', [[740, 340], [568, 320], [844, 390]]); await p.run('await __step(20)'); await p.shot('in'); must(!p.errors.length, 'no errors on the phone ' + p.errors.join('|').slice(0, 300)) }
  for (const [n, q] of Object.entries({ small, two, big })) if (!process.env.ONLY || process.env.ONLY === n) await q().catch(e => must(false, e.stack))
} catch (e) { must(false, e.stack) }
console.log(bad ? 'Broken: ' + bad : 'All fine.'); await end(0)
