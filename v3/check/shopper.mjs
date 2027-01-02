// node shopper.mjs <folder of the game> <key file that pays> <file of the purse>: a made-up customer buys a medal on Devnet in the real page, wears it, and another player sees it. Then the medal is given to a second throwaway address through the page. What is left comes back.
import { randomBytes } from 'node:crypto'; import { connect, createServer } from 'node:net'; import { readFileSync, writeFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path'
const [game, key, purseFile] = process.argv.slice(2), get = f => import(pathToFileURL(resolve(game, f))), wait = ms => new Promise(r => setTimeout(r, ms))
const { page, end, within } = await get('v3/check/chrome.mjs'), { hand } = await get('v3/server/copy.js'), { serve } = await get('v3/server/serve.js'), { Office } = await get('v3/server/land.js'), { Deeds } = await get('v3/server/deeds.js'), { Registry } = await get('v3/server/registry.js'), { Solana } = await get('v3/server/solana.js'), { Tailor } = await get('v3/server/tailor.js')
const { PLOTS } = await get('v3/src/world/plots.js'), { purse } = await get('v3/tests/devnet.js'), { keyOf, near } = await get('contracts/land/trials/near.mjs'), { sign, toSign, transaction } = await get('v3/src/game/pot.js')
within(6)
const begun = Date.now(); let bad = 0
const must = (ok, what) => { console.log(`${((Date.now() - begun) / 1000).toFixed(0).padStart(4)}s`, ok ? 'fine:  ' : 'BROKEN:', what); if (!ok) bad++ }
const source = readFileSync(resolve(game, 'v3/check/land.mjs'), 'utf8'), wallet = Function('Buffer', 'return ' + /const wallet = ([\s\S]*?dispatchEvent\(e\(\)\)}`)/.exec(source)[1])(Buffer)
const chain = new Solana({}), { sendsMoney } = near('http://127.0.0.1'), boss = keyOf(key), to = keyOf(purseFile).at, c = purse(randomBytes(32)), has = async at => (await chain.accounts([at])).all[0]?.lamports ?? 0
const pays = async (from, at, n) => { const { blockhash, until } = await chain.newest(), tx = transaction({ payer: from.at, steps: [sendsMoney(from, { at }, n)], blockhash }), e = await chain.send(from === c ? c.signs(tx) : sign(tx, from.at, from.signs(toSign(tx))), until); if (e.how !== 'done') throw Error('money: ' + e.how) }
await pays(boss, c.at, 3e7)
try {
  const log = (...a) => console.log('       ', ...a), deeds = new Deeds({ registry: new Registry({ ids: PLOTS.map(p => p.id), chain }), log }).starts(), tailor = new Tailor({ chain, log }), office = new Office({ deeds, tailor })
  for (let i = 0; i < 30 && !deeds.known; i++) { await wait(1000); await deeds.looks() }
  must(deeds.known, 'the land book on Devnet can be read')
  const place = await serve({ port: +(process.env.PORT ?? 0), most: 6, slow: true, hand, office }), at = `http://127.0.0.1:${place.port}/`
  // A second door to the same game: for the browser another place, with a memory of its own.
  const pipe = createServer(a => { const b = connect(place.port, '127.0.0.1'); for (const [x, y] of [[a, b], [b, a]]) { x.pipe(y); x.on('error', () => y.destroy()) } }); await new Promise(r => pipe.listen(0, '127.0.0.1', r))
  const comes = async (p, name) => {
    await p.until('return!!window.sunvale', 200, 'the page'); await p.ask('Emulation.setFocusEmulationEnabled', { enabled: true }); await p.ask('Emulation.setDeviceMetricsOverride', { width: 1100, height: 620, deviceScaleFactor: 1, mobile: false })
    await p.run(`window.s=sunvale;window.$=q=>document.querySelector(q);await __step(3);blind(true);let t=performance.now();setInterval(()=>{const n=performance.now();if(n-t<30)return;__now(Math.min(100,n-t));t=n},8)
      window.finds=(q,text)=>[...document.querySelectorAll(q+' button')].find(b=>(b.getAttribute('aria-label')??'').includes(text)||b.textContent.includes(text));window.taps=(q,text)=>{const b=finds(q,text);if(!b||b.disabled)throw Error('no button '+text+', but '+[...document.querySelectorAll(q+' button')].map(b=>b.textContent));b.click()}`)
    await p.run(`$('#name input').value='${name}';$('#name').requestSubmit();await __step(3)`); await p.until('return s.company.net.up', 40, 'the referee')
  }
  const shot = async (p, what) => { if (process.env.PICTURES) { await p.run('blind(false);await __step(2)'); writeFileSync(`${process.env.PICTURES}/${what}.jpg`, Buffer.from((await p.ask('Page.captureScreenshot', { format: 'jpeg', quality: 85 })).data, 'base64')); await p.run('blind(true)') } }
  const ann = await page('low', '', at); await ann.ask('Page.addScriptToEvaluateOnNewDocument', { source: wallet(c) }); await ann.run('localStorage.clear()'); await ann.ask('Page.reload'); await wait(1500); await comes(ann, 'Ann')
  const mirror = async () => { await ann.run(`s.land.hide?.();const[x,y,z]=s.spots.uses.find(u=>u.does==='closet').at;s.stand(x,z,0,0,y);await __step(2);s.closet.open(true);s.closet.tab='Clothes';s.closet.at.Clothes='neck';s.closet.show()`) }
  const sees = async (text, seconds = 30) => { const ok = await ann.until(`return $('#closet .boutique').textContent.includes(${JSON.stringify(text)})`, seconds, text).then(() => true, () => false); must(ok, ok ? `the shop says: ${text}` : `not “${text}” but ${await ann.run(`return $('#closet .boutique').textContent`)}`) }
  const press = async text => { await ann.until(`return !!finds('#closet .boutique',${JSON.stringify(text)})`, 30, text); await ann.run(`taps('#closet .boutique',${JSON.stringify(text)})`) }
  await mirror(); await ann.run(`taps('#closet','Gold medal')`); await sees('0.01 test SOL'); await sees('Connect wallet'); await shot(ann, '1-look')
  await ann.run(`s.land.show('${PLOTS[0].id}')`); await ann.until('return !!s.land.chained&&!!s.land.book&&!s.land.waits', 30, 'the land book'); await ann.run(`taps('#land','Connect a wallet')`); await ann.until(`return !!finds('#land','Sun Purse')`, 10, 'the wallet'); await ann.run(`taps('#land','Sun Purse')`); await ann.until('return !!s.land.book?.wallet', 30, 'the wallet is known'); must(true, 'the wallet is connected')
  await mirror(); await ann.run(`taps('#closet','Gold medal')`); const before = await has(to)
  await ann.run(`window.__how='no'`); await press('Buy for 0.01'); await press('Confirm 0.01'); await sees('You said no'); must(await has(to) === before, 'a no costs nothing')
  await ann.run(`window.__how='yes'`); await press('Buy for 0.01'); await press('Confirm 0.01'); await sees('Bought!', 90); await sees('Yours · No.'); must(await has(to) - before === 1e7, 'the purse got exactly the price'); await shot(ann, '2-bought')
  await press('Wear it'); must(await ann.run('return s.closet.look.neck') === 'medal', 'the buyer wears it'); await shot(ann, '3-worn')
  const ben = await page('low', '', `http://127.0.0.1:${pipe.address().port}/`); await ben.run('localStorage.clear()'); await ben.ask('Page.reload'); await wait(1500); await comes(ben, 'Ben')
  const dog = name => [...place.judges, ...place.owns.values()].flatMap(j => [...j.players.values()]).find(p => p.name === name)
  await ben.until('return s.company.friends.length>0', 40, 'they are together').catch(e => must(false, e.message))
  for (let i = 0; i < 40 && dog('Ann')?.look?.neck !== 'medal'; i++) await wait(500)
  must(dog('Ann')?.look?.neck === 'medal', 'the referee believes it'); await ben.until(`return s.company.friends.some(f=>f.look?.neck==='medal')`, 20, 'x').then(() => must(true, 'the other player sees it'), async () => must(false, 'the other player sees ' + await ben.run('return JSON.stringify(s.company.friends.map(f=>f.look??Object.keys(f)))')))
  // Somebody who only says so.
  await ben.run(`s.company.net.tell({name:'Ben',look:{...s.closet.wish,neck:'medal'}})`); await wait(4000); must(dog('Ben') && dog('Ben').look.neck !== 'medal', 'who has not bought it cannot wear it')
  // Given away in the page.
  const other = purse(randomBytes(32)); await pays(boss, other.at, 1e6)
  try {
    await mirror(); await ann.run(`taps('#closet','Gold medal')`); await press('Give away'); await ann.run(`const f=$('#closet .boutique input');f.value='${other.at}';f.dispatchEvent(new Event('input'))`); await press('Send gift'); await press('Confirm gift'); await sees('Gift sent', 90)
    tailor.has.clear(); must((await tailor.owns(other.at)).owns.medal > 0 && !(await tailor.owns(c.at)).owns.medal, 'the gift has a new owner'); await ann.until(`return s.closet.look.neck!=='medal'`, 30, 'off').then(() => must(true, 'and the buyer no longer wears it'), () => must(false, 'the buyer still wears it')); await shot(ann, '4-given')
  } finally { const { blockhash, until } = await chain.newest(), n = await has(other.at); if (n > 5000) await chain.send(other.signs(transaction({ payer: other.at, steps: [sendsMoney(other, { at: boss.at }, n - 5000)], blockhash })), until) }
  for (const [n, p] of [['Ann', ann], ['Ben', ben]]) must(!p.errors.length, `errors at ${n}: ` + (p.errors.slice(0, 3).join(' | ') || 'none'))
} catch (e) { must(false, e.stack) } finally { const n = await has(c.at).catch(() => 0); if (n > 5000) await pays(c, boss.at, n - 5000).catch(e => console.log('the rest did not come back:', e.message)) }
console.log(bad ? bad + ' broken' : 'All fine.'); await end(bad ? 1 : 0)
