// Every menu of the game, in a real Chrome, on a computer and on a phone: pictures, and what must hold for all of them. Nothing
// sticks out of the screen, nothing has to be scrolled sideways, and no small print stands below anything.
// node check/menus.mjs [parts] [computer|phone|tall]. PICTURES=folder for pictures.
import { mkdirSync, writeFileSync } from 'node:fs'
import { end, page, within } from './chrome.mjs'
within(4)
const OUT = process.env.PICTURES ?? '/tmp/sunvale-menus'; mkdirSync(OUT, { recursive: true })
const SIZES = { computer: [1280, 720], phone: [844, 390], tall: [390, 844] }, name = process.argv[3] ?? 'computer', size = SIZES[name], parts = process.argv[2]?.split(',')
let bad = 0; const t0 = Date.now(), must = (ok, what) => { console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s ${ok ? 'fine  ' : 'BROKEN'} ${what}`); if (!ok) bad++ }
const p = await page('pocket')
try {
  const phone = name !== 'computer'
  if (phone) { await p.ask('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); await p.ask('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }, { name: 'hover', value: 'none' }] }) }
  await p.ask('Emulation.setDeviceMetricsOverride', { width: size[0], height: size[1], deviceScaleFactor: phone ? 2 : 1, mobile: phone })
  await p.until('return!!window.sunvale', 120, 'loads')
  await p.run(`window.s=sunvale;window.$=q=>document.querySelector(q);window.click=(q,t)=>{const b=[...document.querySelectorAll(q)].find(b=>b.getClientRects().length&&(!t||new RegExp(t,'i').test(b.textContent+' '+(b.getAttribute('aria-label')??''))));if(!b)throw Error('no button '+q+' '+(t??''));b.click()}`)
  const sees = async (n, go = '', root = '') => {
    if (parts && !parts.some(o => n.startsWith(o))) return
    try {
      await p.run(`${go};await __step(4)`)
      const { data } = await p.ask('Page.captureScreenshot', { format: 'jpeg', quality: 84 }); writeFileSync(`${OUT}/${name}-${n}.jpg`, Buffer.from(data, 'base64'))
      const off = await p.run(`const r=$('${root || 'body'}'),W=innerWidth,out=[];for(const e of r.querySelectorAll('button,input,h2,h3,label')){const b=e.getBoundingClientRect();if(b.width&&(b.left<-1||b.right>W+1)&&!e.closest('[data-slides]'))out.push(e.tagName+' '+(e.textContent||e.ariaLabel||'').slice(0,20))}return out.slice(0,3)`)
      const words = await p.run(`return[...$('${root || 'body'}').querySelectorAll('.fine,p,small')].filter(e=>e.getClientRects().length&&e.textContent.trim()&&!e.matches('.said,[role=status]')&&!e.closest('[hidden],#ready,#count,#hud')).map(e=>e.textContent.trim().slice(0,70)).slice(0,6)`)
      must(!off.length, `${n}: nothing sticks out ${off.join(' | ')}`); if (words.length) console.log(`      small print in ${n}: ${words.join(' | ')}`)
    } catch (e) { must(false, `${n}: ${e.message.slice(0, 220)}`) }
  }
  await sees('title', '', '#name')
  await sees('title-name', `click('#name .play')`, '#name'); await p.run(`click('#name .back')`)
  await sees('title-wallet', `click('#name [data-sheet=wallet]');await __step(20)`, '#menu'); await p.run('s.menu.close?.();await __step(3)')
  await p.run(`s.enter('Rex');await __step(30)`)
  await sees('menu', 's.menu.show(true)', '#menu')
  for (const k of ['wallet', 'people', 'options', 'help']) await sees(`menu-${k}`, `s.menu.show(true);s.menu.turn('${k}');await __step(10)`, '#menu')
  await p.run('s.menu.close();await __step(3)')
  for (const k of await p.run('return Object.keys(s.arcade.games)')) await sees(`arcade-${k}`, `s.games.show('${k}')`, '#arcade')
  await p.run(`for(const m of[s.games,s.land])m.hide();s.stand(0,80);await __step(10)`)
  await sees('book', `s.book.show('Hello.')`, '#book'); await p.run('s.book.hide()')
  if (!parts || parts.some(o => 'closet'.startsWith(o) || o.startsWith('closet'))) {
    await p.run(`const [x,y,z]=s.spots.uses.find(u=>u.does==='closet').at;for(const r of [0.8,1.2,1.6])for(let a=0;a<8&&!s.watch.dressing;a++){s.stand(x+Math.sin(a*.785)*r,z-Math.cos(a*.785)*r,a*.785+Math.PI,-.1,y);await __step(3);for(const t of ['keydown','keyup']){dispatchEvent(new KeyboardEvent(t,{code:'KeyE',bubbles:true}));await __step(4)}}if(!s.watch.dressing)throw Error('the mirror does not open')`)
    for (const t of await p.run(`return[...document.querySelectorAll('#closet [role=tab]')].map(b=>b.textContent)`)) await sees(`closet-${t.toLowerCase().replace(/\W/g, '')}`, `click('#closet [role=tab]','${t}');await __step(60)`, '#closet')
  }
  must(!p.errors.length, `no errors ${p.errors.slice(0, 3).join(' | ')}`)
} catch (e) { must(false, e.stack) }
await end(bad ? 1 : 0)
