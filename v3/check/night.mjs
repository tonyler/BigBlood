// node check/night.mjs: a Cup Night is planned, opened and led in a real Chrome, at all sizes of a screen, while another page
// looks at the board over the stage. The referee runs here; nobody plays the games, it is asked to end them. Not part of npm test.
// PICTURES=folder: what it looks like at every step. ONLY=plan,board,live for a part of it.
process.env.FLAGS = '--disable-features=IntensiveWakeUpThrottling ' + (process.env.FLAGS ?? '')
const { writeFileSync } = await import('node:fs'), { hand } = await import('../server/copy.js'), { serve } = await import('../server/serve.js'), { NIGHT } = await import('../server/night.js'), { HOUSES } = await import('../src/world/plan.js'), { PLACES } = await import('../src/game/nights.js'), { page, end, within } = await import('./chrome.mjs')
within(+(process.env.MINUTES ?? 15)); Object.assign(NIGHT, { call: 12, table: 25, end: 600 })
const place = await serve({ port: +(process.env.PORT ?? 8171), most: 10, slow: true, hand }), judge = place.judges[0], { night } = judge, OUT = process.env.PICTURES
const wrong = [], begun = Date.now(), wait = ms => new Promise(r => setTimeout(r, ms))
const say = (...a) => console.log(`${((Date.now() - begun) / 1000).toFixed(0).padStart(4)}s`, ...a), must = (ok, what) => { say(ok ? 'fine:  ' : 'BROKEN:', what); if (!ok) wrong.push(what) }
const until = async (ok, ms = 15000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(100)) if (await ok()) return true; return false }
const part = async (name, does) => { if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) return; say(`-- ${name}`); try { await does() } catch (e) { must(false, `${name}: ${e.message}`) } }
const SIZES = [[740, 340], [568, 320], [844, 390], [932, 430], [390, 844], [1280, 720], [420, 760]], phone = ([w, h]) => w < 1000 && !(w === 420), called = ([w, h]) => `${w}x${h}`
const PANEL = "const panel=t=>{const b=[...document.querySelectorAll('#talk button')].find(b=>b.textContent===t);if(!b||b.disabled)throw Error('no '+t+' in the panel');b.click()};"
const save = (name, data) => { if (OUT) writeFileSync(`${OUT}/${name}.jpg`, Buffer.from(data, 'base64')) }
const enters = async (name, quality, touch) => {
  const p = await page(quality, '', `http://127.0.0.1:${place.port}/`); p.name = name; await p.until('return!!window.sunvale', 330, name + ' loads'); await p.ask('Emulation.setFocusEmulationEnabled', { enabled: true })
  p.size = async size => { const on = touch && phone(size); await p.ask('Emulation.setTouchEmulationEnabled', { enabled: on, maxTouchPoints: on ? 5 : 1 }); await p.ask('Emulation.setEmulatedMedia', { features: on ? [{ name: 'pointer', value: 'coarse' }, { name: 'hover', value: 'none' }] : [{ name: 'pointer', value: 'fine' }, { name: 'hover', value: 'hover' }] }); await p.ask('Emulation.setDeviceMetricsOverride', { width: size[0], height: size[1], deviceScaleFactor: on ? 2 : 1, mobile: on }); await wait(350) }
  await p.size(touch ? SIZES[0] : SIZES[5])
  await p.run(`window.s=sunvale;window.w=s.walker;await __step(3);const f=document.querySelector('#name');f.querySelector('input').value='${name}';f.requestSubmit();await __step(3);blind(true)
    let t=performance.now();setInterval(()=>{const n=performance.now();if(window.stays||n-t<30)return;__now(Math.min(100,n-t));t=n},8)
    window.key=(code,on=true)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}));window.tap=async code=>{key(code);await new Promise(r=>setTimeout(r,120));key(code,false)}
    window.$p=q=>document.querySelector('#plan '+q);window.hit=(t,at='button')=>{const b=[...document.querySelectorAll('#plan '+at)].find(b=>b.textContent.trim().startsWith(t)||b.dataset.key===t);if(!b||b.disabled)throw Error('no button '+t);b.click()}`)
  p.dog = () => [...judge.players.values()].find(o => o.name === name); if (!await until(() => p.dog(), 20000)) throw Error(name + ' does not get in')
  p.shot = async what => { if (!OUT) return; await p.run('window.stays=true;blind(false);await __step(2)'); const { data } = await p.ask('Page.captureScreenshot', { format: 'jpeg', quality: 86 }); await p.run('blind(true);window.stays=false'); save(what, data) }
  say(name, 'is in'); return p
}
const HALL = HOUSES.find(h => h.key === 'townhall'), [S, C] = [[0, 1], [1, 0], [0, -1], [-1, 0]][HALL.turn], spot = (x, z) => [HALL.x + x * C + z * S, HALL.z - x * S + z * C]
const goes = async (p, x, z) => {
  const d = p.dog(), [X, Z] = spot(x, z), at = { x: X, z: Z, foot: 1.05 }; Object.assign(d.w, at); Object.assign(d.place, at); judge.fix(d, '', 0); await until(() => p.run('return s.company.hall.inside')); await wait(900)
  await p.run(`let best=-2,turn=0;const look=async a=>{w.yaw=a;w.pitch=0.12;await new Promise(r=>setTimeout(r,500));const e=s.view.camera.matrixWorld.elements,m=s.view.board.mesh.position,d=[m.x-e[12],m.y-e[13],m.z-e[14]],l=Math.hypot(...d);return -(e[8]*d[0]+e[9]*d[1]+e[10]*d[2])/l};for(let i=0;i<4;i++){const k=await look(i*Math.PI/2);if(k>best){best=k;turn=i*Math.PI/2}}await look(turn)`)
}
// Everything that matters is on the screen, no page to scroll, and every button is large enough for a thumb.
const FITS = `const box=document.querySelector('#plan').getBoundingClientRect(),out=[],W=document.documentElement.clientWidth,H=document.documentElement.clientHeight,b=document.querySelector('#plan .scroll')
  for(const q of Q){for(const e of document.querySelectorAll('#plan '+q)){const r=e.getBoundingClientRect();if(!r.width||r.left<-1||r.top<-1||r.right>W+1||r.bottom>H+1||r.right>box.right+1||r.bottom>box.bottom+1)out.push(q+' is off '+[r.left,r.top,r.right,r.bottom].map(Math.round))}}
  if(b.scrollHeight>b.clientHeight+1&&!SCROLLS)out.push('it scrolls: '+b.scrollHeight+' in '+b.clientHeight)
  for(const e of document.querySelectorAll('#plan button')){if(e.offsetWidth&&(e.offsetWidth<30||e.offsetHeight<32))out.push('small: '+e.textContent+' '+e.offsetWidth+'x'+e.offsetHeight);if(e.offsetWidth&&!e.matches('.card,.cover')&&e.scrollWidth>e.clientWidth+1)out.push('cut: '+e.textContent)}
  return out.join('; ')`
