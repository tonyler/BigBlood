// node check/trial.mjs keys|land|night [folder]: the published game with real papers on Solana's test network. Wallets made for this only lie in `folder`.
//  land: rents a plot, pays for a small building on it, and throws it away. night: a Cup Night with prizes, from the plan to the wallets.
// Two whole pages in a valley of their own. It costs test SOL and needs up to fifteen minutes. Not part of npm test.
process.env.FLAGS = '--host-resolver-rules= --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows ' + (process.env.FLAGS ?? '')
const { existsSync, mkdirSync, readFileSync, writeFileSync } = await import('node:fs'), { randomBytes } = await import('node:crypto'), { purse } = await import('../tests/devnet.js'), { unbase58 } = await import('../src/game/chain.js')
const [what, folder = `${process.env.HOME}/sunvale/devnet/trial`] = process.argv.slice(2), HOME = 'https://tonyler.github.io/BigBlood/'
mkdirSync(folder, { recursive: true, mode: 0o700 })
const mine = name => { const at = `${folder}/${name}.json`; if (!existsSync(at)) { const seed = randomBytes(32); writeFileSync(at, JSON.stringify([...seed, ...unbase58(purse(seed).at)]), { mode: 0o600 }) } return purse(Buffer.from(JSON.parse(readFileSync(at)).slice(0, 32))) }
const host = mine('host'), guest = mine('guest'), tenant = mine('tenant')
if (what === 'keys') { for (const [n, w] of Object.entries({ host, guest, tenant })) console.log(n, w.at); process.exit(0) }
const { page, end, within } = await import('./chrome.mjs'), { wallet } = await import('./purse.mjs'), { builds, press, weigh } = await import('../src/game/works.js'); within(18)
const begun = Date.now(), wait = ms => new Promise(r => setTimeout(r, ms)), say = (...a) => console.log(((Date.now() - begun) / 1000).toFixed(0).padStart(4) + 's', ...a)
let bad = 0; const must = (ok, w) => { say(ok ? 'fine:  ' : 'BROKEN:', w); if (!ok) bad++; return ok }
const sol = async w => { for (let i = 0; i < 6; i++) { try { const r = await (await fetch('https://api.devnet.solana.com', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getBalance', params: [w.at, { commitment: 'confirmed' }] }) })).json(); if (r.result) return r.result.value / 1e9 } catch { /* again */ } await wait(2000) } return NaN }
const word = randomBytes(5).toString('hex')
async function enters(name, w) {
  const p = await page('low', word, 'about:blank#', true); p.name = name
  await p.ask('Page.addScriptToEvaluateOnNewDocument', { source: wallet(w) }); await p.ask('Page.navigate', { url: `${HOME}?quality=low&valley=check${word}` }); await wait(1500)
  await p.until('return!!window.sunvale', 300, name + ' loads'); await p.ask('Emulation.setFocusEmulationEnabled', { enabled: true }); await p.ask('Emulation.setDeviceMetricsOverride', { width: 1100, height: 620, deviceScaleFactor: 1, mobile: false })
  await p.run(`window.s=sunvale;window.w=s.walker;blind(true);await __step(3);const f=document.querySelector('#name');f.querySelector('input').value='${name}';f.requestSubmit();await __step(3)
    let t=performance.now();setInterval(()=>{const n=performance.now();if(n-t<30)return;__now(Math.min(100,n-t));t=n},8)
    window.key=(code,on=true)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}))
    window.finds=text=>[...document.querySelectorAll('#land button')].find(b=>b.textContent.includes(text)&&b.offsetParent&&!b.disabled);window.press=text=>{const b=finds(text);if(!b)throw Error('no button '+text+', but '+[...document.querySelectorAll('#land .detail button')].map(b=>b.textContent));b.click()};window.about=()=>document.querySelector('#land .detail')?.textContent??'';window.word=()=>document.querySelector('#land .said')?.textContent??''
    window.walks=async(x,z,near,secs)=>{const t0=performance.now();let best=1e9,since=t0,side=0,until=0;key('KeyW');try{while(performance.now()-t0<secs*1000){const dx=x-w.x,dz=z-w.z,d=Math.hypot(dx,dz),n=performance.now();if(d<near)return true;if(d<best-.4){best=d;since=n}
      if(n-since>1500&&n>until){side=side>0?-1.2:1.2;until=n+1200+Math.random()*1500;since=n+1500;best=d+3;key('Space');setTimeout(()=>key('Space',false),150)}w.yaw=Math.atan2(dx,-dz)+(n<until?side:0);await new Promise(r=>setTimeout(r,50))}return false}finally{key('KeyW',false)}}`)
  await p.until('return s.company.net.up', 60, name + ' reaches the referee'); say(name, 'is in'); return p
}
const looks = async (p, plot) => { await p.run(`s.land.show('${plot}')`); await p.until('return !!s.land.chained&&!!s.land.book&&!s.land.waits', 40, 'the book of the chain') }
const joins = async (p, plot = 'sunvale-r-009') => { await looks(p, plot); await p.run(`press('Connect a wallet')`); await p.until(`return !!finds('Sun Purse')`, 15, 'the wallet'); await p.run(`press('Sun Purse')`); await p.until('return !!s.land.book?.wallet', 40, 'the wallet is known'); say(p.name, 'has a wallet') }
const all = {
  async land() {
    const PLOT = process.env.PLOT ?? 'sunvale-r-009', before = await sol(tenant), p = await enters('Tenant', tenant); say('has', before, 'test SOL')
    await joins(p, PLOT); await looks(p, PLOT); say(await p.run('return about().slice(0,260)'))
    await p.until(`return !!finds('Rent for')`, 20, 'it can be rented'); await p.run(`press('Rent for')`); await wait(500); say('then', await p.run(`return [...document.querySelectorAll('#land .detail button')].map(b=>b.textContent).join(' | ')`))
    await p.run(`press('Yes, for')`)
    for (let i = 0, last = ''; i < 90; i++) { const now = await p.run('return word()'); if (now !== last) say('reads:', last = now); if (/yours/.test(now)) break; await wait(700) }
    must(await p.run(`const v=s.land.book.plots['${PLOT}'];return !!v&&v.until>0&&!v.owner||/yours/.test(word())`), 'rented'); const rented = await sol(tenant); say('paid', (before - rented).toFixed(6))
    const list = [{ do: 'box', at: [0, 0, 0], size: [2, 0.5, 1], paint: 'planks b98a58' }], size = [3, 1.5, 3], made = weigh(list, size), price = builds(made.parts), text = await press(list); say('a building for', price / 1e9, made.wrong)
    const how = await p.run(`try{const text=${JSON.stringify(text)};await s.land.wants({do:'part',i:0,of:1,text});window.told=[];await s.land.pays({do:'build',plot:'${PLOT}',title:'Trial bench',at:[0,0],turn:0,size:${JSON.stringify(size)},price:${price},data:text},t=>told.push(t));return 'done'}catch(e){return e.message+' '+told}`)
    must(how === 'done', `paid building: ${how}`); await wait(3000); const built = await sol(tenant); say('paid', (rented - built).toFixed(6)); must(rented - built > price / 1e9 && rented - built < price / 1e9 + .02, 'the price and the room on the chain, nothing else')
    const mineNow = JSON.parse(await p.run(`return JSON.stringify((await s.land.wants({do:'works',plot:'${PLOT}'})).standing.find(w=>w.title==='Trial bench')??null)`)); must(!!mineNow, 'it stands in the book ' + JSON.stringify(mineNow)?.slice(0, 200))
    if (mineNow) { const down = await p.run(`try{await s.land.pays({do:'scrap',work:${JSON.stringify(mineNow.work)},asset:${JSON.stringify(mineNow.asset)}},()=>{});return 'gone'}catch(e){return e.message}`); must(down === 'gone', 'taken down again: ' + down); await wait(3000); say('that gave back', (await sol(tenant) - built).toFixed(6)) }
    must(!p.errors.length, 'errors: ' + (p.errors.slice(0, 3).join(' | ') || 'none'))
  },
  async night() {
    const before = [await sol(host), await sol(guest)], [a, b] = await Promise.all([enters('Host', host), enters('Guest', guest)]); say('have', before)
    await joins(a); await a.run(`document.querySelector('#land header [data-key=close]')?.click()`)
    for (const [p, z] of [[a, 103.4], [b, 104.6]]) for (let n = 0; n < 4 && !await p.run('return s.company.hall.inside'); n++) { await p.run('return walks(-19,103.4,1.2,60)'); await p.run(`return walks(-31,${z},1.2,15)`); await p.run(`return walks(-38,${z},1.2,15)`) }
    if (!must(await a.run('return s.company.hall.inside') && await b.run('return s.company.hall.inside'), 'both are in the town hall')) { for (const p of [a, b]) say(p.name, await p.run('return[w.x,w.foot,w.z]')); return }
    await a.run('for(let i=0;i<100&&!s.company.night.prizes;i++){s.company.night.purses?.();await new Promise(r=>setTimeout(r,100))}'); await a.run('await s.company.night.prizes.plans(()=>{})'); say('may', JSON.stringify(await a.run('return s.company.night.prizes.may')), await a.run('return s.company.night.prizes.bars'))
    await a.run(`const n=s.company.night,plan={title:'Trial Cup',games:[['race','harvest']],points:'all',double:false,soon:0};n.prizes.deals.set(plan,{split:'own',pot:3e7,places:2,own:['0.02','0.01']});n.prizes.opening(plan);n.opens(plan)`)
    const stand = p => p.run('const n=s.company.night;return JSON.stringify({phase:n.now.phase,pot:n.now.pot&&{is:n.now.pot.is,live:n.now.pot.live,in:n.now.pot.in,my:n.now.pot.my,why:n.now.pot.why,pays:n.now.pot.pays},says:n.prizes?.says,me:!!n.now.me})')
    const pot = async (p, is, secs) => { for (let i = 0, last = ''; i < secs; i++) { const now = await stand(p); if (now !== last) say(p.name, last = now); if (is(JSON.parse(now))) return true; await wait(1000) } return false }
    await b.until("return s.company.night.now.phase==='open'", 20, 'the guest sees the night'); await b.run("s.company.night.wants('join')")
    if (!must(await pot(a, n => n.pot?.is === 'open', 90), 'the prizes are locked on Solana')) return
    must(await pot(b, n => /ticket is in this browser/.test(n.says), 30), 'the guest plays with a ticket, without a wallet'); say('host paid', (before[0] - await sol(host)).toFixed(6))
    if (!await a.run('return!!s.company.night.now.me')) await a.run("s.company.night.wants('join')"); await wait(1500); await a.until('return !s.company.night.prizes.holds', 60, 'the host may begin')
    say('before', await a.run('const n=s.company.night;return JSON.stringify([n.now.phase,n.now.count,n.now.by,n.now.pot,n.hosts])')); await a.run('s.company.night.goes()'); await pot(a, n => n.phase === 'play', 75); say('then', await a.run('const n=s.company.night;return JSON.stringify([n.now.phase,n.now.count,n.now.pot,s.arcade.kind,s.arcade.phase,!!s.arcade.away])'))
    for (const p of [a, b]) { await p.until('return s.company.night.now.phase==="play"&&!!s.arcade.away', 90, p.name + ' plays'); await p.run(`const {driver}=await import('${HOME}v3/src/game/kart.js'),r=s.arcade.games.race;let to,way;const now={},hold=(k,on)=>{if(!!now[k]!==on)key(k,now[k]=on)};window.drives=setInterval(()=>{if(!r.stage?.way)return;if(way!==r.stage.way)to=driver({way:way=r.stage.way,lane:0,skill:${p === a ? .8 : 1},forks:false});const {gas,steer,brake}=to(r.kart,.03);hold('KeyW',s.arcade.phase==='play'&&gas>0);hold('KeyD',steer>.3);hold('KeyA',steer<-.3);hold('Space',!!brake)},30)`) }
    for (let i = 0; i < 2; i++) { await wait(12000); for (const p of [a, b]) say(p.name, 'is at', await p.run('const r=s.arcade.games.race;return JSON.stringify([r.kart.at,r.kart.falls,s.arcade.phase])')) }
    must(await pot(a, n => n.phase !== 'play', 490), 'the race is over'); for (const p of [a, b]) await p.run('clearInterval(drives)'); say('points', await a.run('return JSON.stringify(s.company.night.now.top)'))
    if (await a.run("return s.company.night.now.phase==='table'")) await a.run('s.company.night.goes()')
    must(await pot(a, n => ['wait', 'pay'].includes(n.pot?.is), 90), 'the result is on Solana'); await pot(b, n => n.pot?.my, 20)
    await joins(b); await b.run('await s.company.night.prizes.looks()'); say('guest has won', JSON.stringify(await b.run('return s.company.night.prizes.won')))
    const low = await sol(host); await pot(a, n => n.pot?.my?.[2] || !n.phase, 400); await wait(3000); must(await sol(host) - low > .0199, 'the host is paid by itself'); await b.run('await s.company.night.prizes.looks()')
    const got = await b.run(`const p=s.company.night.prizes,w=p.won?.[0];if(!w)return 'nothing won';if(w.paid)return 'paid already';p.takes(w);for(let i=0;i<90&&!w.paid;i++)await new Promise(r=>setTimeout(r,1000));return w.paid?'paid':'not paid: '+(document.querySelector('#land .said')?.textContent??'')`); must(/^paid/.test(got), 'the guest takes the prize: ' + got); await wait(3000)
    say('in the end: host', (await sol(host) - before[0]).toFixed(6), 'guest', (await sol(guest) - before[1]).toFixed(6)); for (const p of [a, b]) must(!p.errors.length, p.name + ' errors: ' + (p.errors.slice(0, 3).join(' | ') || 'none'))
  }
}
try { await all[what]() } catch (e) { must(false, e.stack) }
say(bad ? `${bad} BROKEN` : 'all fine'); await end(bad ? 1 : 0)
