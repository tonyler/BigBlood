// node check/land.mjs: two players, two real pages, and land that is kept on Solana: buy, offer, rent, give, say no, a chain that is
// silent, two buyers at once, a pause, an empty wallet, and a page loaded anew in the middle. The wallets are stand-ins that sign for real.
// The chain is the made-up one of the tests, or a validator on this computer: VALIDATOR=http://127.0.0.1:8899 KEY=<throwaway key file that
// may upgrade the program> (contracts/land/README.md; fresh, with the program on it). PICTURES=folder (it has to be there) for pictures.
import { randomBytes } from 'node:crypto'; import { writeFileSync } from 'node:fs'; import { connect, createServer } from 'node:net'
const { hand } = await import('../server/copy.js'), { serve } = await import('../server/serve.js'), { Office } = await import('../server/land.js'), { Deeds } = await import('../server/deeds.js'), { Registry } = await import('../server/registry.js'), { Solana } = await import('../server/solana.js')
const { PLOTS } = await import('../src/world/plots.js'), { plotAt, say } = await import('../src/game/deeds.js'), { devnet, purse } = await import('../tests/devnet.js'), { page, end, within } = await import('./chrome.mjs')
within(15)
const begun = Date.now(), wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0
const must = (ok, what) => { console.log(`${((Date.now() - begun) / 1000).toFixed(0).padStart(4)}s`, ok ? 'fine:  ' : 'BROKEN:', what); if (!ok) bad++ }
const plotOf = name => PLOTS.find(p => p.name === name), ONE = plotOf('East Gate 3'), TWO = plotOf('East Gate 4'), THREE = plotOf('East Gate 5'), SIZES = [[740, 340], [568, 320], [844, 390], [932, 430], [390, 844], [1100, 620]]
const [ANN, BEN, POOR] = [0, 1, 2].map(() => purse(randomBytes(32)))

// ---- The chain ----
// `silent`: nobody answers. `holds`: it takes nothing in for a while, as when it is busy.
const line = { silent: false, holds: false }; let chain
if (process.env.VALIDATOR) {
  const { keyOf, near, stranger } = await import('../../contracts/land/trials/near.mjs'), n = near(process.env.VALIDATOR), admin = keyOf(process.env.KEY), treasury = stranger()
  const does = async (what, ...steps) => { const err = await n.does([admin], ...steps); if (err) throw Error(`${what}: ${JSON.stringify(err)}`) }
  await does('money', ...[ANN, BEN, treasury].map(p => n.sendsMoney(admin, p, 3e9)), n.sendsMoney(admin, POOR, 2e6)); await does('the book', say.initialize({ admin: admin.at, treasury: treasury.at }))
  for (let i = 0; i < PLOTS.length; i += 6) await does('plots', ...await Promise.all(PLOTS.slice(i, i + 6).map(async p => say.make({ admin: admin.at, at: await plotAt(p.id), id: p.id, sale: p.buy * 1e6, rent: p.day * 1e6 }))))
  chain = { rpc: process.env.VALIDATOR, fetch: n.passes, pauses: paused => does('pause', say.setPaused({ admin: admin.at, paused })) }
} else { const net = await devnet({ rich: [ANN.at, BEN.at] }); net.has.set(POOR.at, 2e6); chain = { fetch: net.fetch, pauses: async on => { net.paused = on } } }
const asks = (url, o) => { if (line.silent || line.holds && JSON.parse(o.body).method === 'sendTransaction') throw TypeError('fetch failed'); return chain.fetch(url, o) }
const deeds = new Deeds({ registry: new Registry({ ids: PLOTS.map(p => p.id), chain: new Solana({ rpc: chain.rpc, fetch: async (...a) => asks(...a) }) }), log: (...a) => console.log('       ', ...a) }).starts()
for (let i = 0; i < 60 && !deeds.known; i++) { await wait(1000); await deeds.looks() }

