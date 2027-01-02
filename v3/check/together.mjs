// node check/together.mjs: two whole games in a real Chrome, joined to a referee on this computer, as in
// the live game. They walk, meet, talk, play and try to cheat. What the referee thinks is asked of itself.
// The dots are not drawn, so that it runs without a graphics chip. ONLY=walk,cheat,... for a part of it.
process.env.FLAGS = '--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=IntensiveWakeUpThrottling --use-fake-device-for-media-stream --use-fake-ui-for-media-stream --autoplay-policy=no-user-gesture-required'
const { hand } = await import('../server/copy.js'), { serve } = await import('../server/serve.js'), { page, end, within } = await import('./chrome.mjs')
within(+(process.env.MINUTES ?? 12))
const place = await serve({ port: +(process.env.PORT ?? 8163), most: 10, slow: true, hand }), home = `http://127.0.0.1:${place.port}/`, judge = place.judges[0]
const wrong = [], begun = Date.now(), wait = ms => new Promise(r => setTimeout(r, ms))
const say = (...a) => console.log(`${((Date.now() - begun) / 1000).toFixed(0).padStart(4)}s`, ...a), must = (ok, what) => { say(ok ? 'fine:  ' : 'BROKEN:', what); if (!ok) wrong.push(what) }
const until = async (ok, ms = 15000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(100)) if (await ok()) return Date.now() - t; return null }
const part = async (name, does) => { if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) return; say(`-- ${name}`); try { await does() } catch (e) { must(false, `${name}: ${e.message}`) } }
const enters = async (name, lag = '') => {
  const p = await page('low', lag, home); p.name = name
  await p.until('return!!window.sunvale', 330, name + ' loads')
  await p.run(`window.s=sunvale;window.w=s.walker;await __step(3);const f=document.querySelector('#name');f.querySelector('input').value='${name}';f.requestSubmit();await __step(3);blind(true)
    let t=performance.now();window.frames=0;setInterval(()=>{const n=performance.now();if(n-t<30)return;__now(Math.min(100,n-t));t=n;frames++},8)
    window.key=(code,on=true)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}));window.tap=async code=>{key(code);await new Promise(r=>setTimeout(r,120));key(code,false)}`)
  p.dog = () => [...judge.players.values()].find(o => o.name === name)
  if (await until(() => p.dog(), 20000) === null) throw Error(name + ' does not get in')
  say(name, 'is in')
  return p
}
const apart = async p => { const [x, foot, z] = await p.run('return[w.x,w.foot,w.z]'), d = p.dog().w; return Math.hypot(d.x - x, d.foot - foot, d.z - z) }
const puts = (p, x, z, foot) => { const d = p.dog(), at = { x, z, foot: foot ?? judge.world.start.foot }; Object.assign(d.w, at); Object.assign(d.place, at); judge.fix(d, '', 0) }
try {
  const slow = process.env.LAG ? `&lag=${process.env.LAG}&shake=20` : '', a = await enters('Rex', slow), b = await enters('Ada', slow)
  must(await until(async () => await a.run('return s.company.friends.length===1') && await b.run('return s.company.friends.length===1')) !== null, 'they are together')
  for (const p of [a, b]) if (!p.dog()) say(p.name, 'is away:', await p.run('const n=s.company.net;return[n.state,n.tries,n.line?.readyState,n.friends?.size].join()'))
  await part('walk', async () => {
    // On the road, where nothing stands in the way.
    puts(a, -2, 76, 1.2); await wait(1500)
    const f = await a.run('return frames'), from = a.dog().walked, was = a.dog().fixed; await wait(3000); say('pictures a second:', ((await a.run('return frames') - f) / 3).toFixed(1))
    await a.run('w.yaw=Math.PI;key("KeyW")'); await wait(4000); await a.run('await tap("Space")'); await wait(2000); await a.run('key("KeyW",false)'); await wait(1500)
    const went = a.dog().walked - from; must(went > 6, `it walked ${went.toFixed(1)} m at the referee`); must(await apart(a) < 0.1, `page and referee are ${(await apart(a)).toFixed(3)} m apart`)
    must(a.dog().fixed === was, `put right ${a.dog().fixed - was} times`)
    const [x, z] = await b.run('const f=s.company.friends[0];return[f.x,f.z]'); must(Math.hypot(x - a.dog().w.x, z - a.dog().w.z) < 0.3, 'the other page sees it there')
  })
  await part('talk', async () => {
    puts(b, a.dog().w.x + 2, a.dog().w.z, a.dog().w.foot + 0.5); await wait(1500)
    await a.run('await tap("KeyN")'); const heard = await until(() => b.run('return !!s.company.friends[0].voice'), 20000); must(heard !== null, `the other page has its voice after ${heard} ms`)
    puts(b, a.dog().w.x + 45, a.dog().w.z, 30); must(await until(() => b.run('return !s.company.friends[0].voice&&!s.company.friends[0].stream'), 9000) !== null, 'far away: no voice')
    await a.run('await tap("KeyN")')
  })
  await part('cheat', async () => {
    const d = a.dog(), was = [d.w.x, d.w.z]; await a.run('w.x+=200;w.foot+=30'); await wait(2500)
    must(Math.hypot(d.w.x - was[0], d.w.z - was[1]) < 3 && await apart(a) < 0.5, 'who jumps 200 metres from the console is back')
    await a.run('w.run=99;w.rise=40'); await wait(2500); must(await until(async () => await apart(a) < 0.5, 8000) !== null, 'who shoots up is back')
  })
  const shop = async kind => { const [x, y, z] = judge.world.town.uses.find(u => u.does === kind).at; for (const p of [a, b]) puts(p, x, z, y); await wait(1500) }
  await part('parkour', async () => {
    await shop('parkour')
    for (const p of [a, b]) await p.run('const m=s.parkour.maps[0];await s.stages.want("parkour",m);s.arcade.play("parkour",m,true)')
    must(await until(() => a.dog().game && b.dog().game, 20000) !== null, 'both are in the parkour at the referee')
    await wait(5000); await a.run('key("KeyW")'); await wait(3000); await a.run('key("KeyW",false)'); await wait(2500); must(await apart(a) < 0.3, `on the way: ${(await apart(a)).toFixed(3)} m apart`)
    for (const p of [a, b]) await p.run('s.arcade.leave()'); must(await until(() => !a.dog().game && !b.dog().game, 8000) !== null, 'both are out')
  })
  const press = (p, code, on) => p.run(`key('${code}',${on})`), taps = (p, code) => p.run(`await tap('${code}')`), end_ = async (kind) => { for (const p of [a, b]) await p.run('s.arcade.leave()'); must(await until(() => !a.dog().game && !b.dog().game, 9000) !== null, `both are out of the ${kind}`) }
  const starts = async kind => {
    await shop(kind)
    for (const p of [a, b]) await p.run(`const m=s.arcade.games.${kind}.maps[0];await s.stages.want?.('${kind}',m);s.arcade.play('${kind}',m,true)`)
    must(await until(() => a.dog().game && b.dog().game, 25000) !== null, `both are in the ${kind}`)
    must(await until(() => [a, b].every(p => p.dog().game?.phase === 'play'), 40000) !== null, `the ${kind} begins at the referee`); must(await until(async () => await a.run('return s.arcade.phase') === 'play' && await b.run('return s.arcade.phase') === 'play', 9000) !== null, 'and on both pages')
  }
  await part('ride', async () => {
    const { r } = judge.rides[0], [x, y, z] = r.exit(0); puts(a, x, z, y); puts(b, x + 1.5, z + 1.5, y); await wait(1500); await taps(a, 'KeyE')
    must(await until(() => a.dog().w.ride, 9000) !== null, `it sits in the ${r.kind}`); await wait(2000)
    const [fx, fz] = [r.x, r.z]; await press(a, 'KeyW', true); await wait(4000); await press(a, 'KeyW', false); await press(a, 'Space', true); await wait(3500); await press(a, 'Space', false)
    must(Math.hypot(r.x - fx, r.z - fz) > 3, `driven ${Math.hypot(r.x - fx, r.z - fz).toFixed(1)} m at the referee`)
    const off = async p => { const [px, py, pz] = await p.run('const r=s.rides.list[0];return[r.x,r.y,r.z]'); return Math.hypot(px - r.x, py - r.y, pz - r.z) }
    must(await until(async () => await off(a) < 0.3, 9000) !== null, `the driver's page is ${(await off(a)).toFixed(3)} m apart`); must(await until(async () => await off(b) < 0.5, 9000) !== null, `the other page is ${(await off(b)).toFixed(3)} m apart`)
    const [cx, cz] = [r.x, r.z]; await a.run('const r=s.rides.list[0];r.x+=300;r.y+=60;r.vx=90'); await wait(3000)
    must(Math.hypot(r.x - cx, r.z - cz) < 8 && await until(async () => await off(a) < 0.5, 9000) !== null, 'a car that jumps 300 metres from the console is back')
    await taps(a, 'KeyE'); must(await until(() => !a.dog().w.ride, 9000) !== null, 'it gets out')
  })
  await part('quiz', async () => {
    const { seats } = a.dog().spots, rows = seats.filter(s => s.panel === undefined && s.at[0] < -33.5 && s.at[0] > -49.5 && Math.abs(s.at[2] - 103.4) < 7), { quiz } = judge, on = (p, what) => p.run(`const q=s.company.hall.quiz;return ${what}`), points = p => quiz.score.get(p.dog().id)?.all ?? 0
    for (const [p, i] of [[a, 0], [b, rows.length - 1]]) { const { at, yaw } = rows[i]; puts(p, at[0] + Math.sin(yaw) * 0.4, at[2] - Math.cos(yaw) * 0.4, at[1]); await wait(1500); await p.run(`w.yaw=${yaw + Math.PI};w.pitch=0`); await wait(1000); await taps(p, 'KeyE'); must(await until(() => judge.stage.below(p.dog())) !== null, `${p.name} sits in the rows`) }
    must(!await on(a, 's.view.board.map'), 'no board before there is a quiz')
    await a.run(`localStorage.setItem('sunvale.quizzes',JSON.stringify([{title:'About trees',time:30,list:[0,1,2].map(i=>({q:'Which tree '+i+'?',a:['Oak','Elm','Ash','Fir'],right:i}))}]))`); await wait(700); await taps(a, 'KeyT')
    must(await until(() => a.run("return !document.querySelector('#plan').hidden")) !== null, 'one key opens the choice'); await a.run("const hit=t=>[...document.querySelectorAll('#plan button')].find(b=>b.textContent.startsWith(t)).click();hit('Quiz');hit('Play it')")
    must(await until(() => on(b, "q.now.phase==='open'&&!!s.view.board.map&&s.view.board.mesh.visible")) !== null, 'the other page sees it on the board'); await wait(3000); must(quiz.phase === 'open', 'and it waits for its host')
    await on(b, "q.says({do:'start'}),1"); await wait(1000); must(quiz.phase === 'open', 'nobody else can start it'); await taps(a, 'KeyT'); must(await until(() => quiz.phase !== 'open') !== null, 'the same key starts it')
    must(await until(() => on(b, 'q.asks')) !== null, 'the other dog is asked'); must(!await on(a, 'q.asks'), 'who wrote it is not'); const { right } = quiz.now, slot = i => `Digit${i + 1}`
    must(await on(b, 'q.now.right===undefined&&q.now.votes===undefined'), 'the page does not know what is right')
    await taps(a, slot(right)); await wait(800); must(quiz.phase === 'ask' && !quiz.score.has(a.dog().id), 'the key of its maker answers nothing'); await taps(b, slot(right))
    must(await until(() => on(b, "q.now.phase==='show'")) !== null, 'all have answered: nobody waits any longer')
    const had = points(b); must(had > 500 && await on(b, 'q.now.right') === right, `right with a key: ${had} points`)
    await on(b, "q.says({do:'end'}),1"); await on(b, "q.says({do:'pick',n:1,a:" + right + "}),1"); await wait(1200); must(quiz.phase && points(b) === had, 'who does not host it cannot end it, and nobody answers afterwards')
    await a.run("[...document.querySelectorAll('#talk .foot button')].find(b=>b.textContent==='Next question')?.click()"); must(await until(() => quiz.n === 2, 4000) !== null, 'its host goes on')
    must(await until(() => on(b, 'q.asks&&q.now.n===2')) !== null, 'the second question'); await until(() => b.run("return document.querySelectorAll('#talk .answers button:enabled').length===4")); await b.run(`document.querySelectorAll('#talk .answers button')[${(quiz.now.right + 1) % 4}].click()`)
    must(await until(() => on(b, "q.now.phase==='show'&&q.now.n===2")) !== null && points(b) === had, 'wrong with a button: no points')
    await on(a, "q.wants('end'),1"); must(await until(() => on(b, '!q.on&&!s.view.board.map&&!s.view.board.mesh.visible')) !== null, 'over: the board is gone')
    // Its maker was up on the stage and stands already.
    await wait(1000); for (const p of [a, b]) { if (await p.run('return!!w.ride')) await taps(p, 'KeyE'); must(await until(() => p.run('return!w.ride'), 9000) !== null && await until(() => !p.dog().seat, 9000) !== null, `${p.name} stands again`) }
  })
  await part('night', async () => {
    const { night } = judge, on = (p, what) => p.run(`const q=s.company.night;return ${what}`), hallway = async () => { puts(a, -36.9, 103.4, 1.05); puts(b, -36.9, 105.4, 1.05); await wait(1500) }, button = (p, text) => p.run(`const b=[...document.querySelectorAll('#talk .foot button')].find(b=>b.textContent==='${text}');b?.click();return!!b`), sum = p => night.all.get(p.dog().id)?.all ?? 0
    const games = ['parkour', 'dodge'].map(k => [k, null]); for (const g of games) g[1] = await a.run(`return s.arcade.games.${g[0]}.maps[0].key`)
    await hallway(); await on(a, `q.opens(${JSON.stringify({ title: 'Friday Cup', games, points: 'all', double: true, soon: 0 })}),1`)
    must(await until(() => on(b, 'q.invites&&q.calls')) !== null && await on(a, 'q.leads&&!q.step'), 'one opens a night, the other page is invited; alone it does not begin')
    must(await b.run("return document.querySelector('#talk').textContent.includes('Friday Cup')&&!s.company.hall.free"), 'the panel in the hall shows it, and the stage is for its host')
    await wait(1600); await taps(b, 'KeyT'); must(await until(() => night.all.size === 2) !== null, 'one key, and it is in'); await wait(1600); await taps(a, 'KeyT'); must(await until(() => night.phase === 'call') !== null, 'the same key of its host begins')
    must(await until(() => a.dog().game?.night && b.dog().game?.night, 20000) !== null && await until(() => a.run('return s.arcade.night&&s.arcade.kind==="parkour"')) !== null && await until(() => b.run('return s.arcade.night')) !== null, 'both are taken into the first game')
    await until(() => a.dog().game.phase === 'play', 9000); await taps(a, 'KeyR'); await wait(700); must(a.dog().game?.night && !a.dog().game.over, 'nobody begins again in it')
    await a.run('key("KeyW")'); await wait(2500); await a.run('key("KeyW",false)'); await wait(600)
    must(await apart(a) < 0.5, `on the way: ${(await apart(a)).toFixed(3)} m apart`); await on(b, "q.says({do:'settle'}),1"); await wait(800); must(night.phase === 'play', 'who does not host it ends nothing')
    await on(a, "q.wants('settle'),1"); must(await until(() => night.phase === 'table') !== null && await until(() => a.run('return!s.arcade.kind&&s.company.hall.inside')) !== null && await until(() => b.run('return!s.arcade.kind&&s.company.hall.inside')) !== null, 'afterwards both stand in the hall')
    must(sum(a) === 10 && sum(b) === 0, `who walked has the points: ${sum(a)} and ${sum(b)}`); must(await until(() => on(b, "document.querySelector('#talk .best')?.textContent.includes('Rex')")) !== null, 'and the other page sees the table')
    await wait(1500); must(await button(a, 'Wait'), 'its host can stop the clock'); must(await until(() => night.held) !== null, 'it is stopped'); await wait(1600); must(await button(a, 'Next game'), 'and goes on')
    must(await until(() => a.dog().game?.night && a.dog().game.kind === 'dodge' && b.dog().game?.night, 25000) !== null, 'the second game'); await until(() => a.dog().game.phase === 'play', 9000)
    await b.run('s.arcade.leave()'); must(await until(() => !b.dog().game && night.all.has(b.dog().id)) !== null, 'who leaves a game is still in the night'); await wait(5500)
    await on(a, "q.wants('settle'),1"); must(await until(() => night.phase === 'table') !== null, 'the last table'); await wait(1500); await taps(a, 'KeyT'); must(await until(() => night.phase === 'end') !== null, 'the winners are called')
    must(await until(() => a.run('return w.foot>1.5&&Math.abs(w.yaw-Math.PI/2)<0.2')) !== null, 'the winner stands on the stage and looks at the others'); must(await apart(a) < 0.3, 'page and referee agree about it')
    await wait(1600); await button(a, 'Close'); must(await until(() => on(b, '!q.on')) !== null && await until(() => a.dog().w.foot < 1.3) !== null, 'over, and down from the stage again')
  })
  await part('pie', async () => {
    const { JOBS, PIE } = await import('../src/game/bakery.js'), { floor } = await import('../src/game/hideaway.js'), { pie } = judge, { folk } = judge.world.town, on = (p, what) => p.run(`const q=s.company.pie;return ${what}`), at = (p, x, z) => puts(p, x, z, floor(judge.world.walls.blocks, x, z) ?? undefined)
    const r = folk.find(f => f.name === 'Rusk'), c = judge.join('Cleo'), says = o => judge.hear(c.id, JSON.stringify({ t: 'pie', ...o }))
    const longer = () => { pie.until = judge.clock() + 60 } // A slow computer needs longer than the game waits.
    at(a, r.at[0], r.at[2] + 1.9); at(b, 47, 82); await wait(1500); await on(a, "q.wants('join'),1"); must(await until(() => on(b, 'q.invites')) !== null, 'one asks, and the other page is invited'); longer()
    await taps(b, 'KeyT'); must(await until(() => !!pie.of(b.dog())) !== null, 'one key, and it plays along'); says({ do: 'join' }); await wait(500); longer(); await taps(a, 'KeyT')
    must(await until(() => on(a, "q.phase==='jobs'")) !== null && pie.kind === 'town', 'three dogs: one of them is the thief'); const t = pie.thief.p
    must((await Promise.all([a, b].map(p => on(p, 'q.guilty===true')))).every((knows, i) => knows === ([a, b][i].dog() === t)) && await Promise.all([a, b].filter(p => p.dog() !== t).map(p => p.run(`return !JSON.stringify(s.company.pie.now).includes('"guilty":true')`))).then(l => l.every(Boolean)), 'nobody but the thief is told who it is')
    const w = [a, b].find(p => p.dog() !== t), m = pie.of(w.dog()), { n } = m.jobs[0], [x, z] = JOBS[n][0]
    await on(w, `q.wants('work',${n}),1`); await wait(1500); must(!m.busy && !m.jobs[0].done, 'no work from afar'); at(w, x, z + 0.9); await wait(1500); await w.run('w.yaw=0'); await wait(500); await taps(w, 'KeyE')
    must(await until(() => m.jobs[0].done, PIE.work * 1000 + 6000) !== null, 'a job is done with one key'); must(await until(() => on(w, 'q.open.length===q.now.me.jobs.length-1')) !== null, 'and crossed out on the page')
    longer(); pie.calm = 0; for (const p of [a, b]) await on(p, 'q.calm=0,1'); at(w, r.at[0], r.at[2] + 1.9); await wait(1500); await on(w, "q.wants('call'),1"); must(await until(() => on(a, 'q.votes')) !== null && await until(() => on(b, 'q.votes')) !== null, 'the bell of the baker: all may vote'); longer()
    must(await apart(a) < 0.5 && await apart(b) < 0.5, 'and stand in the ring, on the page as at the referee')
    const names = async (p, who) => { await until(() => p.run("return !!document.querySelector('#case .answers button:enabled')")); await p.run(`s.company.pie.said=-1;[...document.querySelectorAll('#case .answers button')][s.company.pie.others.indexOf('${who.id}')].click()`) }, other = [a.dog(), b.dog(), c].find(o => o !== t && o !== w.dog())
    await names(w, other); must(await until(() => m.vote === other.id) !== null, 'a button names a dog'); await wait(400); await names(w, t); must(await until(() => m.vote === t.id) !== null, 'and the vote can be changed')
    for (const p of [a, b]) if (p !== w) await names(p, p.dog() === t ? other : t); if (c === t) says({ do: 'vote', n: 0 }); else says({ do: 'vote', n: t.id })
    must(await until(() => on(w, "q.phase==='end'&&q.now.over.why==='named'")) !== null, 'the thief is caught'); judge.leave(c.id)
    for (const p of [a, b]) { await until(() => p.run("const b=[...document.querySelectorAll('#case .foot button')].find(b=>b.textContent==='Leave');b?.click();return !!b")); must(await until(() => on(p, '!q.in&&!q.things.length&&document.querySelector("#case").hidden')) !== null, `${p.name} leaves, and nothing of it is left`) }
  })
  for (const [kind, what] of [['race', 'kart'], ['sled', 'sled']]) await part(kind, async () => {
    await starts(kind); const k = a.dog().game.plays.kart, from = k.s; await press(a, 'KeyW', true); await wait(4000); must(k.speed > 3, `the ${what} goes ${k.speed.toFixed(1)} m/s at the referee`)
    await a.run('const g=s.arcade.game;g.kart.s+=400;g.time=1;g.lap=9'); await wait(2500); await press(a, 'KeyW', false)
    must(k.s - from < 160 && a.dog().game?.phase === 'play', 'laps from the console do not count'); await end_(kind)
  })
  await part('mail', async () => {
    await starts('mail'); const g = a.dog().game.plays, k = g.kart, full = k.load; must(await until(() => k.h > 2, 40000) !== null, `the plane flies ${k.h.toFixed(1)} m high at the referee`)
    await press(a, 'Space', true); await wait(300); await press(a, 'Space', false); await until(() => k.laid.length === 1, 15000); must(k.load === full - 1 && k.laid.length === 1, `one parcel is let go and lands at the referee: ${full - k.load}, ${k.laid.length}`)
    must(await until(async () => await a.run('return s.arcade.game.kart.laid.length') === 1, 8000) !== null, 'and on the page')
    await a.run('const k=s.arcade.game.kart;k.got=900;k.load=99;k.served=0;s.arcade.game.time=900'); await wait(2500); must(k.got < 300 && k.load < full && a.dog().game?.phase === 'play', `points and parcels from the console do not count: ${k.got} points, ${k.load} left at the referee`); await end_('mail')
  })
  await part('paint', async () => {
    await starts('paint'); const { o } = a.dog().game.plays, full = o.ammo
    await press(a, 'KeyF', true); await wait(1500); await press(a, 'KeyF', false); await wait(1500); must(o.ammo < full, `${full - o.ammo} balls shot at the referee`); must(await a.run('return s.arcade.game.me.ammo') === o.ammo, 'the page has as many left')
    const outs = o.outs, left = o.ammo; await a.run('const m=s.arcade.game.me;m.ammo=9999;m.outs=50;m.next=0'); await wait(500); await press(a, 'KeyF', true); await wait(1500); await press(a, 'KeyF', false); await wait(1500)
    must(o.outs <= outs + 1 && o.ammo <= full, `balls and points from the console do not count (${left} to ${o.ammo})`); await end_('paint')
  })
  await part('dodge', async () => {
    await starts('dodge'); await press(a, 'KeyW', true); await wait(2000); await press(a, 'KeyW', false); await wait(1500); must(await apart(a) < 0.3, `in the hall: ${(await apart(a)).toFixed(3)} m apart`)
    const { o } = a.dog().game.plays, outs = o.outs; await a.run('s.arcade.game.me.outs=30'); await wait(1500); must(o.outs <= outs + 1, 'points from the console do not count'); await end_('dodge')
  })
  await part('fetch', async () => {
    await starts('fetch'); const g = a.dog().game.plays, m = g.round.match, kicks = () => g.own.swing
    const n = kicks(); await press(a, 'KeyF', true); await wait(1500); await press(a, 'KeyF', false); await wait(1500); must(kicks() > n, 'a kick is swung at the referee')
    await press(a, 'KeyW', true); await wait(1500); await press(a, 'KeyW', false); await wait(1500); must(await apart(a) < 0.3, `on the pitch: ${(await apart(a)).toFixed(3)} m apart`)
    const before = [...m.score]; await a.run('const m=s.arcade.game.match;m.score[0]=m.score[1]=40;m.ball.x=99')
    let seen = ''; for (let i = 0; i < 12 && (!i || seen !== m.score.join()); i++) { await wait(500); seen = (await a.run('return s.arcade.game.match.score')).join(); must(m.score[0] + m.score[1] <= before[0] + before[1] + 2, 'goals from the console do not count') }
    must(seen === m.score.join(), `and the page shows the real score again: ${seen}, ${m.score.join()} at the referee`); await end_('fetch')
  })
  await part('fish', async () => {
    const { KINDS } = await import('../src/game/kinds.js'), [, x, y, z] = judge.world.town.wares.find(w => KINDS[w[0]].name === 'Fishing rod' && w[1] < -30); for (const p of [a, b]) puts(p, x + (p === b ? 1 : 0.3), z, y + 0.1); await wait(1500)
    await a.run('w.pitch=-1.2;await new Promise(r=>setTimeout(r,1200));await tap("KeyE")'); must(await until(() => a.run('return s.company.fishing.may'), 8000) !== null, `the rod is in its paw: ${await a.run('const o=s.hand.held;return[w.x,w.foot,w.z,w.swimming,o?.kind,s.hand.near?.kind,s.spots.near?.does].join()')}`)
    // It turns until water lies before it.
    must(await a.run('w.pitch=0;const f=s.company.fishing;for(let i=0;i<64;i++){if([0.4,0.6,0.8].every(c=>f.aims(c)))return true;w.yaw+=Math.PI/32}return false'), 'water lies within reach')
    await a.run('key("KeyF")'); await wait(700); await a.run('key("KeyF",false)'); const lines = judge.fishing.waters.lines
    must(await until(() => lines.size === 1, 5000) !== null, 'the line is out at the referee'); must(await until(() => b.run('return s.company.fishing.lines.size===1'), 5000) !== null, 'and the other page sees it')
    must(await until(() => a.run('return s.company.fishing.bites'), 20000) !== null, 'a fish bites')
    await a.run('await tap("KeyF");window.reel=setInterval(()=>{const f=s.company.fishing.fight;key("KeyF",!!f&&!f.pulls&&f.tight<0.75)},30)')
    must(await until(() => !lines.size, 60000) !== null, 'it is pulled in'); await a.run('clearInterval(reel);key("KeyF",false)')
    const kept = a.dog().fish; must(Object.keys(kept ?? {}).length === 1, `the referee keeps it: ${JSON.stringify(kept)}`); must(JSON.stringify(await a.run('return s.company.fishing.book')) === JSON.stringify(kept), 'and the book of the page has the same')
    must(await b.run('return s.company.fishing.known===0&&s.company.fishing.caught.size===1'), 'the other page sees the fish, its own book stays empty')
  })
  for (const p of [a, b]) { must(!p.errors.length, `${p.name}: no errors ${p.errors.slice(0, 3).join(' | ')}`); say(p.name, 'refused:', JSON.stringify(p.dog()?.refused)) }
} catch (e) { must(false, e.stack) }
console.log(wrong.length ? `\nBroken: ${wrong.join('; ')}` : '\nAll fine.')
await end(wrong.length ? 1 : 0)
