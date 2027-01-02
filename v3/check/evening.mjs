// node check/evening.mjs: what the hall shows of a Cup Night, at every size and in every phase: nothing may need scrolling,
// and no button may lie under another. Nobody else is there: the page is told what a referee would tell it.
import { mkdirSync, writeFileSync } from 'node:fs'
import { end, page, within } from './chrome.mjs'
within(8)
const OUT = process.env.PICTURES ?? '/tmp/sunvale-evening'; mkdirSync(OUT, { recursive: true })
const wrong = [], must = (ok, what) => { console.log(ok ? 'fine:  ' : 'BROKEN:', what); if (!ok) wrong.push(what) }
const SIZES = [[740, 340], [568, 320], [844, 390], [932, 430], [390, 844]], ONLY = process.env.ONLY?.split(',')
const NAMES = ['Ana', 'Bartholomew the Third', 'Cleo', 'Dot', 'Ed', 'Fay', 'Gus', 'Hope'], top = NAMES.map((n, i) => [i ? 'p' + i : 'me', n, 34 - 4 * i, Math.max(0, 10 - 2 * i), i + 1]), all = [...top, ...Array.from({ length: 14 }, (_, i) => ['q' + i, 'Guest ' + i])].map(([id, n], i) => [id, n, i % 5 ? 1 : 0])
try {
  for (const touch of [true, false]) {
    const p = await page('low', ''); await p.until('return!!window.sunvale', 330, 'the page')
    if (touch) { await p.ask('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); await p.ask('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }, { name: 'hover', value: 'none' }] }) }
    const size = (w, h) => p.ask('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: touch ? 2 : 1, mobile: touch })
    const shot = async n => { await p.run('await __step(2)'); const { data } = await p.ask('Page.captureScreenshot', { format: 'jpeg', quality: 82 }); writeFileSync(`${OUT}/${n}.jpg`, Buffer.from(data, 'base64')) }
    await size(...touch ? SIZES[0] : [1280, 720])
    await p.run(`window.s=sunvale;window.w=s.walker;await __step(3);const f=document.querySelector('#name');f.querySelector('input').value='Ana';f.requestSubmit();await __step(3)
      const c=s.company,g=s.arcade.games;Object.defineProperty(c.night,'open',{get:()=>true});Object.defineProperty(c.hall,'open',{get:()=>true});Object.defineProperty(c.night,'id',{get:()=>'me'});Object.defineProperty(c.hall,'id',{get:()=>'me'})
      Object.assign(w,{x:-36.9,z:103.4,foot:1.05,yaw:-Math.PI/2});await __step(20);window.GAMES=['parkour','race','dodge'].map(k=>[k,g[k].maps[1].key])`)
    if (touch) { for (const type of ['touchStart', 'touchEnd']) await p.ask('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? [{ x: 380, y: 150 }] : [] }); await p.run('await __step(3)'); must(await p.run("return document.body.classList.contains('by-touch')"), 'a finger is a finger') }
    const base = { title: 'The Great Friday Evening Cup', host: 'Ana', points: 'all', double: true, soon: 0, held: false, count: 22, top, me: top[0] }
    const SCENES = { guest: { phase: 'open', n: 0, by: 'p1', host: 'Bartholomew the Third', me: null, soon: 10, due: 300 }, open: { phase: 'open', n: 0, by: 'me', all, due: null }, call: { phase: 'call', n: 1, by: 'me', all, due: 9 }, play: { phase: 'play', n: 2, by: 'me', all, left: 5, due: null }, late: { phase: 'play', n: 2, by: 'p1', me: null, left: 5, due: null }, table: { phase: 'table', n: 2, by: 'me', all, due: 25 }, along: { phase: 'table', n: 2, by: 'p1', me: ['me', 'Ana', 1, 0, 15], top: top.map(([i, ...r], k) => ['x' + k, ...r]), due: 25 }, people: { phase: 'table', n: 2, by: 'me', all, due: 25 }, lead: { phase: 'play', n: 2, by: 'me', all, left: 5, due: null }, end: { phase: 'end', n: 3, by: 'me', all, due: 140 } }
    const prize = { phase: 'end', n: 3, by: 'p1', due: 140, pot: { is: 'wait', known: 1, live: 1, sum: 1e9, prizes: [5e8, 3e8, 2e8], my: [1, 5e8, 0, 0], won: top.slice(0, 3).map(([id, name], i) => [name, i + 1, [5e8, 3e8, 2e8][i], 0, id]), pays: Date.now() / 1000 + 300, take: Date.now() / 1000 + 604800 } }
    Object.assign(SCENES, { prize, collect: prize })
    for (const [name, m] of Object.entries(SCENES)) {
      if (ONLY && !ONLY.includes(name)) continue
      for (const [w, h] of touch ? SIZES : [[1280, 720]]) {
        await size(w, h)
        if (m.pot) await p.run('const q=s.company.night;await q.purses();q.prizes.looks=()=>{};q.prizes.gets=()=>{}')
        await p.run(`const q=s.company.night;q.hears({t:'night',...${JSON.stringify({ ...base, ...m })},games:GAMES});await __step(3);[...document.querySelectorAll('#talk .foot button')].find(b=>b.textContent==='Back')?.click();await __step(2);for(const t of ${JSON.stringify({ people: ['More', 'Players'], lead: ['More'], collect: ['Your prize'] }[name] ?? [])}){[...document.querySelectorAll('#talk .foot button')].find(b=>b.textContent===t)?.click();await __step(2)}`)
        if (name === 'collect') must(await p.run("return document.querySelector('#talk').textContent.includes('Take your prize')"), 'a guest can take their prize')
        const at = `${name}-${w}x${h}`; await shot(at)
        const [room, over, tight] = await p.run(`const t=document.querySelector('#talk'),box=e=>e.getBoundingClientRect(),T=box(t),seen=e=>{const b=box(e);return b.width>0&&getComputedStyle(e).visibility!=='hidden'},hit=(a,b)=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1
          const others=[...document.querySelectorAll('nav button,#stick,#act,#count,#lap,#open')].filter(e=>!t.contains(e)&&seen(e))
          return[t.scrollHeight-t.clientHeight,others.filter(e=>hit(box(e),T)).map(e=>e.id||e.className),[...t.querySelectorAll('button')].filter(e=>seen(e)&&(box(e).height<${touch ? 33 : 27}||box(e).right>T.right+1)).map(e=>e.textContent)]`)
        must(name === 'people' || !touch && h < 400 || room < 2, `${at}: nothing to scroll (${room})`); must(!over.length, `${at}: over nothing else ${over}`); must(!tight.length, `${at}: buttons are big enough ${tight}`)
      }
    }
    must(!p.errors.length, 'no errors ' + p.errors.join('|').slice(0, 300))
  }
} catch (e) { must(false, e.stack) }
console.log(wrong.length ? `${wrong.length} broken` : 'all fine'); end(wrong.length ? 1 : 0)