// A wallet that does as it is told: `__how` is yes, no, mute (it never answers) or other (it signs something else).
const wallet = ({ der, at }) => `window.__how='yes';window.__asked=0;{const key=crypto.subtle.importKey('pkcs8',Uint8Array.from(${JSON.stringify([...der])}),'Ed25519',false,['sign']),chains=['solana:mainnet','solana:devnet'],account={address:'${at}',publicKey:new Uint8Array(32),chains,features:['solana:signMessage','solana:signTransaction']}
const signs=async m=>new Uint8Array(await crypto.subtle.sign('Ed25519',await key,m)),asks=async()=>{window.__asked++;if(__how==='no')throw Error('User rejected the request.');if(__how==='mute')await new Promise(()=>{})}
const w={version:'1.0.0',name:'Sun Purse',icon:'data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#e2703a"/></svg>').toString('base64')}',chains,accounts:[],features:{'standard:connect':{version:'1.0.0',async connect(){return{accounts:[account]}}},
'solana:signMessage':{version:'1.1.0',async signMessage({message}){return[{signedMessage:message,signature:await signs(message)}]}},
'solana:signTransaction':{version:'1.0.0',supportedTransactionVersions:['legacy',0],async signTransaction({transaction,chain}){await asks();if(chain!=='solana:devnet')throw Error('the wrong chain');const t=Uint8Array.from(transaction);if(__how==='other')t[t.length-1]^=1;t.set(await signs(t.slice(65)),1);return[{signedTransaction:t}]}}}}
const e=()=>new CustomEvent('wallet-standard:register-wallet',{detail:({register})=>register(w)});addEventListener('wallet-standard:app-ready',({detail})=>detail.register(w));dispatchEvent(e())}`

