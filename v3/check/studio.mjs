// node check/studio.mjs: one player buys a plot and builds on it in a real Chrome, another one stands before it and sees it go up.
// What it costs is paid on a made-up Devnet (tests/devnet.js), by a wallet that signs for real (purse.mjs).
// In place of Claude somebody answers who only knows the examples (src/world/samples.js); nothing is billed. Not part of npm test.
// PICTURES=folder: what it looks like at every step.
process.env.FLAGS = '--host-resolver-rules= ' + (process.env.FLAGS ?? '')
const { writeFileSync } = await import('node:fs'), { hand } = await import('../server/copy.js'), { serve } = await import('../server/serve.js'), { Office } = await import('../server/land.js'), { SAMPLES } = await import('../src/world/samples.js'), { PLOTS } = await import('../src/world/plots.js'), { piece } = await import('../src/game/works.js'), { page, end, within } = await import('./chrome.mjs')
const { randomBytes } = await import('node:crypto'), { Deeds } = await import('../server/deeds.js'), { Registry } = await import('../server/registry.js'), { Solana } = await import('../server/solana.js'), { devnet, purse } = await import('../tests/devnet.js'), { wallet } = await import('./purse.mjs'), { Buildings, keyIn } = await import('../server/buildings.js')
within(45)
const REX = purse(randomBytes(32)), BO = purse(randomBytes(32)), net = await devnet({ rich: [REX.at, BO.at] }), chain = new Solana({ fetch: net.fetch }), buildings = new Buildings({ chain, key: keyIn(null) }), has = (who = REX.at) => net.has.get(who)
net.office ??= buildings.me; net.has.set(buildings.me, 1e8); const deeds = new Deeds({ registry: new Registry({ ids: PLOTS.map(p => p.id), chain }), buildings }).starts();
// Where a page asks Solana itself, it asks the made-up one: by way of this server, and nobody notices.
const solana = async (q, r) => { let body = ''; for await (const c of q) body += c; const a = await net.fetch('', { method: 'POST', body }); r.writeHead(200, { 'content-type': 'application/json' }).end(await a.text()) }
const office = new Office({ deeds }), wrong = [], begun = Date.now(), wait = ms => new Promise(r => setTimeout(r, ms)); buildings.starts(); setInterval(() => { deeds.asked = [] }, 1000).unref() // nobody is as quick as this check
const say = (...a) => console.log(`${((Date.now() - begun) / 1000).toFixed(0).padStart(4)}s`, ...a), must = (ok, what) => { say(ok ? 'fine:  ' : 'BROKEN:', what); if (!ok) wrong.push(what) }
const HEADS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, asked = []
// It answers from the page's own address: the page may talk to nobody else but the real one (scripts/guard.mjs).
const claude = async (q, r) => {
  if (q.method === 'OPTIONS') { r.writeHead(204, HEADS).end(); return }
  let body = ''; for await (const c of q) body += c
  const m = JSON.parse(body), has = m.messages.at(-1).content, last = Array.isArray(has) ? has.map(b => b.text ?? '').join('') : has; asked.push({ key: q.headers.authorization, text: last, has })
  if (/wrong/.test(q.headers.authorization)) { r.writeHead(401, { ...HEADS, 'content-type': 'application/json' }).end('{"type":"error","error":{"type":"authentication_error","message":"no"}}'); return }
  r.writeHead(200, { ...HEADS, 'content-type': 'text/event-stream' })
  const e = (type, more) => r.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...more })}\n\n`), lines = /flag/.test(last) ? [{ do: 'bar', from: [0, 5.6, 0], to: [0, 5.78, 0], r: 0.04, paint: 'metal 8a8f96' }, { do: 'ball', at: [0, 4.7, 4], r: 0.12, paint: 'metal f3bf2b' }] : [{ do: 'title', text: 'Red cottage' }, ...SAMPLES[0].list]
  e('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: m.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 900, output_tokens: 1 } } }); await wait(1500)
  // First it looks for pictures: the page asks the real library for them.
  if (/red roof/.test(last)) {
    e('content_block_start', { index: 0, content_block: { type: 'tool_use', id: 't1', name: 'find_pictures', input: {} } }); e('content_block_delta', { index: 0, delta: { type: 'input_json_delta', partial_json: '{"words":"thatched cottage"}' } }); e('content_block_stop', { index: 0 }); await wait(1200)
    e('message_delta', { delta: { stop_reason: 'tool_use', stop_sequence: null }, usage: { output_tokens: 60 } }); e('message_stop', {}); r.end(); return
  }
  e('content_block_start', { index: 0, content_block: { type: 'text', text: '' } })
  for (const p of lines) { e('content_block_delta', { index: 0, delta: { type: 'text_delta', text: JSON.stringify(p) + '\n' } }); await wait(60) }
  e('content_block_stop', { index: 0 }); e('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 6000 } }); e('message_stop', {}); r.end()
}
const plot = PLOTS.find(p => p.name === 'East Gate 3'), [x0, z0, x1, z1] = plot.at, middle = [(x0 + x1) / 2, (z0 + z1) / 2]
let first, other
try {
  const place = await serve({ port: 0, most: 4, slow: true, hand: (q, a) => q.url.startsWith('/claude/') ? claude(q, a) : q.url === '/solana' ? solana(q, a) : hand(q, a), office })
  const enters = async (p, name, wide, high) => {
    await p.until('return!!window.sunvale', 330, 'the page'); await p.ask('Emulation.setFocusEmulationEnabled', { enabled: true }); await p.ask('Emulation.setDeviceMetricsOverride', { width: wide, height: high, deviceScaleFactor: 1, mobile: false })
    await p.run(`window.s=sunvale;await __step(3);const f=document.querySelector('#name');f.querySelector('input').value='${name}';f.requestSubmit();await __step(3);blind(true);{const f=window.fetch;window.fetch=(u,o)=>f(String(u)==='https://api.devnet.solana.com'?'/solana':u,o)}let t=performance.now();setInterval(()=>{const n=performance.now();if(window.stays||n-t<40)return;__now(Math.min(100,n-t));t=n},8)
      window.press=(k,at='#studio')=>{const b=[...document.querySelectorAll(at+' [data-key]')].find(b=>b.dataset.key===k);if(!b||b.disabled)throw Error('no button '+k);b.click()};window.said=()=>document.querySelector('#studio .said')?.textContent??''
      window.writes=(q,v)=>{const i=document.querySelector('#studio '+q);i.value=v;i.oninput?.();i.onchange?.()}`)
    await p.until('return s.company.net.up', 120, 'the referee'); say(name, 'is in')
  }
  const comes = async (name, wide, high, alone) => {
    const p = await page('low', '', `http://127.0.0.1:${place.port}/`, alone); await enters(p, name, wide, high)
    p.shot = async what => { if (!process.env.PICTURES) return; await p.run('window.stays=true;blind(false);s.view.valley.sunAt=null;await __step(1)'); const { data } = await p.ask('Page.captureScreenshot', { format: 'png' }); await p.run('blind(true);window.stays=false'); writeFileSync(`${process.env.PICTURES}/${name}-${what}.png`, Buffer.from(data, 'base64')) }
    return p
  }
  const a = await comes('Rex', 1100, 640), b = await (first = a, a.run('window.stays=true'), comes('Bo', 640, 360, true)); other = b; await a.run('window.stays=false')
  const links = async (a = first, who = REX) => {
    await a.run(wallet(who)); await a.run(`s.land.show('${plot.id}')`); await a.until('return !!s.land.chained&&!!s.land.book', 120, 'the book'); if (await a.run('return !!s.land.book.wallet')) return
    await a.run("press('connect','#land')"); await a.until("return [...document.querySelectorAll('#land button')].some(b=>/Sun Purse/.test(b.textContent))", 20, 'the wallet')
    await a.run("[...document.querySelectorAll('#land button')].find(b=>/Sun Purse/.test(b.textContent)).click()"); await a.until('return !!s.land.book.wallet', 60, 'the wallet is known');
  }
  await links(); await a.run(`s.land.hide();s.land.show('${plot.id}')`); await a.until("return !!document.querySelector('#land [data-key=buy]')", 60, 'the offer'); await a.run("press('buy','#land')"); await a.run("press('buy','#land')")
  await a.until("return !!document.querySelector('#land [data-key=build]')", 90, 'the button').catch(async e => { throw Error(e.message + ' It says: ' + await a.run("return document.querySelector('#land').innerText")) }); must(true, 'the plot is bought'); await a.run("press('build','#land')")
  await a.until('return s.studio?.open&&!!s.studio.standing&&s.studio.k===1', 120, 'the studio'); await wait(1500); await a.shot('1-home')
  await a.run(`s.studio.base=location.origin+'/claude';press('new');press('by claude');s.studio.draft.size=[8.4,5.8,8.4];s.studio.changed();press('ask')`); must(/Say first/.test(await a.run('return said()')), 'it asks what it shall be')
  await a.run("writes('textarea','A cottage with a red roof');press('ask')"); must(/need a key/.test(await a.run('return said()')), 'it asks for the key')
  await a.run("writes('input[type=password]','wrong');press('ask')"); await a.until("return/does not know this key/.test(said())", 120, 'the wrong key'); must(true, 'a wrong key is named')
  // A picture of one's own goes along, and Claude may look for more.
  await a.run("press('back')").catch(() => a.run("s.studio.backs()")); await a.until("return !!document.querySelector('#studio .brought input')", 20, 'the place for pictures')
  await a.run("const b=await(await fetch('title.webp')).blob(),t=new DataTransfer();t.items.add(new File([b],'mine.webp',{type:b.type}));const i=document.querySelector('#studio .brought input');i.files=t.files;i.onchange()"); await a.until("return !!document.querySelector('#studio .picture img')?.naturalWidth", 20, 'the picture'); must(true, 'a picture is brought along'); await a.shot('1b-picture'); await a.run('s.studio.turnsTo("key")')
  await a.run("writes('input[type=password]','sk-test');press('ask')"); await a.until('return/looking up “thatched/.test(said())', 60, 'it looks something up'); must(true, 'it says: ' + await a.run('return said()')); await a.shot('1c-looks')
  await a.until('return s.studio.job?.n>12||/There it is/.test(said())', 120, 'the first pieces'); await a.shot('2-grows')
  await a.until("return/There it is/.test(said())", 120, 'all pieces'); must((await a.run('return s.studio.draft.list.length')) === SAMPLES[0].list.length, 'all of its pieces are there'); must(asked.at(-1).key === 'Bearer sk-test' && asked.at(-2).text.includes('red roof'), 'with the player’s own key'); must(asked.at(-2).has[0]?.source?.media_type === 'image/jpeg', 'with the player’s picture'); const seen1 = [asked.at(-1).has[0].content].flat().filter(b => b.type === 'image').length; must(seen1 === 3, `and ${seen1} pictures from the library`); must((await a.run('return s.studio.draft.looks?.length')) > 0, 'what it looked at is known')
  must((await b.run('return Object.keys(s.neighbours.of).length')) === 0, 'nobody else sees the plan')
  // A hand on the house pulls it, a hand beside it turns the view.
  await a.ask('Page.bringToFront'); await a.run("window.hand=[];for(const t of ['down','move','up','cancel'])s.studio.stage.addEventListener('pointer'+t,e=>hand.push(t+' '+e.clientX+' '+e.clientY+(s.studio.hands.get(e.pointerId)?.takes?' holds':'')))")
  const mouse = (type, x, y) => a.ask('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 })
  const drags = async (from, to) => { await mouse('mousePressed', ...from); for (let i = 1; i <= 8; i++) { await mouse('mouseMoved', from[0] + (to[0] - from[0]) * i / 8, from[1] + (to[1] - from[1]) * i / 8); await wait(40) } await mouse('mouseReleased', ...to) }
  const centre = await a.run('return [(innerWidth-s.studio.panel.offsetWidth)/2,innerHeight*0.55]'), sees = () => a.run('return [...s.studio.draft.at,s.studio.view.turn]')
  const was = await sees(); await drags(centre, [centre[0] + 90, centre[1] - 30]); const moved = await sees(); must(Math.hypot(moved[0] - was[0], moved[1] - was[1]) > 1 && moved[2] === was[2], `dragged from ${was.slice(0, 2)} to ${moved.slice(0, 2)}`); if (moved[0] === was[0]) say(await a.run('return JSON.stringify([hand,!!s.studio.job,s.studio.busy,s.studio.hands.size,s.studio.k])'))
  await drags([40, 600], [160, 600]); const turned = await sees(); must(turned[2] !== moved[2] && turned[0] === moved[0], 'the view turns, the house stays'); await a.shot('3-moved')
  // Out of the studio the plan stays on the land, for Rex alone; also after the game was left and entered again.
  const stands = async what => { await a.until(`return !s.studio?.open&&s.neighbours.drafts.has('${plot.id}')&&s.view.works.all.has('${plot.id}')`, 60, what); must(await a.run(`return !s.neighbours.estate.plots.has('${plot.id}')`), what) }
  await a.run("press('close')"); await stands('the plan stays on the land, without walls'); must((await b.run('return Object.keys(s.neighbours.of).length')) === 0, 'and nobody else sees it')
  await a.run('location.reload()').catch(() => {}); await wait(1500); await enters(a, 'Rex', 1100, 640); await links(); await a.run('s.land.hide()')
  await stands('it is there again after leaving the game')
  await a.run(`window.holds=setInterval(()=>s.stand(${middle[0]},${plot.at[3] + 6}),20)`); await a.until("return /only a plan/.test(document.querySelector('#chat').textContent)", 30, 'the word about the plan').then(async () => must(true, 'it says: ' + await a.run("return document.querySelector('#chat').textContent"))); await wait(1500); await a.shot('3b-plan'); await a.run('clearInterval(window.holds)')
  await a.run(`s.land.show('${plot.id}');press('build','#land')`); await a.until('return s.studio?.open&&!!s.studio.standing&&s.studio.k===1', 120, 'the studio again'); await a.run("press('on')"); await a.until('return s.studio.draft?.price>0', 30, 'the plan again'); await a.run('s.studio.base=location.origin+"/claude";s.studio.secret="sk-test"')
  must((await sees()).slice(0, 2).join() === moved.slice(0, 2).join() && (await a.run('return s.studio.draft.list.length')) === SAMPLES[0].list.length, 'and the studio carries on with it')
  await a.run("press('build')"); must(/^Yes, for/.test(await a.run("return document.querySelector('#studio [data-key=build]').textContent")), 'it asks once more')
  const before = has(), income = has(net.TREASURY); let t = Date.now(); await a.run("press('build')"); await a.until("return/stands/.test(said())", 120, 'built'); const price = (has(net.TREASURY) - income) / 1e9, room = (before - has()) / 1e9 - price
  must(price === 0.113, `it cost ${price} SOL`); must(room > 0.004 && room < 0.03, `and ${room.toFixed(5)} SOL lie beside it for its room`); must(Object.keys(net.records).length === 1, 'it is an NFT'); must(office.counts().works === 1, 'the office has it')
  await b.until(`return !!s.neighbours.of['${plot.id}']`, 120, 'told'); must(true, `the other one was told within ${((Date.now() - t) / 1000).toFixed(1)} s`)
  must(await a.run(`return s.view.works.all.has('${plot.id}')`), 'and it never left the picture')
  await a.shot('4-built')
  // Bo walks there, without a new page: it is drawn, and its walls hold.
  const seen = `s.neighbours.estate.plots.has('${plot.id}')`; if (!await b.run('return ' + seen)) await b.until('return ' + seen, +(process.env.WAIT ?? 120), 'put up for the other one')
  must(await b.run(`return s.view.works.all.has('${plot.id}')&&s.walker.walls.blocks.near(${middle[0]},${middle[1]}).length>0`), 'it stands for the other one, walls too')
  const [work] = Object.keys(office.book.works)
  // What Solana says about it, and who else may change it.
  await a.run(`press('more ${work}')`); await a.until("return !!document.querySelector('#studio [data-key^=\"proof \"]')", 20, 'the page of the building'); await wait(1500); await a.shot('4b-more')
  for (let i = 0; i < 30; i++) { await a.run("document.querySelector('#studio [data-key^=\"proof \"]').click()"); await a.until("return document.querySelectorAll('#studio .proof p[role=status]').length>0&&!document.querySelector('#studio .proof button').disabled", 30, 'the answer of Solana'); if (await a.run("return !/still writing down/.test(document.querySelector('#studio .proof').textContent)")) break; await wait(1000) }
  const told = await a.run("return document.querySelector('#studio .proof').innerText"); must(/piece for piece/.test(told), 'Solana says: ' + told.replace(/\s+/g, ' ')); await a.shot('4c-proof')
  await a.run(`const i=document.querySelector('#studio [data-key=editor]');i.value='nobody';i.oninput();press('add')`); must(/no address/.test(await a.run('return said()')), 'nobody is no wallet')
  await a.run(`const i=document.querySelector('#studio [data-key=editor]');i.value='${BO.at}';i.oninput();press('add')`); await a.shot('4d-editors'); await a.run("press('save')"); await a.until("return/Solana has the list/.test(said())", 60, 'the list'); must(Object.values(net.records)[0].editors?.includes(BO.at) ?? true, 'Bo may change it now'); await a.run("press('back')").catch(() => a.run('s.studio.backs()'))
  await links(b, BO); await b.run(`s.land.hide();s.land.show('${plot.id}')`); await b.until("return !!document.querySelector('#land [data-key=build]')", 60, 'the way in for Bo'); await b.shot('4e-sheet'); await b.run("press('build','#land')"); await b.until('return s.studio?.open&&!!s.studio.standing&&s.studio.k===1', 120, 'the studio for Bo'); await wait(1500); await b.shot('4f-lent')
  must(await b.run(`return !!document.querySelector('#studio [data-key="change ${work}"]')&&!document.querySelector('#studio [data-key="pack ${work}"]')&&!document.querySelector('#studio [data-key="clear ${work}"]')&&!document.querySelector('#studio [data-key=new]')`), 'Bo may change it, and no more than that'); await b.run("press('close')"); await b.until('return !s.studio.open&&s.studio.k===0', 20, 'out'); await b.run('s.land.hide()')
  // A change, a nail in the wall for it, and into the store.
  await a.run(`press('change ${work}')`); await a.until('return !!s.studio.draft?.old', 120, 'the change'); await a.run("writes('textarea','Put a little flag on it');press('ask')"); await a.until("return/There it is/.test(said())", 120, 'the change by Claude'); must(asked.at(-1).text.includes('flag'), 'Claude changes what is there')
  const less = await a.run('return s.studio.draft.price'); must(less > 0 && less < 4e7, `the change costs ${less / 1e9} SOL`); await a.run("press('build')"); await a.run("press('build')"); await a.until("return/^Done/.test(said())", 120, 'changed')
  await b.until(`return s.neighbours.estate.of('${plot.id}')===${JSON.stringify(office.book.built()[plot.id])}`, 120, 'the change arrives'); must(true, 'the other one has the change too'); await a.shot('5-changed')
  // Claude goes on while the player walks about, and the bell rings: in the game, and outside of it for whoever looks elsewhere.
  await a.ask('Browser.grantPermissions', { permissions: ['notifications'] }).catch(e => say('no permissions here:', e.message))
  const wishes = async () => { await a.run(`press('change ${work}')`); await a.until('return !!s.studio.draft?.old', 120, 'the change'); await a.run("writes('textarea','One more flag');press('ask');await __step(1)"); must(/Only keep the game open/.test(await a.run("return document.querySelector('#studio').innerText")), 'it says that the game has to stay open'); await a.shot('5b-waits'); await a.run("press('close')") }
  await wishes(); await a.until("return !s.studio.job&&!document.querySelector('#chat').hidden&&/is ready/.test(document.querySelector('#chat').textContent)", 60, 'the bell'); must(true, 'it rings: ' + await a.run("return document.querySelector('#chat').textContent")); await a.shot('5c-rings')
  await a.run(`s.land.show('${plot.id}');press('build','#land')`); await a.until('return s.studio.open&&s.studio.k===1&&!!s.studio.standing', 120, 'in again'); await wishes()
  await a.run("window.was=document.title;window.away=true;Object.defineProperty(document,'hidden',{configurable:true,get:()=>away})"); await a.until("return !s.studio.job&&/is ready/.test(document.title)", 60, 'the tab')
  const outside = await a.run("for(let i=0;i<50;i++){const r=(await navigator.serviceWorker.getRegistrations())[0],n=await r?.getNotifications();if(n?.length)return n[0].title+': '+n[0].body;await new Promise(r=>setTimeout(r,100))}return Notification.permission"); must(/is ready/.test(outside), 'outside the game: ' + outside)
  await a.run("window.away=false;document.dispatchEvent(new Event('visibilitychange'))"); must(await a.run("return document.title===was&&/is ready/.test(document.querySelector('#chat').textContent)"), 'and back in the game it is said again'); await a.run('delete document.hidden')
  await a.run(`s.land.show('${plot.id}');press('build','#land')`); await a.until('return s.studio.open&&s.studio.k===1&&!!s.studio.standing', 120, 'in again')
  // Out of the studio, and in at the door.
  await a.run("press('close')"); await a.until('return !s.studio.open&&s.studio.k===0&&s.watch.over===0', 20, 'out'); must(await a.run("return !document.body.classList.contains('paused')&&s.watch.over===0"), 'back in the valley ' + await a.run("return document.body.className+' '+s.watch.over"))
  await a.run(`s.land.show('${plot.id}');press('build','#land')`); await a.until('return s.studio.open&&s.studio.k===1&&!!s.studio.standing', 120, 'in again'); await a.run(`press('pack ${work}')`); await a.until("return/packed away/.test(said())", 120, 'packed')
  await b.until(`return !${seen}&&!s.view.works.all.has('${plot.id}')`, 120, 'gone'); must(true, 'packed away it is gone for everybody'); await a.until("return !!document.querySelector('#studio .print canvas')", 20, 'the picture of what is packed away'); must(true, 'the store has its picture'); await a.shot('6-packed')
  await a.run(`press('up ${work}')`); await a.until('return !!s.studio.draft', 120, 'the store'); const rest = has(); await a.run("press('build')"); await a.run("const b=document.querySelector('#studio [data-key=build]');if(b&&/^Yes/.test(b.textContent))b.click()"); await a.until("return/stands/.test(said())", 120, 'up again'); must(rest - has() <= 15000, `for nothing but the stamp: ${(rest - has()) / 1e9} SOL`); await b.until('return ' + seen, 120, 'up for the other one'); must(true, 'and up again')
  // As high as one likes: a tower of 120 m, seen whole, at its top and at its foot; paid for, and everybody sees it from far away.
  const storey = [{ do: 'drum', at: [0, 0, 0], r: 2.6, h: 4, sides: 12, paint: 'plaster f3e3c3' }, { do: 'drum', at: [0, 3.7, 0], r: 2.9, h: 0.3, sides: 12, paint: 'tiles c8523c' }, { do: 'group', n: 6, spin: 60, of: [{ do: 'box', at: [0, 1.2, 2.5], size: [0.8, 1.5, 0.2], sharp: true, solid: false, paint: 'glow ffd98a' }] }]
  const tower = [{ do: 'drum', at: [0, -2, 0], r: 2.9, h: 2, sides: 12, paint: 'blocks b8a98a' }, { do: 'group', n: 27, step: [0, 4, 0], of: storey }, { do: 'drum', at: [0, 108, 0], r: 3, top: 0, h: 12, sides: 12, paint: 'tiles c8523c' }]
  await a.run(`press('new');press('by claude');const d=s.studio.draft;d.size[1]=120;s.studio.changed()`); must(/120 m make [\d.,]+/.test(await a.run("return document.querySelector('#studio').innerText")), 'it says what the height costs: ' + await a.run("return document.querySelector('#studio').innerText.match(/As high.*/)?.[0]"))
  await a.run(`const d=s.studio.draft;d.title='Lighthouse';d.size=[6.4,120,6.4];d.at=[6,6];d.list=${JSON.stringify(tower.map(p => piece(p)))};s.studio.at='change';s.studio.changed();s.studio.draw()`); await wait(2500); await a.run('await __step(40)'); await a.shot('7-tower')
  const high = await a.run('return [s.studio.draft.price,s.studio.draft.why]'); must(high[0] > 0.25e9 && high[0] < 0.5e9 && !high[1], `a tower of 120 m costs ${high[0] / 1e9} SOL ${high[1]}`)
  await a.run('Object.assign(s.studio.view,{far:3,tilt:0.9});await __step(60)'); await a.shot('7b-top'); const top = await a.run('return s.watch.eye'); await a.run('Object.assign(s.studio.view,{far:3,tilt:0.06});await __step(60)'); await a.shot('7c-foot'); const foot = await a.run('return s.watch.eye'); must(top > 90 && foot < 15, `one looks at it from ${top.toFixed(0)} m and from ${foot.toFixed(0)} m`)
  await a.run("press('build')"); await a.run("press('build')"); await a.until("return/stands/.test(said())", 120, 'the tower is built'); await b.until(`return s.neighbours.estate.of('${plot.id}')===${JSON.stringify(office.book.built()[plot.id])}`, 120, 'the tower arrives'); must(true, 'the other one has the tower too')
  await a.run("press('close')"); await a.until('return !s.studio.open&&s.studio.k===0', 20, 'out'); await b.run(`window.walks=setInterval(()=>s.stand(${plot.at[0] - 150},${middle[1] + 20},Math.PI/2,0.15),20)`); await b.until(`return s.view.works.all.get('${plot.id}')?.far<190`, 30, 'from afar'); await wait(3000); await b.shot('7d-far')
  const lies = await b.run(`const h=s.view.works.all.get('${plot.id}');return [h.far,h.tall,h.mesh.visible]`); must(lies[1] && lies[2] && lies[0] > 100 && lies[0] < 190, `it is ${lies[0].toFixed(0)} m away and drawn`)
  await b.run(`clearInterval(walks);window.walks=setInterval(()=>s.stand(${plot.at[2] + 6},${middle[1]},-Math.PI/2,0.7),20)`); await wait(4000); const near = await b.run(`return s.view.works.all.get('${plot.id}').far`); must(near < 30, `and at its foot ${near.toFixed(0)} m`); await b.shot('7e-near'); await b.run('clearInterval(walks)')
  // The hut is taken down, and what lay beside it comes back.
  await a.run(`s.land.show('${plot.id}');press('build','#land')`); await a.until('return s.studio.open&&s.studio.k===1&&!!s.studio.standing', 120, 'in again'); const had = has(); await a.run(`press('clear ${work}')`); await a.run(`press('clear ${work}')`); await a.until("return/taken down/.test(said())", 60, 'taken down'); must(has() > had + 1e6, `${((has() - had) / 1e9).toFixed(5)} SOL come back`); await a.shot('8-down'); await a.run("press('close')")
  // Who comes new sees it at once.
  await b.close(); const c = await comes('Cy', 640, 360); await c.until('return s.view.works.all.size===1', 120, 'the late one'); must(true, 'whoever comes later sees it')
  for (const p of [a, c]) must(!p.errors.length, 'errors: ' + (p.errors.slice(0, 3).join(' | ') || 'none'))
  must(!b.errors.length, 'errors: ' + (b.errors.slice(0, 3).join(' | ') || 'none'))
} catch (e) { must(false, e.stack); if (first) say(await first.run("return JSON.stringify([s.studio.panel.innerText,s.studio.busy,s.land.up(),s.land.book?.works,s.studio.standing?.map(w=>w.work),s.studio.of,s.neighbours.of])").catch(String))
  if (other) say('The other one: ' + other.errors.join(' | ') + await other.run("return JSON.stringify({body:document.body.className,at:[s.walker.x,s.walker.z],eye:[s.watch.x,s.watch.z],of:s.neighbours.of,busy:s.neighbours.busy,next:s.neighbours.next,now:performance.now()/1000,still:window.stays,near:s.neighbours.near})").catch(String)) }
await end(wrong.length ? 1 : 0)
