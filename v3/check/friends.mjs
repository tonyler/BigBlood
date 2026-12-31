// node check/friends.mjs [quality,…] [how many,…]: what other players cost the page, all of them on foot and close by
// on the square. What is drawn, and how long the page itself works at one picture (the middle one, on this computer).
import { writeFileSync } from 'node:fs'
import { AT } from '../src/game/friends.js'
import { surprise } from '../src/character/looks.js'
import { end, page, within } from './chrome.mjs'

within(5)
const begun = Date.now(), say = what => console.log(Math.round((Date.now() - begun) / 1000) + 's', what)
const levels = process.argv[2]?.split(',') ?? ['pocket', 'phone'], counts = (process.argv[3] ?? '0,9,19,29').split(',').map(Number)
const still = { ...Object.fromEntries(Object.keys(AT).map(k => [k, 0])), held: -1, support: -100, tw: 1 }
let seed = 7
const looks = Array.from({ length: Math.max(...counts) }, () => surprise(() => (seed = seed * 16807 % 2147483647) / 2147483647))
try {
  for (const level of levels) {
    const p = await page(level), rows = {}
    await p.until('return !!window.sunvale', 400, 'Loading'); say('loaded')
    await p.run(`const s=window.s=sunvale,w=window.w=s.walker;await __step(3);const f=document.querySelector('#name');f.querySelector('input').value='Check';f.requestSubmit();await __step(3);blind(true)`)
    await p.until('await __step(1);return s.view.under.done&&!s.view.rest?.length', 200, 'Getting ready'); say('ready')
    await p.run(`window.hold=()=>{w.go[0]=w.go[1]=0;w.x=3;w.z=105;w.yaw=0};s.stand(3,105,0,0);for(let i=0;i<120;i++){hold();await __step(1);if(i%10===0)await new Promise(r=>setTimeout(r,5))}`)
    for (const n of counts) {
      const [calls, triangles, ms, all] = await p.run(`const c=s.company,still=${JSON.stringify(still)},looks=${JSON.stringify(looks.slice(0, n))}
        while(c.friends.length<${n}){const i=c.friends.length;c.come('f'+i);const f=c.friends[i];f.name='F'+i;f.look=looks[i];const far=2.5+i%7*2.2,at=(i*0.618%1-0.5)*1.1;let t=i
          f.reel.tick=dt=>{t+=dt;const x=3+Math.sin(at)*far*1.4+Math.sin(t)*0.8,z=105-Math.cos(at)*far-Math.cos(t)*0.8,p={...still,t,x,z,foot:s.view.guests.valley?w.foot:0,yaw:-t,pace:0.8};return[p,p,0]}}
        const seen=()=>[...s.view.guests.list.values()].filter(g=>g.on&&g.wears&&g.dog.levels.some(Boolean)&&!g.dog.making&&!g.dog.old).length
        for(let i=0,calm=0;calm<30&&i<900;i++){hold();await __step(1);calm=seen()===${n}?calm+1:0}
        const times=[];for(let i=0;i<60;i++){hold();const at=performance.now();__now(33);times.push(performance.now()-at);await new Promise(r=>setTimeout(r,0))}
        let a=0,b=0;for(let i=0;i<4;i++){s.view.valley.sunAt=null;hold();await __step(1);const r=s.report();a=Math.max(a,r.calls);b=Math.max(b,r.triangles)}
        
        const on=[...s.view.guests.list.values()].filter(g=>g.on).length;if(on!==${n})throw Error(on+' of ${n} are seen');return[a,b,times.sort((a,b)=>a-b)[30],seen()]`)
      say(n + ' players (' + all + ' dressed): ' + [calls, triangles, ms.toFixed(1)])
      rows[n] = { calls, 'thousand triangles': Math.round(triangles / 1000), 'ms a picture': +ms.toFixed(1) }
    }
    console.log(level); console.table(rows)
    if (process.env.SHOT) {
      await p.run('blind(false);hold();await __step(3)')
      writeFileSync(process.env.SHOT + level + '.png', Buffer.from(await p.run(`hold();__now(33);return document.querySelector('canvas').toDataURL('image/png').slice(22)`), 'base64'))
    }
    if (p.errors.length) console.log('Errors:', p.errors.slice(0, 3))
    await p.close()
  }
} catch (e) { console.log('FAILED', e.message) }
await end(0)
