import { readFileSync } from 'node:fs'
import { end, page, within } from './chrome.mjs'
within(4)
const src = readFileSync(new URL('./browser.mjs', import.meta.url), 'utf8')
const p = await page('phone')
try {
  await p.until('return!!window.sunvale', 120, 'loads')
  const i = src.indexOf('${proof};') + 9, j = src.indexOf('`)', i)
  await p.run("document.querySelector('#name')&&0;" + eval('`' + src.slice(i, j) + '`'))
  await p.run(`await __step(3);const f=document.querySelector('#name');f.querySelector('input').value='Check';f.requestSubmit();await __step(3)`)
  await p.run('blind(true)'); await p.until('await __step(1);return s.view.under.done', 200, 'caves'); await p.run('while(s.view.rest?.length)await __step(1)')
  await p.run(`const R=s.view.renderer,was=R.renderBufferDirect;window.tally=null;R.renderBufferDirect=function(c,sc,g,m,o,gr){const a=R.info.render.triangles,b=R.info.render.calls;was.call(this,c,sc,g,m,o,gr);if(tally){let n=o,q=[];while(n&&q.length<4){if(n.name)q.push(n.name);n=n.parent}const box=g.boundingSphere,k=(o.isInstancedMesh?'I':o.isBatchedMesh?'B':'M')+'|'+(c.isOrthographicCamera?'shade':'view')+'|'+(m.name||m.type)+'|'+q.join('<')+'|'+Object.keys(g.attributes).join('').slice(0,30)+'|'+g.id;const t=tally[k]??=[0,0];t[0]+=R.info.render.triangles-a;t[1]+=R.info.render.calls-b}}`)
  for (const [part, with_] of [[.2, 1], [.2, 0]]) {
    const r = await p.run(`const g=s.mailing,m=g.maps[0];await s.stages.want('mail',m);s.arcade.play('mail',m);await __step(4);const put=(k,at,q)=>{k.sit(at,q);k.h=k.high=6;k.blades=.95;k.goes(0);k.pose()};await calmed(()=>{const at=g.all*${part};put(g.kart,at,0);g.racers.forEach((o,n)=>put(o.kart,${with_}?at+9+n*6:g.all*.8+n*6,n%2?4:-4))});const c=await cost();tally={};await cost();const t=Object.entries(tally).sort((a,b)=>b[1][0]-a[1][0]);tally=null;const c2=await cost();const k=g.kart;s.arcade.leave();await __step(3);return{c,c2,n:t.length,sum:t.reduce((a,b)=>[a[0]+b[1][0],a[1]+b[1][1]],[0,0]),at:[k.x|0,k.y|0,k.z|0,k.yaw],top:t.slice(0,28)}`)
    console.log(part, with_, JSON.stringify(r.c), JSON.stringify(r.c2), r.n, JSON.stringify(r.sum), JSON.stringify(r.at)); for (const t of r.top) console.log('  ', t[1].join(' '), t[0])
  }
} catch (e) { console.log('FAILED', e.message) }
console.log('errors', p.errors.join(' | ').slice(0, 600)); await end(0)