const fits = async (p, what, parts, scrolls = false) => { const no = await p.run(FITS.replace('Q)', JSON.stringify(parts) + ')').replace('SCROLLS', scrolls)); must(!no, `${what} fits${no ? ': ' + no : ''}`) }
const everywhere = async (p, what, parts, scrolls) => { for (const size of SIZES) { await p.size(size); await wait(150); await fits(p, `${what} ${called(size)}`, parts, scrolls && (scrolls === true || size[0] === 420)); await p.shot(`${what}-${called(size)}`) } await p.size(SIZES[0]) }
try {
  const a = await enters('Rex', 'phone', true), b = await enters('Ada', 'high', false)
  await goes(a, 0, -4); await goes(b, 0.6, -7)
  await part('plan', async () => {
    await a.run("localStorage.clear();s.company.hall.chooses()"); must(await until(() => a.run("return !document.querySelector('#plan').hidden")), 'the choice opens'); await everywhere(a, 'plan-1-choice', ['.kind'], 420)
    await a.run("hit('Cup Night')"); must(await until(() => a.run("return !!$p('.strip')")), 'the plan opens, with games in it'); await wait(900)
    must(await a.run("return document.querySelectorAll('#plan .strip .card:not(.plus)').length") === 3 && await a.run("return !$p('.end .lead').hidden&&!$p('.end .lead').disabled"), 'three games, and it could begin')
    await everywhere(a, 'plan-2-night', ['header input', '.strip', '.tools', '.times', '.switch', '.end .lead', '.strip .card:nth-child(1)'], 420)
    await a.run("hit('more')"); await wait(900); await everywhere(a, 'plan-3-sorts', [], 420); await a.run("hit('parkour')"); await wait(2600); await everywhere(a, 'plan-4-maps', ['.tabs'], true); await a.run("hit('Hard')"); await wait(300); must(await a.run("return document.querySelectorAll('#plan .cards .card').length>0"), 'maps by how hard they are'); await a.run("$p('.cards .card').click()")
    must(await a.run("return document.querySelectorAll('#plan .strip .card:not(.plus)').length===4"), 'a fourth game')
    await a.run("hit('Once more');hit('Earlier');hit('double');hit('The first three')"); await a.run("for(let i=0;i<7;i++)hit('Once more')"); await wait(900)
    must(await a.run("const c=[...document.querySelectorAll('#plan .strip .card:not(.plus)')],r=$p('.strip [aria-pressed=true]').getBoundingClientRect(),o=$p('.strip').getBoundingClientRect();return c.length===12&&$p('.plus').disabled&&!!c.at(-1).querySelector('.twice')&&r.left>=o.left-1&&r.right<=o.right+1"), 'twelve are the most, the last counts double, and the chosen one is in sight'); await everywhere(a, 'plan-5-full', ['.tools', '.end .lead'], 420)
    await a.run("const i=$p('header input');i.value='';i.oninput()"); must(await a.run("return $p('.end .lead').hidden&&/no name/.test($p('.end .said').textContent)"), 'without a name it says so'); await everywhere(a, 'plan-6-lacks', ['.end .said'], 420); await a.run("const i=$p('header input');i.value='The Great Friday Cup of the Valley, late!';i.oninput()")
    await a.run("hit('back')"); await wait(900); must(await a.run("return document.querySelectorAll('#plan .quiz').length===1&&/Friday/.test($p('.cover').textContent)"), 'it is in the list'); await a.run("hit('Copy');hit('Copy')"); await wait(600); await everywhere(a, 'plan-7-list', ['.quiz:nth-child(1)'], true)
    await a.run("hit('Delete')"); must(await a.run("return document.querySelectorAll('#plan .quiz').length===3"), 'nothing is deleted at the first word'); await a.run("hit('Sure?');hit('close')"); must(await a.run("return JSON.parse(localStorage.getItem('sunvale.nights')).length===2&&document.querySelector('#plan').hidden"), 'at the second it is')
    await a.run("localStorage.removeItem('sunvale.nights')")
  })
  // Pictures of the board as it is, straight from its canvas.
  const paints = async (p, name) => { await wait(700); const url = await p.run("const c=s.view.board.pen?.canvas;return c?c.toDataURL('image/jpeg',0.9):''"); must(!!url, `the board shows ${name}`); if (url) save('board-' + name, url.split(',')[1]) }
  await part('board', async () => {
    const calls = await b.run('return s.view.renderer.info.render.calls')
    const all = ['Ana', 'Bo', 'Cleopatra the Great', 'Dog', 'Ella', 'Finn', 'Gustav', 'Hilda'], top = (...n) => n.map((x, i) => ['p' + i, all[i], x[0], x[1], 1 + n.filter(y => y[0] > x[0]).length]), games = [['parkour', 'sugar'], ['race', 'harvest'], ['paint', 'naptown'], ['sled', PLACES.sled[0].key], ['fetch', PLACES.fetch[0].key]], full = [[38, 10], [34, 8], [34, 6], [20, 5], [12, 0], [9, 3], [4, 2], [1, 1]]
    const shows = async (name, now) => { await b.run(`s.company.night.hears(${JSON.stringify({ title: 'Friday Cup', by: 'p0', host: 'Ana', games, points: 'all', double: true, soon: 0, n: 2, held: false, count: 8, top: top(...full), me: null, due: null, ...now })})`); await wait(900); await paints(b, name); must(await b.run('return s.view.board.mesh.visible'), name + ': it hangs there') }
    await shows('open-5', { phase: 'open', n: 0, due: 272, top: top(...full.map(() => [0, 0])) }); await shows('open-1', { phase: 'open', n: 0, games: games.slice(0, 1), count: 1, top: top([0, 0]) }); await shows('open-3', { phase: 'open', n: 0, games: games.slice(0, 3), count: 3, top: top([0, 0], [0, 0], [0, 0]), me: ['p2', 'Ada', 0, 0, 1] }); await shows('open-12', { phase: 'open', n: 0, title: 'The Great Friday Cup of the Valley, late!', games: [...games, ...games, ...games].slice(0, 12), due: 0, top: top(...full.map(() => [0, 0])) })
    await shows('call', { phase: 'call', due: 8 }); await shows('call-last', { phase: 'call', n: 5, due: 8 }); await shows('play', { phase: 'play', left: 3, due: 400 }); await shows('play-first', { phase: 'play', n: 1, left: 1, due: 400, top: top(...full.map(() => [0, 0])) })
    await shows('table', { phase: 'table', due: 21 }); await b.shot('hall-table'); const own = ['me', 'Ada', 0, 0, 9]; await shows('table-below', { phase: 'table', due: 21, count: 11, n: 4, me: own }); await shows('table-held', { phase: 'table', due: 21, held: true }); await shows('table-last', { phase: 'table', n: 5, due: 21, top: top([5, 5], [3, 3]) })
    await shows('end', { phase: 'end', n: 5, due: 100 }); await b.shot('hall-end'); await shows('end-ties', { phase: 'end', n: 5, due: 100, top: top([38, 0], [38, 0], [20, 0], [20, 0], [3, 0]), me: own }); await shows('end-two', { phase: 'end', n: 5, due: 100, top: top([8, 0], [1, 0]) }); await shows('end-none', { phase: 'end', n: 5, due: 100, top: top([0, 0], [0, 0]) })
    say('draw calls before and with it:', calls, await b.run('return s.view.renderer.info.render.calls'))
    await b.run("window.painted=0;const t=s.view.board.tally,u=t.update;t.update=function(...a){const k=u.apply(this,a);if(k)painted++;return k}"); await wait(2000); must(await b.run('return painted') === 0, 'nothing new on it: nothing is painted')
    await b.run("s.company.night.hears({phase:''})"); must(await until(() => b.run('return !s.view.board.map&&!s.view.board.mesh.visible')), 'over: the board is gone')
  })
  await part('live', async () => {
    await a.run("localStorage.clear();s.company.hall.chooses()"); await until(() => a.run("return !document.querySelector('#plan').hidden")); await a.run("hit('Cup Night')"); await until(() => a.run("return !!$p('.strip,.quiz')")); await a.run("while($p('.quiz')){hit('Delete');hit('Sure?')}"); await until(() => a.run("return !!$p('.strip')")); await a.run("hit('Open the night')")
    must(await until(() => night.phase === 'open'), 'two presses, and the night is open'); must(await until(() => b.run("return s.view.board.map&&s.company.night.now.phase==='open'")), 'the other page sees it on the board'); await b.run("s.company.night.wants('join')"); must(await until(() => night.all.size === 2), 'and joins'); await wait(900); await b.shot('hall-open')
    const opens = async () => { await a.run("document.querySelector('#plan').hidden&&(s.company.hall.chooses(),hit('Cup Night'))"); must(await until(() => a.run("return !!$p('.strip')")), 'its host opens the plan again') }
    await opens(); await a.run("hit('10','.times button')"); must(await until(() => night.soon === 10), 'it begins in ten minutes'); await wait(700); await everywhere(a, 'live-1-open', ['.strip', '.tools', '.end .lead'], 420)
    await a.run("hit('Done');s.company.night.goes()"); must(await until(() => night.phase === 'call'), 'called'); await wait(1500); await b.shot('hall-call'); must(await until(() => night.phase === 'play', 30000), 'they play'); await until(() => a.run('return s.arcade.away'), 20000); await wait(1000)
    night.settles(judge.clock()); must(await until(() => night.phase === 'table') && await until(() => b.run('return s.company.hall.inside&&s.company.night.now.phase==="table"'), 20000), 'the table'); await wait(1200); await a.run("s.company.night.wants('wait')"); await until(() => night.held)
    if (await a.run("return document.body.classList.contains('by-touch')")) { await a.run(`${PANEL}panel('More')`); await wait(400) } await a.run(`${PANEL}panel('Plan')`); must(await until(() => a.run("return !!$p('.strip')")), 'the panel in the hall opens the plan as well'); await wait(600); must(await a.run("return $p('.strip .card').classList.contains('done')&&$p('.times button').disabled"), 'what was played is locked, and the points'); await everywhere(a, 'live-2-table', ['.strip', '.tools', '.end .lead'], 420)
    await a.run("hit('more')"); await wait(600); await a.run("hit('mail')"); await wait(600); await a.run("$p('.cards .card').click()"); must(await until(() => night.games.length === 4 && night.games[3][0] === 'mail'), 'a game more, and the referee knows it')
    for (let i = 0; i < 3; i++) await a.run("document.querySelectorAll('#plan .strip .card:not(.plus)')[1].click();hit('Remove')"); must(await until(() => night.games.length === 1), 'what is left of the night is taken out again'); await a.run("hit('Done')"); await wait(1600)
    await a.run('s.company.night.goes()'); must(await until(() => night.phase === 'end') && await until(() => a.run("return s.company.night.now.phase==='end'")), 'so that was all'); await wait(1500); await b.shot('hall-winners')
    await a.run(`${PANEL}panel('Another night')`); must(await until(() => a.run("return !!$p('.quiz .cover')")), 'another night: the plans there are, and this one is among them'); await a.run("$p('.quiz .cover').click()"); must(await until(() => a.run("return !!$p('.strip')&&!$p('.done')&&!$p('.times button').disabled")), 'in it everything is open again'); await a.run("hit('close')")
    must(![...judge.players.values()].some(p => p.strikes), 'the referee has nothing to complain about'); for (const n of judge.notes.slice(-5)) say('noted', JSON.stringify(n)); night.stops()
  })
  for (const p of [a, b]) must(!p.errors.length, `${p.name}, errors: ${p.errors.slice(0, 4).join(' | ') || 'none'}`)
} catch (e) { must(false, e.stack) }
say(wrong.length ? `${wrong.length} BROKEN: ${wrong.join(' | ')}` : 'all fine'); await place.close?.(); await end(wrong.length ? 1 : 0)
