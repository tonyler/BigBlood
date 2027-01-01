// node check/wallet.mjs: a player with a wallet in a real Chrome, and a referee. Instead of Phantom the page holds a
// stand-in with a key of its own that signs for real. PICTURES=folder (it has to be there) for pictures.
import { createPrivateKey, createPublicKey, randomBytes } from 'node:crypto'; import { writeFileSync } from 'node:fs'
const { base58 } = await import('../src/game/chain.js'), { hand } = await import('../server/copy.js'), { serve } = await import('../server/serve.js'), { PLOTS } = await import('../src/world/plots.js'), { page, end, within } = await import('./chrome.mjs')
within(6)
const begun = Date.now(), wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0
const must = (ok, what) => { console.log(`${((Date.now() - begun) / 1000).toFixed(0).padStart(4)}s`, ok ? 'fine:  ' : 'BROKEN:', what); if (!ok) bad++ }
const secret = Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), randomBytes(32)]), ME = base58(createPublicKey(createPrivateKey({ key: secret, format: 'der', type: 'pkcs8' })).export({ format: 'der', type: 'spki' }).subarray(-32))
const PHANTOM = `{const key=crypto.subtle.importKey('pkcs8',Uint8Array.from(${JSON.stringify([...secret])}),'Ed25519',false,['sign']),who={toString:()=>'${ME}'};window.__asked=0
const asks=()=>{window.__asked++;if(window.__no)throw Object.assign(Error('User rejected the request.'),{code:4001})}
window.phantom={solana:{isPhantom:true,async connect(){asks();return{publicKey:who}},async signMessage(m){asks();window.__letter=new TextDecoder().decode(m);return{signature:new Uint8Array(await crypto.subtle.sign('Ed25519',await key,m)),publicKey:who}},async disconnect(){}}}}`
try {
  const place = await serve({ port: +(process.env.PORT ?? 0), most: 4, slow: true, hand }), judge = place.judges[0], { office } = place, p = await page('low', '', `http://127.0.0.1:${place.port}/`)
  const size = (width, height) => p.ask('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }), dog = () => [...judge.players.values()][0]
  const shot = async name => { if (process.env.PICTURES) { await p.run('blind(false);await __step(2)'); writeFileSync(`${process.env.PICTURES}/${name}.jpg`, Buffer.from((await p.ask('Page.captureScreenshot', { format: 'jpeg', quality: 82 })).data, 'base64')); await p.run('blind(true)') } }
  const stands = async () => { await p.until('return!!window.sunvale', 200, 'the page'); await p.ask('Emulation.setFocusEmulationEnabled', { enabled: true }); await size(1100, 620)
    await p.run(`window.s=sunvale;window.w=s.walker;window.$=q=>document.querySelector(q);await __step(3);blind(true);let t=performance.now();setInterval(()=>{const n=performance.now();if(n-t<30)return;__now(Math.min(100,n-t));t=n},8)
      window.press=text=>{const b=[...document.querySelectorAll('.account button')].find(b=>b.textContent.includes(text)&&b.offsetParent);if(!b||b.disabled)throw Error('no button '+text);b.click()};window.word=()=>$('.account .said')?.textContent??''
      window.menu=()=>{if($('#menu').hidden)dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',bubbles:true}))};window.sheet=()=>{menu();[...$('#menu').querySelectorAll('[data-sheet=wallet]')][0].click()}`) }
  const again = async clean => { if (clean) await p.run('localStorage.clear()'); await p.ask('Page.reload'); await wait(1500); await stands() }
  const plays = async name => { await p.run(`$('#name input').value='${name}';$('#name').requestSubmit();await __step(3)`); await p.until('return s.company.net.up', 40, 'the referee') }
  const says = async (word, seconds = 20) => { const ok = await p.until(`return word().includes(${JSON.stringify(word)})`, seconds, word).then(() => true, () => false); must(ok, 'it says: ' + (ok ? '' : `not “${word}” but `) + await p.run('return word()')) }

  // Without the wallet in this browser: the way into its app.
  await stands(); await shot('1-title'); await p.run(`$('#name [data-sheet=wallet]').click()`)
  await p.until(`return !!$('.account a.get')`, 10, 'the link'); must(await p.run(`return $('.account a.get').href`).then(h => h.startsWith('https://phantom.com/ul/browse/http')), 'without Phantom there is the way into its app'); await shot('2-none')
  await p.ask('Page.addScriptToEvaluateOnNewDocument', { source: PHANTOM })

  // Somebody plays, owns land, and connects in the menu.
  await again(true); await plays('Rex')
  const plot = PLOTS.find(q => q.name === 'East Gate 3'), other = PLOTS.find(q => q.name === 'East Gate 4')
  await p.run(`s.land.show('${plot.id}')`); await p.until('return !!s.land.book', 30, 'the book'); await p.run(`const b=s.land;await b.wants({do:'buy',plot:'${plot.id}',price:b.state(b.plot).sale});b.hide()`)
  await p.run('sheet()'); await wait(300); await shot('3-menu'); await p.run('window.__no=true;press("Connect Phantom")'); await says('You said no')
  await p.run('window.__no=false;press("Connect Phantom")'); await says('Connected'); await shot('4-connected')
  must(await p.run('return __letter').then(t => t.includes(ME) && !/transaction|approve/i.test(t)), 'it signed a letter, no payment'); must(office.book.at(plot.id, office.clock()).owner === ME, 'the land is the wallet’s')
  must(await p.run(`return $('#menu')&&$('.account').textContent.includes('${plot.name}')`), 'and stands in its list'); await size(740, 340); await shot('5-small'); await size(1100, 620)
  await p.run(`press('${plot.name}')`); await p.until(`return Math.hypot(w.x-${plot.gate[0]},w.z-${plot.gate[1]})<4`, 20, 'the plot'); must(await p.run(`return $('#menu').hidden`), 'its button goes there and closes the menu'); await wait(1500); await shot('6-there')
  await p.run(`s.closet.set({...s.closet.look,hat:'band',hatColour:'sun'})`); await wait(1500); const was = await p.run('return [w.x,w.z]'); must(Math.hypot(dog().w.x - was[0], dog().w.z - was[1]) < 1, 'the referee has it there too')

  // Another browser, where nobody knows it: connected on the title, before the game.
  await again(true); must(office.saves.of(ME)?.name === 'Rex', 'name, looks and place are kept'); await p.run(`$('#name [data-sheet=wallet]').click()`); await wait(300); await p.run('press("Connect Phantom")'); await says('Press Play'); await shot('7-title')
  await p.run(`$('#menu header button').click()`); must(await p.run(`return $('#name [data-sheet=wallet]').textContent`).then(t => t.startsWith('Wallet ' + ME.slice(0, 4))), 'the title names the wallet'); await shot('8-title'); await plays('')
  await p.until(`return Math.hypot(w.x-${was[0]},w.z-${was[1]})<3`, 20, 'the old place').then(() => must(true, 'it goes on where it was'), e => must(false, e.message)); must(await p.run('return s.lobby.name') === 'Rex' && await p.run('return s.closet.look.hat') === 'band', 'with its name and its hat'); await wait(1200); await shot('9-back')

  // The same browser once more: nobody is asked again.
  await again(false); await plays('Rexo'); await p.until(`return Math.hypot(w.x-${was[0]},w.z-${was[1]})<3`, 20, 'the old place again').then(() => must(true, 'the next visit too'), e => must(false, e.message)); must(await p.run('return __asked') === 0, 'without a question of the wallet'); must(await p.run('return s.lobby.name') === 'Rexo', 'a name typed anew counts')
  await p.run('sheet()'); await wait(400); await p.run('press("Disconnect")'); await says('Disconnected'); await shot('10-out'); must(await p.run('return !s.land.book.wallet&&!s.account.address'), 'then the browser knows no wallet'); must(office.book.at(plot.id, office.clock()).owner === ME && office.book.at(other.id, office.clock()).owner !== ME, 'and the land stays its owner’s')
  must(!p.errors.length, 'errors: ' + (p.errors.slice(0, 3).join(' | ') || 'none'))
} catch (e) { must(false, e.stack) }
console.log(bad ? 'Broken: ' + bad : 'All fine.'); await end(bad ? 1 : 0)
