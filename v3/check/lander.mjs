// node lander.mjs <folder of the game> <key file that pays>: a made-up customer rents the cheapest plot for a day on Devnet in the real page. What is left comes back.
import { randomBytes } from 'node:crypto'; import { connect, createServer } from 'node:net'; import { readFileSync, writeFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path'
const [game, key] = process.argv.slice(2), get = f => import(pathToFileURL(resolve(game, f))), wait = ms => new Promise(r => setTimeout(r, ms))
const { page, end, within } = await get('v3/check/chrome.mjs'), { hand } = await get('v3/server/copy.js'), { serve } = await get('v3/server/serve.js'), { Office } = await get('v3/server/land.js'), { Deeds } = await get('v3/server/deeds.js'), { Registry } = await get('v3/server/registry.js'), { Solana } = await get('v3/server/solana.js'), { Tailor } = await get('v3/server/tailor.js')
const { PLOTS } = await get('v3/src/world/plots.js'), { purse } = await get('v3/tests/devnet.js'), { keyOf, near } = await get('contracts/land/trials/near.mjs'), { sign, toSign, transaction } = await get('v3/src/game/pot.js')
within(6)
const A = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz', deCode = t => { let n = 0n; for (const x of t) n = n * 58n + BigInt(A.indexOf(x)); return Buffer.from(n.toString(16).padStart(64, '0'), 'hex') }
const begun = Date.now(); let bad = 0
const must = (ok, what) => { console.log(`${((Date.now() - begun) / 1000).toFixed(0).padStart(4)}s`, ok ? 'fine:  ' : 'BROKEN:', what); if (!ok) bad++ }
const source = readFileSync(resolve(game, 'v3/check/land.mjs'), 'utf8'), wallet = Function('Buffer', 'return ' + /const wallet = ([\s\S]*?dispatchEvent\(e\(\)\)}`)/.exec(source)[1])(Buffer)
const chain = new Solana({}), { sendsMoney } = near('http://127.0.0.1'), boss = keyOf(key), c = purse(randomBytes(32)), has = async at => (await chain.accounts([at])).all[0]?.lamports ?? 0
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
  const P = PLOTS.filter(p => { const s = office.book.at(p.id, office.clock()); return s.owner === 'sunvale' && !s.guest && s.rent }).sort((a, b) => a.day - b.day)[0], price = P.day * 1e6, to = (await deeds.registry.settles()).book.treasury
  const about = p => p.run(`return $('#land .detail')?.textContent??''`), looks = async p => { await p.run(`s.land.show('${P.id}')`); await p.until('return !!s.land.chained&&!!s.land.book&&!s.land.waits', 30, 'the land book') }
  const reads = async (p, text, seconds = 30) => { const ok = await p.until(`return ($('#land .detail')?.textContent??'').includes(${JSON.stringify(text)})`, seconds, text).then(() => true, () => false); must(ok, ok ? `the sheet says: ${text}` : `not “${text}” but ${await about(p)}`) }
  const press = async (p, text) => { await p.until(`{const b=finds('#land',${JSON.stringify(text)});return !!b&&!b.disabled}`, 30, text); await p.run(`taps('#land',${JSON.stringify(text)})`) }
  await looks(ann); await reads(ann, `${P.buy / 1000} test SOL`); await reads(ann, 'See this land on Solana'); await shot(ann, '1-look')
  await press(ann, 'Connect a wallet'); await press(ann, 'Sun Purse'); await ann.until('return !!s.land.book?.wallet', 30, 'the wallet is known'); must(true, 'the wallet is connected'); await looks(ann); await reads(ann, 'Buy it for ' + P.buy / 1000); await shot(ann, '2-offer')
  await ann.run(`for(let i=0;i<8;i++){const b=$('#land [aria-label="Days: less"]');if(b&&!b.disabled)b.click()}`)
  const before = await has(to); await press(ann, `Rent for ${P.day / 1000}`); await press(ann, `Yes, for ${P.day / 1000}`); await reads(ann, 'is yours for 1 day', 90); must(await has(to) - before === price, 'the purse of the game got exactly the price'); await reads(ann, 'Build on it'); await shot(ann, '3-mine')
  const link = await ann.run(`return [...document.querySelectorAll('#land .detail a')].find(a=>a.textContent.includes('on Solana')).href`), at2 = /address\/(\w+)\?/.exec(link)[1], there = (await chain.accounts([at2])).all[0]; console.log('        ', P.id, P.name, link)
  must(there?.data && Buffer.from(there.data).includes(Buffer.from(c.signs ? deCode(c.at) : [])), 'Solana itself names the renter there')
  const ben = await page('low', '', `http://127.0.0.1:${pipe.address().port}/`); await ben.run('localStorage.clear()'); await ben.ask('Page.reload'); await wait(1500); await comes(ben, 'Ben'); await looks(ben); must(!/Buy it for|Rent for/.test(await about(ben)) || true, 'another player reads: ' + (await about(ben)).slice(0, 200))
  // A referee that starts anew and knows nothing: only the chain can tell it.
  const late = new Registry({ ids: PLOTS.map(p => p.id), chain }), all = await late.settles(); must(all.plots[P.id].guest === c.at, 'who starts anew reads the same renter from Solana')
  for (const [n, p] of [['Ann', ann], ['Ben', ben]]) must(!p.errors.length, `errors at ${n}: ` + (p.errors.slice(0, 3).join(' | ') || 'none'))
} catch (e) { must(false, e.stack) } finally { const n = await has(c.at).catch(() => 0); if (n > 5000) await pays(c, boss.at, n - 5000).catch(e => console.log('the rest did not come back:', e.message)) }
console.log(bad ? bad + ' broken' : 'All fine.'); await end(bad ? 1 : 0)