// ---- A player in a page of their own ----
async function player(name, who, from) {
  const p = await page('low', '', from), me = { p, name }
  let given = null
  me.holds = async w => { if (given) await p.ask('Page.removeScriptToEvaluateOnNewDocument', { identifier: given }); given = (await p.ask('Page.addScriptToEvaluateOnNewDocument', { source: wallet(w) })).identifier }
  me.size = (width, height) => p.ask('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: height > width })
  me.shot = async what => { if (process.env.PICTURES) { await p.run('blind(false);await __step(2)'); writeFileSync(`${process.env.PICTURES}/${what}.jpg`, Buffer.from((await p.ask('Page.captureScreenshot', { format: 'jpeg', quality: 82 })).data, 'base64')); await p.run('blind(true)') } }
  me.comes = async clean => {
    if (clean) await p.run('localStorage.clear()'); await p.ask('Page.reload'); await wait(1500); await p.until('return!!window.sunvale', 200, 'the page'); await p.ask('Emulation.setFocusEmulationEnabled', { enabled: true }); await me.size(1100, 620)
    await p.run(`window.s=sunvale;window.$=q=>document.querySelector(q);await __step(3);blind(true);let t=performance.now();setInterval(()=>{const n=performance.now();if(n-t<30)return;__now(Math.min(100,n-t));t=n},8)
      window.finds=text=>[...document.querySelectorAll('#land button')].find(b=>b.textContent.includes(text)&&b.offsetParent&&!b.disabled);window.press=text=>{const b=finds(text);if(!b)throw Error('no button '+text+', but '+[...document.querySelectorAll('#land .detail button')].map(b=>b.textContent));b.click()};window.word=()=>$('#land .said')?.textContent??'';window.about=()=>$('#land .detail')?.textContent??''
      window.writes=(i,text)=>{const f=document.querySelectorAll('#land .deal input')[i];f.focus();f.value=text;f.dispatchEvent(new Event('input'))}`)
    await p.run(`$('#name input').value='${name}';$('#name').requestSubmit();await __step(3)`); await p.until('return s.company.net.up', 40, 'the referee')
  }
  me.looks = async plot => { await p.run(`s.land.show('${plot.id}')`); await p.until('return !!s.land.chained&&!!s.land.book&&!s.land.waits', 30, 'the book of the chain') }
  me.joins = async () => { await p.run(`press('Connect a wallet')`); await p.until(`return !!finds('Sun Purse')`, 10, 'the wallet'); await p.run(`press('Sun Purse')`); await p.until('return !!s.land.book?.wallet', 30, 'the wallet is known') }
  me.sees = async (text, seconds = 20) => { const ok = await p.until(`return about().includes(${JSON.stringify(text)})`, seconds, text).then(() => true, () => false); must(ok, `${name} reads: ${ok ? text : `not “${text}” but ${await p.run('return about()')}`}`) }
  me.says = async (text, seconds = 40) => { const ok = await p.until(`return word().includes(${JSON.stringify(text)})`, seconds, text).then(() => true, () => false); must(ok, `${name} is told: ${ok ? text : `not “${text}” but “${await p.run('return word()')}”`}`) }
  // What costs money or land wants two words. So many papers in a minute are not for one person, but for a check they are.
  me.does = async (word, again) => { deeds.asked.length = 0; await p.until(`return !!finds(${JSON.stringify(word)})`, 20, word); await p.run(`press(${JSON.stringify(word)})`); if (again) { await p.until(`return !!finds(${JSON.stringify(again)})`, 5, again); await p.run(`press(${JSON.stringify(again)})`) } }
  me.how = how => p.run(`window.__how='${how}'`)
  // On all screens: the sheet lies in the view, nothing sticks out to the side, all of it can be reached, and a thumb hits every button.
  me.all = async what => {
    for (const [width, height] of SIZES) {
      await me.size(width, height); await wait(300); await me.shot(`${what}-${width}x${height}`)
      const out = await p.run(`const o=[],q='#land .detail button,#land .detail input,#land header button',m=$('#land').getBoundingClientRect(),box=$('#land .detail');if(m.left<0||m.top<0||m.right>innerWidth+1||m.bottom>innerHeight+1)o.push('the sheet');if($('#land header').scrollWidth>$('#land header').clientWidth+1)o.push('header overflow')
        for(const e of document.querySelectorAll(q)){if(!e.offsetParent)continue;if(!e.closest('header'))e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect(),n=(e.textContent||e.getAttribute('aria-label')||e.placeholder);if(r.left<m.left-1||r.right>m.right+1||r.top<m.top-1||r.bottom>m.bottom+1)o.push('out of sight: '+n);if(Math.min(r.width,r.height)<40)o.push('small: '+n+' '+Math.round(r.width)+'x'+Math.round(r.height))}
        for(const e of box.querySelectorAll('p,a,h2'))if(e.offsetParent&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline')o.push('too wide: '+e.textContent);const a=box.scrollHeight;box.scrollTop=a;const l=[...box.querySelectorAll('.deal>*')].filter(e=>e.offsetHeight).at(-1)?.getBoundingClientRect();if(l&&l.bottom>m.bottom+1)o.push('the end cannot be reached');box.scrollTop=0;return o.join()`)
      must(!out, `${what} ${width}x${height} ${out || 'fits'}`)
    }
    await me.size(1100, 620)
  }
  await me.holds(who); await me.comes(true)
  return me
}

try {
  const office = new Office({ deeds }), place = await serve({ port: +(process.env.PORT ?? 0), most: 6, slow: true, hand, office }), at = `http://127.0.0.1:${place.port}/`
  // The same game behind a second door: to a browser another place, with a memory of its own.
  const pipe = createServer(a => { const b = connect(place.port, '127.0.0.1'); for (const [x, y] of [[a, b], [b, a]]) { x.pipe(y); x.on('error', () => y.destroy()) } }); await new Promise(r => pipe.listen(0, '127.0.0.1', r))
  must(deeds.known, 'the chain answers')

  // With the switch on tokens: the sheet as it always was, and nothing of the other one is even fetched.
  const old = await serve({ port: 0, most: 2, slow: true, hand }), t = await page('low', '', `http://127.0.0.1:${old.port}/`); await t.until('return!!window.sunvale', 200, 'the page'); await t.run(`window.s=sunvale;await __step(3);blind(true);setInterval(()=>__now(33),33);document.querySelector('#name input').value='Tom';document.querySelector('#name').requestSubmit()`)
  await t.until('return s.company.net.up', 40, 'the referee'); await t.run(`s.land.show('${ONE.id}')`); await t.until('return !!s.land.book', 30, 'the book'); await wait(500)
  must(await t.run(`return !s.land.chained&&!/SOL/.test(document.querySelector('#land').textContent)&&!performance.getEntriesByType('resource').some(r=>/deedsheet|deeds\\.js/.test(r.name))`), 'with tokens nobody notices anything'); must(!t.errors.length, 'no errors there: ' + t.errors.slice(0, 2)); await t.close(); await old.close()

  const ann = await player('Ann', ANN, at), ben = await player('Ben', BEN, `http://127.0.0.1:${pipe.address().port}/`)
  await ann.looks(ONE); await ann.sees('It is worth nothing'); must(await ann.p.run(`return !finds('Buy it')&&!finds('Rent for')`), 'without a wallet one can only look'); await ann.all('1-nobody')
  await ann.joins(); await ann.looks(ONE); await ben.looks(ONE); await ben.joins(); await ben.looks(ONE); await ann.sees(`Buy it for 0.${ONE.buy / 10} test SOL`); await ann.all('2-offer')

  // No in the wallet, no answer, and a wallet that changes what it was given.
  await ann.how('no'); await ann.does('Buy it', 'Yes, buy it'); await ann.says('You said no'); await ann.how('mute'); await ann.does('Buy it', 'Yes, buy it'); await ann.says('Your wallet asks you now'); await ann.all('3-asks'); await ann.p.run(`press('Stop waiting')`); must(await ann.p.run(`return word()===''&&!!finds('Buy it')`), 'nobody has to wait for it')
  await ann.how('other'); await ann.does('Buy it', 'Yes, buy it'); await ann.says('Your wallet changed the paper'); must(office.book.at(ONE.id, office.clock()).owner === 'sunvale', 'and nothing has happened')

  // While it is written down the page is loaded anew.
  line.holds = true; await ann.how('yes'); await ann.does('Buy it', 'Yes, buy it'); await ann.says('Solana is writing it down'); await ann.all('4-writing'); await ann.comes(false); await ann.looks(ONE); await ann.says('Solana is writing it down'); must(await ann.p.run('return __asked') === 0, 'the wallet is not asked twice')
  line.holds = false; await ann.says('is yours. Welcome home!', 60); must(office.book.at(ONE.id, office.clock()).owner === ANN.at, 'the office has it too'); await ann.sees('Build on it'); await ann.all('5-mine')

  // A price, and a guest.
  await ann.p.run(`writes(0,'9');writes(1,'0.005')`); await ann.sees('A price is 0.001 to 5, or empty.'); must(await ann.p.run(`return !finds('Put it on offer')`), 'a price that cannot be is not sent'); await ann.shot('6-odd-price'); await ann.p.run(`writes(0,'0.4')`); await ann.does('Put it on offer'); await ann.says('is on offer')
  await ben.sees('Offered by Ann'); await ben.p.run(`for(let i=0;i<5;i++)document.querySelector('#land [aria-label="Days: less"]').click()`); await ben.does('Rent for 0.01 test SOL', 'Yes, for 0.01'); await ben.says('is yours for 2 days'); await ben.sees('Build on it'); await ben.all('7-guest'); await ann.sees('Ben rents it for 2 days more')

  // Two want the same.
  await ann.looks(TWO); await ben.looks(TWO); line.holds = true; await Promise.all([ann, ben].map(a => a.does('Buy it', 'Yes, buy it'))); await Promise.all([ann, ben].map(a => a.says('Solana is writing it down'))); line.holds = false
  for (let i = 0; i < 60 && [...deeds.going.values()].some(g => g.how === 'writing'); i++) await wait(1000)
  const won = office.book.at(TWO.id, office.clock()).owner === ANN.at, [owner, other, to] = won ? [ann, ben, BEN.at] : [ben, ann, ANN.at]; await owner.says('Welcome home'); await other.says('Somebody was faster'); await other.shot('8-slower')

  // Given away, to an address nobody has and to one of a friend.
  await owner.does('Give it away'); await owner.p.run(`writes(0,'${purse(randomBytes(32)).at}')`); await owner.does('Give it away', 'Yes, give it to'); await owner.says('Nobody uses that address yet'); await owner.p.run(`writes(0,'hello')`); await owner.sees('That is no address'); await owner.p.run(`writes(0,'${to}')`); await owner.sees('Nobody can bring it back'); await owner.all('9-give')
  await owner.does('Give it away', 'Yes, give it to'); await owner.says('is in other hands now'); await other.sees('Yours, and not on offer')

  // A pause: what is paid for stays.
  await chain.pauses(true); await deeds.looks(); await ann.looks(THREE); await ann.sees('Buying and renting rest'); must(await ann.p.run(`return !finds('Buy it')`), 'and there is no button'); await ann.shot('10-pause'); await ben.looks(ONE); await ben.sees('nobody can stay longer just now'); await ben.all('10-pause-guest'); await chain.pauses(false); await deeds.looks(); await ann.sees('Buy it for')

  // Nobody answers for a minute and more.
  line.silent = true; await ann.sees('Solana does not answer', 100); must(await ann.p.run(`return !finds('Buy it')&&s.company.net.up`), 'no deals, but the game goes on'); await ann.all('11-silent'); await ben.sees('Build on it'); line.silent = false; await ann.sees('Buy it for', 100)

  // An empty wallet, in a browser of its own.
  await ben.holds(POOR); await ben.comes(true); await ben.looks(THREE); await ben.joins(); await ben.looks(THREE); await ben.does('Buy it', 'Yes, buy it'); await ben.says('not enough test SOL'); must(await ben.p.run(`return document.querySelector('#land .said~a').href`) === 'https://faucet.solana.com/', 'and where there is some'); await ben.all('12-poor')
  for (const a of [ann, ben]) must(!a.p.errors.length, `errors at ${a.name}: ` + (a.p.errors.slice(0, 3).join(' | ') || 'none'))
} catch (e) { must(false, e.stack) }
console.log(bad ? 'Broken: ' + bad : 'All fine.'); await end(bad ? 1 : 0)
