// node check/wallet.mjs: a player with a wallet in a real Chrome, and a referee. Instead of real wallets the page holds
// stand-ins with a key of their own that sign for real: Phantom as it was before the Wallet Standard, and others that follow it. PICTURES=folder (it has to be there) for pictures.
import { createPrivateKey, createPublicKey, randomBytes } from 'node:crypto'; import { writeFileSync } from 'node:fs'
const { base58, unbase58 } = await import('../src/game/chain.js'), { hand } = await import('../server/copy.js'), { serve } = await import('../server/serve.js'), { PLOTS } = await import('../src/world/plots.js'), { page, end, within } = await import('./chrome.mjs')
within(8)
const begun = Date.now(), wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0
const must = (ok, what) => { console.log(`${((Date.now() - begun) / 1000).toFixed(0).padStart(4)}s`, ok ? 'fine:  ' : 'BROKEN:', what); if (!ok) bad++ }
const isSign = s => typeof s === 'string' && s.length > 80 && unbase58(s)?.length === 64
const secret = Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), randomBytes(32)]), ME = base58(createPublicKey(createPrivateKey({ key: secret, format: 'der', type: 'pkcs8' })).export({ format: 'der', type: 'spki' }).subarray(-32))
const PHANTOM = `{const key=crypto.subtle.importKey('pkcs8',Uint8Array.from(${JSON.stringify([...secret])}),'Ed25519',false,['sign']),who={toString:()=>'${ME}'};window.__asked=0
const asks=()=>{window.__asked++;if(window.__no)throw Object.assign(Error('User rejected the request.'),{code:4001})}
window.phantom={solana:{isPhantom:true,async connect(){asks();return{publicKey:who}},async signMessage(m){asks();window.__letter=new TextDecoder().decode(m);return{signature:new Uint8Array(await crypto.subtle.sign('Ed25519',await key,m)),publicKey:who}},async disconnect(){}}}}`
// Wallets that register themselves. `how`: 'good', 'no' says no, 'mute' never answers, 'bare' has an icon that is none.
const face = (colour, d) => 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${colour}"/><path d="${d}" fill="#fff"/></svg>`).toString('base64')
const GOOD = { name: 'Sun Purse', icon: face('#e2703a', 'M16 40l8-20h24l-8 20z'), how: 'good' }, NO = { name: 'Moon Wallet', icon: face('#5b4bc4', 'M40 14a20 20 0 1 0 10 30 17 17 0 0 1-10-30z'), how: 'no' }, MUTE = { name: 'Quiet Box', icon: 'data:image/png;base64,AAAA', how: 'mute' }
const EVIL = { name: '<img src=x onerror="window.__evil=1">\u202e An extremely long name that never ends', icon: 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9" onload="top.__evil=1"><script>top.__evil=1</script><image href="https://elsewhere.example/a.png"/><circle cx="4" cy="4" r="4" fill="red"/></svg>').toString('base64'), how: 'good' }, OTHER = { name: 'Other Chain', icon: GOOD.icon, how: 'good', chains: ['sui:mainnet'] }
const standard = list => `window.__asked=0;window.__sent=[];for(const {name,icon,how,chains=['solana:mainnet','solana:devnet']} of ${JSON.stringify(list)}){
const key=crypto.subtle.importKey('pkcs8',Uint8Array.from(${JSON.stringify([...secret])}),'Ed25519',false,['sign']),account={address:'${ME}',publicKey:new Uint8Array(32),chains,features:['solana:signMessage','solana:signAndSendTransaction']}
const asks=async()=>{window.__asked++;if(how==='no')throw Error('User rejected the request.');if(how==='mute')await new Promise(()=>{})}
const w={version:'1.0.0',name,icon,chains,accounts:[],features:{'standard:connect':{version:'1.0.0',async connect(){await asks();return{accounts:[account]}}},'standard:disconnect':{version:'1.0.0',async disconnect(){window.__left=name}},
'solana:signMessage':{version:'1.1.0',async signMessage({message}){window.__letter=new TextDecoder().decode(message);return[{signedMessage:message,signature:new Uint8Array(await crypto.subtle.sign('Ed25519',await key,message))}]}},
'solana:signAndSendTransaction':{version:'1.0.0',supportedTransactionVersions:['legacy',0],async signAndSendTransaction({transaction,chain}){window.__sent.push([chain,[...transaction]]);return[{signature:new Uint8Array(await crypto.subtle.sign('Ed25519',await key,transaction))}]}}}}
const e=()=>new CustomEvent('wallet-standard:register-wallet',{detail:({register})=>register(w)});addEventListener('wallet-standard:app-ready',({detail})=>detail.register(w));dispatchEvent(e())}`
try {
  const place = await serve({ port: +(process.env.PORT ?? 0), most: 4, slow: true, hand }), judge = place.judges[0], { office } = place, p = await page('low', '', `http://127.0.0.1:${place.port}/`)
  const size = (width, height) => p.ask('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }), dog = () => [...judge.players.values()][0]
  const shot = async name => { if (process.env.PICTURES) { await p.run('blind(false);await __step(2)'); writeFileSync(`${process.env.PICTURES}/${name}.jpg`, Buffer.from((await p.ask('Page.captureScreenshot', { format: 'jpeg', quality: 82 })).data, 'base64')); await p.run('blind(true)') } }
  const stands = async () => { await p.until('return!!window.sunvale', 200, 'the page'); await p.ask('Emulation.setFocusEmulationEnabled', { enabled: true }); await size(1100, 620)
    await p.run(`window.s=sunvale;window.w=s.walker;window.$=q=>document.querySelector(q);await __step(3);blind(true);let t=performance.now();setInterval(()=>{const n=performance.now();if(n-t<30)return;__now(Math.min(100,n-t));t=n},8)
      window.press=text=>{const b=[...document.querySelectorAll('.account button')].find(b=>b.textContent.includes(text)&&b.offsetParent);if(!b||b.disabled)throw Error('no button '+text);b.click()};window.word=()=>$('.account .said')?.textContent??''
      window.menu=()=>{if($('#menu').hidden)$('#gear').click()};window.sheet=()=>{menu();$('#menu [data-sheet=wallet]').click()}`) }
  const again = async clean => { if (clean) await p.run('localStorage.clear()'); await p.ask('Page.reload'); await wait(1500); await stands() }
  let given = null
  const holds = async source => { if (given) await p.ask('Page.removeScriptToEvaluateOnNewDocument', { identifier: given }); given = source && (await p.ask('Page.addScriptToEvaluateOnNewDocument', { source })).identifier }
  // The sheet on screens of all sizes: all of it lies in the view, and the buttons that matter need no scrolling. As on a phone with `thumbs`.
  const thumbs = async on => { await p.ask('Emulation.setTouchEmulationEnabled', { enabled: on }); await p.ask('Emulation.setEmulatedMedia', { features: on ? [{ name: 'pointer', value: 'coarse' }, { name: 'hover', value: 'none' }] : [] }) }
  const all = async (name, q, sizes = [[740, 340], [568, 320], [844, 390], [932, 430], [390, 844], [1100, 620]]) => {
    for (const [width, height] of sizes) {
      await p.ask('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: height > width }); await wait(250); await shot(`${name}-${width}x${height}`)
      const out = await p.run(`const o=[],box=$('#menu .body').getBoundingClientRect(),m=$('#menu').getBoundingClientRect();if(m.left<0||m.top<0||m.right>innerWidth+1||m.bottom>innerHeight+1)o.push('the sheet');const l=[...$('#menu').querySelectorAll(${JSON.stringify(q)})];if(!l.length)o.push('nothing there');for(const e of l){const r=e.getBoundingClientRect();if(r.left<box.left-1||r.top<box.top-1||r.right>box.right+1||r.bottom>box.bottom+1)o.push('out of sight: '+e.textContent);if(Math.min(r.width,r.height)<40)o.push('small: '+e.textContent)}return o.join()`); must(!out, `${name} ${width}x${height}: all in sight ${out}`)
    }
    await size(1100, 620)
  }
  const plays = async name => { await p.run(`$('#name input').value='${name}';$('#name').requestSubmit();await __step(3)`); await p.until('return s.company.net.up', 40, 'the referee') }
  const says = async (word, seconds = 20) => { const ok = await p.until(`return word().includes(${JSON.stringify(word)})`, seconds, word).then(() => true, () => false); must(ok, 'it says: ' + (ok ? '' : `not “${word}” but `) + await p.run('return word()')) }

  // Without the wallet in this browser: the way into its app.
  await stands(); await shot('1-title'); await p.run(`$('#name [data-sheet=wallet]').click()`)
  const links = () => p.run(`return [...document.querySelectorAll('.account a.get')].map(a=>a.href)`)
  await p.until(`return !!$('.account a.get')`, 10, 'the links'); must((await links()).join() === 'https://phantom.com/download,https://solflare.com/download,https://backpack.app/download', 'without a wallet there is where to get one'); await all('2-none', 'a.get', [[1100, 620], [1920, 1080]])
  await thumbs(true); await again(true); await p.run(`$('#name [data-sheet=wallet]').click()`); await p.until(`return !!$('.account a.get')`, 10, 'the links')
  must((await links()).every((h, i) => h.startsWith(['https://phantom.com/ul/browse/http%3A', 'https://solflare.com/ul/v1/browse/http%3A', 'https://backpack.app/ul/v1/browse/http%3A'][i])), 'on a phone there is the way into the browser of each'); await all('2-phone', 'a.get'); await thumbs(false)

  // Several at once: who belongs there, what a hostile one can do, and who says no or nothing.
  await holds(standard([NO, EVIL, MUTE, OTHER, GOOD])); await again(true); await p.run(`$('#name [data-sheet=wallet]').click()`); await p.until(`return !!$('.account .wallets button')`, 10, 'the wallets')
  const shown = await p.run(`return [...document.querySelectorAll('.account .wallets button')].map(b=>b.textContent)`); must(shown.length === 4 && shown[0] === NO.name && shown[3] === GOOD.name && !shown.includes(OTHER.name), 'all that fit are there: ' + shown)
  await wait(400); must(await p.run(`return !window.__evil&&!$('.account .wallets img[src="x"]')&&[...document.querySelectorAll('.account .wallets img')].every(i=>i.src.startsWith('data:image/')&&i.offsetWidth<=32&&i.offsetHeight<=32)`), 'a name is only a name, a picture only a picture'); must(await p.run(`return !!$('[data-key="wallet ${MUTE.name}"] .face svg')`), 'and ours where theirs is none')
  await thumbs(true); await all('2-many', '.wallets button'); await thumbs(false)
  await p.run(`press('${NO.name}')`); await says('You said no'); await p.run(`press('${MUTE.name}')`); await says(MUTE.name + ' asks you now'); await shot('2-waits'); await p.run(`press('Stop waiting')`); must(await p.run(`return word()===''&&!$('[data-key="wallet ${GOOD.name}"]').disabled`), 'nobody has to wait for one that is silent')
  await holds(PHANTOM)

  // Somebody plays, owns land, and connects in the menu.
  await again(true); await plays('Rex')
  const plot = PLOTS.find(q => q.name === 'East Gate 3'), other = PLOTS.find(q => q.name === 'East Gate 4')
  await p.run(`s.land.show('${plot.id}')`); await p.until('return !!s.land.book', 30, 'the book'); await p.run(`const b=s.land;await b.wants({do:'buy',plot:'${plot.id}',price:b.state(b.plot).sale});b.hide()`)
  await p.run('sheet()'); await wait(300); await shot('3-menu'); await p.run('window.__no=true;press("Connect Phantom")'); await says('You said no')
  await p.run('window.__no=false;const l=s.land,send=l.send;l.send=m=>{if(m.do==="sign")window.__signed={...m};send(m)};press("Connect Phantom")'); await says('Connected'); await shot('4-connected')
  must(await p.run('return __letter').then(t => t.includes(ME) && !/transaction|approve/i.test(t)), 'it signed a letter, no payment'); must(office.book.at(plot.id, office.clock()).owner === ME, 'the land is the wallet’s')
  must(await p.run(`const {t,n,...m}=__signed,o=await s.land.wants(m).then(()=>'taken',e=>e.message);return o`) === 'old letter', 'the same letter counts no second time')
  must(await p.run(`return $('#menu')&&$('.account').textContent.includes('${plot.name}')`), 'and stands in its list'); await size(740, 340); await shot('5-small'); await size(1100, 620)
  await p.run(`press('${plot.name}')`); await p.until(`return Math.hypot(w.x-${plot.gate[0]},w.z-${plot.gate[1]})<4`, 20, 'the plot'); must(await p.run(`return $('#menu').hidden`), 'its button goes there and closes the menu'); await wait(1500); await shot('6-there')
  await p.run(`s.closet.set({...s.closet.look,hat:'band',hatColour:'sun'})`); await wait(1500); const was = await p.run('return [w.x,w.z]'); must(Math.hypot(dog().w.x - was[0], dog().w.z - was[1]) < 1, 'the referee has it there too')

  // Another browser, where nobody knows it: connected on the title, before the game.
  await holds(standard([NO, GOOD])); await again(true); must(office.saves.of(ME)?.name === 'Rex', 'name, looks and place are kept'); await p.run(`$('#name [data-sheet=wallet]').click()`); await wait(300); await p.run(`press('${GOOD.name}')`); await says('Press Play'); await shot('7-title')
  await p.run(`$('#menu header button').click()`); must(await p.run(`return $('#name [data-sheet=wallet]').textContent`).then(t => t.startsWith('Wallet ' + ME.slice(0, 4))), 'the title names the wallet'); await shot('8-title'); await plays('')
  await p.until(`return Math.hypot(w.x-${was[0]},w.z-${was[1]})<3`, 20, 'the old place').then(() => must(true, 'it goes on where it was'), e => must(false, e.message)); must(await p.run('return s.lobby.name') === 'Rex' && await p.run('return s.closet.look.hat') === 'band', 'with its name and its hat'); await wait(1200); await shot('9-back')

  // The same browser once more: nobody is asked again.
  await again(false); await plays('Rexo'); await p.until(`return Math.hypot(w.x-${was[0]},w.z-${was[1]})<3`, 20, 'the old place again').then(() => must(true, 'the next visit too'), e => must(false, e.message)); must(await p.run('return __asked') === 0, 'without a question of the wallet'); must(await p.run('return s.lobby.name') === 'Rexo', 'a name typed anew counts')
  await p.run('sheet()'); await wait(400); 
  // A payment, with the stand-in: to Devnet, or not at all.
  const paid = await p.run(`const {pays}=await import('/v3/src/wallet.js'),word=f=>f.then(x=>x,e=>e.message),b=Uint8Array.of(1,2,3);return [await word(pays(b)),await word(pays(b,{chain:'solana:mainnet'})),await word(pays(b,{from:'somebody'})),JSON.stringify(__sent)]`)
  must(isSign(paid[0]) && paid.slice(1).join(' ') === 'real money other wallet [["solana:devnet",[1,2,3]]]', 'a payment goes to Devnet or nowhere: ' + paid)
  await p.run('press("Disconnect")'); await says('Disconnected'); await shot('10-out'); must(await p.run('return window.__left') === GOOD.name, 'the wallet that was used is told'); await wait(1300); must(await p.run(`return $('.account .wallets button')?.textContent`) === GOOD.name + 'Used last', 'and comes first the next time'); await all('10-again', '.wallets button', [[740, 340], [1100, 620]])
  await p.run(`s.land.show('${plot.id}');$('#land .purse').click()`); await wait(600); await shot('11-office'); await size(740, 340); await wait(300); await shot('11-office-small'); must(await p.run(`const b=$('#land .wallets button').getBoundingClientRect(),l=$('#land').getBoundingClientRect();return b.height>=40&&b.bottom<=l.bottom`), 'the land office shows the wallets on a low screen'); await size(1100, 620); await p.run('s.land.hide()'); must(await p.run('return !s.land.book.wallet&&!s.account.address'), 'then the browser knows no wallet'); must(office.book.at(plot.id, office.clock()).owner === ME && office.book.at(other.id, office.clock()).owner !== ME, 'and the land stays its owner’s')
  must(!p.errors.length, 'errors: ' + (p.errors.slice(0, 3).join(' | ') || 'none'))
} catch (e) { must(false, e.stack) }
console.log(bad ? 'Broken: ' + bad : 'All fine.'); await end(bad ? 1 : 0)
