// node check/wallet.mjs: buys a plot in a real Chrome with coins of the real Chihuahua TEST network. Instead of Keplr
// the page holds a stand-in that makes a new empty wallet and never says no. Needs the internet; not part of npm test.
// CHAIN=where the referee looks the payment up. PICTURES=folder: what the office looks like at every step.
process.env.FLAGS = '--host-resolver-rules= --disable-background-timer-throttling --disable-renderer-backgrounding'
const { writeFileSync } = await import('node:fs'), { hand } = await import('../server/copy.js'), { serve } = await import('../server/serve.js'), { Office } = await import('../server/land.js'), { Chain } = await import('../server/chain.js'), { REST } = await import('../src/game/chain.js'), { PLOTS } = await import('../src/world/plots.js'), { page, end, within } = await import('./chrome.mjs')
within(15)
const chain = new Chain(process.env.CHAIN ?? REST), office = new Office({ chain }), wrong = [], begun = Date.now(), wait = ms => new Promise(r => setTimeout(r, ms))
const say = (...a) => console.log(`${((Date.now() - begun) / 1000).toFixed(0).padStart(4)}s`, ...a), must = (ok, what) => { say(ok ? 'fine:  ' : 'BROKEN:', what); if (!ok) wrong.push(what) }
const KEPLR = `{const lib=import('/v3/vendor/trystero/secp256k1.js'),chain=import('/v3/src/game/chain.js'),kept=JSON.parse(sessionStorage.wallet??'null')
const secret=kept?Uint8Array.from(kept):crypto.getRandomValues(new Uint8Array(32));sessionStorage.wallet=JSON.stringify([...secret])
const sha=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b)),me=async()=>{const k=(await lib).getPublicKey(secret,true);return{pubKey:k,bech32Address:await window.__walletOf([...k])}}
const signs=async doc=>{const c=await chain,l=await lib,k=await me();if(window.__no)throw Error('Request rejected');return{pub_key:{type:'tendermint/PubKeySecp256k1',value:c.base64(k.pubKey)},signature:c.base64(await l.signAsync(await sha(c.amino(doc)),secret,{prehash:false}))}}
window.keplr={experimentalSuggestChain:async n=>{window.__net=n},enable:async()=>{},getKey:me,signArbitrary:async(c,who,text)=>signs((await chain).plainDoc(who,text)),signAmino:async(c,who,doc)=>({signed:doc,signature:await signs(doc)})}}`
const { walletOf } = await import('../server/chain.js')
try {
  must(await chain.looks(), 'the referee sees the test network')
  const place = await serve({ port: 8164, most: 4, slow: true, hand, office }), p = await page('low', '', `http://127.0.0.1:${place.port}/`)
  await p.until('return!!window.sunvale', 330, 'the page')
  await p.ask('Emulation.setDeviceMetricsOverride', { width: 1100, height: 640, deviceScaleFactor: 1, mobile: false })
  // An address needs a kind of sum that browsers do not have: the wallet has it worked out here.
  await p.run(`window.s=sunvale;window.__walletOf=k=>{window.__key=k;return new Promise(r=>{const i=setInterval(()=>{if(window.__me){clearInterval(i);r(window.__me)}},50)})};${KEPLR}
    await __step(3);const f=document.querySelector('#name');f.querySelector('input').value='Rex';f.requestSubmit();await __step(3);blind(true);let t=performance.now();setInterval(()=>{const n=performance.now();if(n-t<30)return;__now(Math.min(100,n-t));t=n},8)
    keplr.getKey();window.word=()=>document.querySelector('#land .said').textContent;window.press=k=>{const b=[...document.querySelectorAll('#land button')].find(b=>b.dataset.key===k);if(!b||b.disabled)throw Error('no button '+k);b.click()}`)
  await p.until('return!!window.__key', 20, 'the key'); await p.run(`window.__me=${JSON.stringify(walletOf(Uint8Array.from(await p.run('return window.__key'))))}`)
  await p.until('return s.company.net.up', 40, 'the referee')
  const shot = async name => { if (process.env.PICTURES) { await wait(400); writeFileSync(`${process.env.PICTURES}/${name}.png`, Buffer.from((await p.ask('Page.captureScreenshot', { format: 'png' })).data, 'base64')) } }
  const said = async (word, seconds = 60) => { const ok = await p.until(`return word().includes(${JSON.stringify(word)})`, seconds, word).then(() => true, () => false); must(ok, ok ? await p.run('return word()') : `“${word}”, but it says “${await p.run('return word()')}”`) }
  const plot = PLOTS.find(q => q.name === 'East Gate 3')
  await p.run(`s.land.show('${plot.id}')`); await p.until('return !!s.land.book&&!s.land.todo.length', 200, 'the maps').catch(async e => { say(await p.run('return JSON.stringify([!!s.land.book,s.land.todo.length,s.land.busy,s.land.open,s.company.net.up])')); throw e })
  await p.run('press("purse")'); await wait(500); await shot('1-purse')
  await p.run('window.__no=true;press("Sign in with Keplr")'); await said('You said no'); await shot('2-no')
  await p.run('window.__no=false;press("Sign in with Keplr")'); await said('Signed in'); must((await p.run('return s.land.book.wallet')) === await p.run('return __me'), 'the land is the wallet’s')
  await p.run('press("Get free test HUAHUA")'); await wait(700); await shot('3-gift'); await said('is there'); await shot('4-signed'); say('coins:', await p.run('return s.land.has'))
  await p.run(`press('${plot.id}');press('Test HUAHUA')`); await shot('5-coins')
  await p.run('press("buy")'); await wait(1500); await shot('6-paying'); await said('Welcome home'); await shot('7-bought')
  const at = office.book.at(plot.id, office.clock()); must(at.owner === await p.run('return __me'), 'the book says so too'); say('deed:', JSON.stringify(office.book.deeds.at(-1)))
  must(await p.run('return s.land.book.tokens') === 1000, 'no play tokens were spent'); must(await p.run("return !localStorage.getItem('sunvale-land-paid')"), 'nothing is left open')
  // The page is closed right after paying; the next one asks for the plot.
  const other = PLOTS.find(q => q.name === 'East Gate 4')
  await p.run(`press('${other.id}');s.land.wants=(old=>function(m,...a){if(m.do==='paid')return new Promise(()=>{});return old.call(this,m,...a)})(s.land.wants);press('buy')`)
  await p.until("return !!localStorage.getItem('sunvale-land-paid')&&s.land.busy.startsWith('Paid')", 40, 'the second payment'); await wait(5000)
  await p.run("delete s.land.wants;s.land.busy='';s.land.hide();s.land.show()"); await said('Welcome home'); must(office.book.at(other.id, office.clock()).owner === at.owner, 'a payment is not forgotten when the page closes')
  await p.run('press("purse")'); await wait(300); await p.run('press("Sign out")'); await said('Signed out'); await shot('8-out')
  must(!p.errors.length, 'errors: ' + (p.errors.slice(0, 3).join(' | ') || 'none'))
} catch (e) { must(false, e.stack) }
await end(wrong.length ? 1 : 0)
