// npm run check [quality,…]: plays what is built in ../site in a real Chrome and compares what it costs
// with budget.json. GitHub runs it before anything goes live. It counts what is drawn and what is held,
// for those are the same on every computer; how fast that is can only be told on real devices.
// Each place is measured once all of it is there: land still being made finer, or a dog of the village
// whose clothes are still being sewn, counts too little. In a mini game the village stands still and is not waited for.
// ONLY=sleds measures nothing but the sled runs, ONLY=sleds1 the second of them, for who works on them. SAY=1 only tells and never fails; for CHROME and SITE see chrome.mjs.
import { readFileSync } from 'node:fs'
import { end, page, within } from './chrome.mjs'
import { open } from './proof.js'

const budget = JSON.parse(readFileSync(new URL('budget.json', import.meta.url), 'utf8')), levels = process.argv[2]?.split(',') ?? Object.keys(budget.levels)
const [, sleds, run] = process.env.ONLY?.match(/^(sleds)(\d*)$/) ?? []
const wrong = [], begun = Date.now(), say = (...a) => console.log(`${((Date.now() - begun) / 1000).toFixed(0).padStart(4)}s`, ...a)
const must = (fine, what) => { if (!fine) { wrong.push(what); say('  TOO MUCH OR BROKEN:', what) } }

within(20)
const proof = `window.open=${open}`       // the page has no use for its own
const PLACES = {
  village: [53.4, 105, -1.62], square: [3, 105, 0], market: [59.5, 87, -1.2], jungle: [-760, -120, 0.5], snow: [-330, -690, 0], 'in the caves': [-108, 393, 0, -20], pyramids: [60, 690, 0],
  farm: [181, 481, 1.57], 'in the corn': [105, 505, 2.9],
  'sky village': [-40, 345, 0, 97], 'over the valley': [-60, 250, 2.6, 120], 'village from afar': [-136, 341, 0]
}
try {
  for (const level of levels) {
    const most = budget.levels[level], p = await page(level), t = Date.now()
    await p.until('return !!window.sunvale', 400, 'Loading')
    say(`${level}: loaded in ${((Date.now() - t) / 1000).toFixed(0)} s`)
    await p.run(`${proof};const f=document.querySelector('#name');if(!f)throw Error('no name card');window.s=sunvale;window.w=s.walker;window.gl=s.view.renderer.getContext();window.go=async(x,z,yaw,foot)=>{s.stand(x,z,yaw,0);await calmed(()=>{w.go[0]=w.go[1]=0;w.x=x;w.z=z;w.yaw=yaw;if(foot){w.foot=foot;w.rise=0;w.tumble=w.dive=null}})};window.calmed=async hold=>{blind(true);window.hold=hold;const V=s.view,W=V.valley;let calm=0,i=0,woods=-1;for(;i<1500&&calm<10;i++){for(let k=0;k<3;k++){hold();await __step(1)}window.left=[W.plainer.asked.size+W.plainer.stowed.asked.size,...V.arena.stage?[]:[+!!V.under.late,W.lands.busy,+(V.built.late<1e9),+(W.woods.parts.size!==woods),V.folk.late]];woods=W.woods.parts.size;calm=left.some(n=>n)?0:calm+1;await new Promise(r=>setTimeout(r,calm?20:5))}blind(false);hold();await __step(2);if(calm<10)throw Error('still not ready after '+i*3+' frames: '+left)};window.missing=()=>{const V=s.view,h=V.hiding,K=h.cover,W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,veils=[],boxes=[],shot=on=>{h.on=on;const b=h.look(V.camera,V.valley,V.built,V.machines,V.folk,V.guests,V.skyward);V.print(V.valley.scene);b();const p=new Uint8Array(W*H*4);V.renderer.setRenderTarget(null);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,p);return p};shot(false);K.veil=function(l,...a){veils.push(l);return K.constructor.prototype.veil.call(this,l,...a)};K.behind=function(...b){const o=K.constructor.prototype.behind.apply(this,b);if(o)boxes.push(b);return o};const a=shot(true);delete K.veil;delete K.behind;const b=shot(false),dots=[];for(let i=0;i<a.length;i+=4)if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>8)dots.push([i/4%W,H-1-Math.floor(i/4/W)]);h.on=true;const e=V.camera.position,line=(x,y)=>x<0||y<0||x>W||y>H?null:e.clone().set(x/W*2-1,1-y/H*2,0.5).unproject(V.camera).sub(e).toArray();const real=dots.length>400?dots.length:dots.filter(([x,y])=>open(x,y,e.toArray(),line,veils,boxes)).length;return[real,dots.length-real]};window.cost=async()=>{let a=0,b=0;for(let i=0;i<4;i++){s.view.valley.sunAt=null;hold();await __step(1);const r=s.report();a=Math.max(a,r.calls);b=Math.max(b,r.triangles)}return[a,b]}`)
    await p.run(`await __step(3);const f=document.querySelector('#name');f.querySelector('input').value='Check';f.requestSubmit();await __step(3)`)
    must(await p.run(`return !document.body.classList.contains('failed')&&!!s.company`), `${level}: one can go in with a name`)
    await p.run('blind(true)')
    if (!sleds) await p.until('await __step(1);return s.view.under.done', 200, 'Carving the caves')
    say('  inside, and the caves are carved')
    const ready = `while(s.view.rest?.length)await __step(1);return __paints`, paints = await p.run(ready)
    for (const [name, spot] of Object.entries(sleds ? {} : PLACES)) {
      const [calls, triangles, missing, odd] = await p.run(`await go(${spot});return[...await cost(),...missing()]`), [c, k] = most.places[name] ?? [0, 0]
      say(`  ${name}: ${calls} calls (at most ${c}), ${Math.round(triangles / 1000)} thousand triangles (at most ${k})${odd ? `; ${odd} dots the chip itself got wrong, see proof.js` : ''}`)
      must(calls <= c, `${level}, ${name}: ${calls} calls, at most ${c}`); must(triangles <= k * 1000, `${level}, ${name}: ${Math.round(triangles / 1000)} thousand triangles, at most ${k}`)
      must(missing < 4, `${level}, ${name}: ${missing} dots differ because something in sight counts as hidden; see THE RULE in cover.js`)
    }
    // The races through open country, on the grid: the whole field, whoever watches, and the land behind them.
    for (const [i, name] of (await p.run(`return s.arcade.games.race.maps.filter(m=>m.wild).map(m=>m.name)`)).entries()) {
      if (sleds) break
      const [c, k] = most.races, [calls, triangles, laid] = await p.run(`s.arcade.play('race',s.arcade.games.race.maps.filter(m=>m.wild)[${i}]);await __step(4);await calmed(()=>{});s.arcade.again();await __step(2);const r=[...await cost(),!!s.view.rally.stage];s.arcade.leave();await __step(3);return r`)
      say(`  ${name}: ${calls} calls (at most ${c}), ${Math.round(triangles / 1000)} thousand triangles (at most ${k})`)
      must(laid, `${level}, ${name}: the road is not there`); must(calls <= c, `${level}, ${name}: ${calls} calls, at most ${c}`); must(triangles <= k * 1000, `${level}, ${name}: ${Math.round(triangles / 1000)} thousand triangles, at most ${k}`)
    }
    // The sled runs: the start with the whole field, the wood halfway with the snow close behind, and the houses at the end.
    for (const [i, name] of (await p.run(`return s.arcade.games.sled.maps.map(m=>m.name)`)).entries()) {
      if (run && i !== +run) continue
      const [c, k] = most.slopes, seen = await p.run(`const g=s.arcade.games.sled,m=g.maps[${i}];await s.stages.want('sled',m);s.arcade.play('sled',m);await __step(4);const r=[];for(const part of [0,.5,.93]){const at=90+(g.all-90)*part;let gone=null;await calmed(()=>{if(!part)return;g.racing=true;g.t=s.arcade.now();if(gone===null)for(gone=0,g.since=g.t;g.snow<at-25&&gone<200;gone+=.25)g.since=g.t-gone;g.since=g.t-gone;g.kart.sit(at);g.racers.forEach((o,n)=>o.kart.sit(at+4+n*3,n-2))});r.push([...await cost(),!!s.view.arena.stage])}s.arcade.leave();await __step(3);return r`)
      say(`  ${name}: ${seen.map(([calls, triangles]) => `${calls} calls, ${Math.round(triangles / 1000)} thousand triangles`).join('; ')} (at most ${c} and ${k})`)
      for (const [calls, triangles, laid] of seen) { must(laid, `${level}, ${name}: the run is not there`); must(calls <= c, `${level}, ${name}: ${calls} calls, at most ${c}`); must(triangles <= k * 1000, `${level}, ${name}: ${Math.round(triangles / 1000)} thousand triangles, at most ${k}`) }
    }
    if (sleds) { await p.close(); continue }
    // The rounds of Air Mail at four places each: over the strip, over the roofs, and where somebody waits.
    for (const [i, name] of (await p.run(`return s.mailing.maps.map(m=>m.name)`)).entries()) {
      const [c, k] = most.rounds, seen = await p.run(`const g=s.mailing,m=g.maps[${i}];await s.stages.want('mail',m);s.arcade.play('mail',m);await __step(4);const r=[],put=(k,at,q)=>{k.sit(at,q);k.h=k.high=6;k.blades=.95;k.goes(0);k.pose()};for(const part of [0,.2,.45,.7]){await calmed(()=>{if(!part)return;const at=g.all*part;put(g.kart,at,0);g.racers.forEach((o,n)=>put(o.kart,at+9+n*6,n%2?4:-4))});r.push([...await cost(),!!s.view.rally.stage])}s.arcade.leave();await __step(3);return r`)
      say(`  ${name}: ${seen.map(([calls, triangles]) => `${calls} calls, ${Math.round(triangles / 1000)} thousand triangles`).join('; ')} (at most ${c} and ${k})`)
      for (const [calls, triangles, laid] of seen) { must(laid, `${level}, ${name}: the round is not there`); must(calls <= c, `${level}, ${name}: ${calls} calls, at most ${c}`); must(triangles <= k * 1000, `${level}, ${name}: ${Math.round(triangles / 1000)} thousand triangles, at most ${k}`) }
    }
    // The pitches of the Fetch Cup at the kick-off: both teams, the ball, the far goal and everything round it.
    for (const [i, name] of (await p.run(`return s.fetch.maps.map(m=>m.name)`)).entries()) {
      const [c, k] = most.pitches, [calls, triangles, laid] = await p.run(`const m=s.fetch.maps[${i}];await s.stages.want('fetch',m);s.arcade.play('fetch',m);await __step(4);await calmed(()=>{});const r=[...await cost(),!!s.view.arena.stage];s.arcade.leave();await __step(3);return r`)
      say(`  ${name}: ${calls} calls (at most ${c}), ${Math.round(triangles / 1000)} thousand triangles (at most ${k})`)
      must(laid, `${level}, ${name}: the pitch is not there`); must(calls <= c, `${level}, ${name}: ${calls} calls, at most ${c}`); must(triangles <= k * 1000, `${level}, ${name}: ${Math.round(triangles / 1000)} thousand triangles, at most ${k}`)
    }
    // All the planes and cars that the dogs can bring out, parked in one place: rides stay where they are left, so this can happen.
    {
      const [c, k] = most.gathering, [calls, triangles] = await p.run(`await go(-62,158,Math.PI/2);s.rides.list.filter(r=>r.spare&&r.family!=='boat').forEach((r,i)=>s.rides.comes(r,[-50+(i>>2)*7,148+i%4*7,0],Date.now()/1000));blind(true);for(let i=0;i<260;i++)await __step(1);return await cost()`)
      say(`  a gathering of rides: ${calls} calls (at most ${c}), ${Math.round(triangles / 1000)} thousand triangles (at most ${k})`)
      must(calls <= c, `${level}, a gathering of rides: ${calls} calls, at most ${c}`); must(triangles <= k * 1000, `${level}, a gathering of rides: ${Math.round(triangles / 1000)} thousand triangles, at most ${k}`)
      await p.run(`s.rides.list.filter(r=>r.spare).forEach(r=>r.vanish());await go(3,105,0)`)
    }
    // Every mini game opens, and everything is given back afterwards.
    const tour = `blind(true);for(const [kind,g] of Object.entries(s.arcade.games))for(const m of new Set([g.maps[0],g.maps.find(m=>!m.wild)??g.maps[0]])){s.arcade.play(kind,m);await __step(4);if(!s.view[m.wild?'rally':'arena'].stage)throw Error(kind+' does not open');s.arcade.leave();await __step(3)}await go(3,105,0);`
    await p.run(tour); const first = await p.run('return s.report()')
    await p.run(tour + tour); const then = await p.run('return{...s.report(),made:__paints}')
    must(then.geometries <= first.geometries + 6 && then.textures <= first.textures, `${level}: in and out of the mini games leaves ${then.geometries - first.geometries} shapes and ${then.textures - first.textures} pictures behind`)
    must(then.made === paints, `${level}: ${then.made - paints} paints were only made while playing, which stops the picture; prepare() in view.js must know them`)
    const [objects, lists] = await p.held()
    say(`  held: ${objects.toFixed(0)} MB objects (at most ${most.objects}), ${lists.toFixed(0)} MB lists (at most ${most.lists}), ${then.geometries} shapes, ${then.programs} paints`)
    must(objects <= most.objects, `${level}: ${objects.toFixed(1)} MB of objects, at most ${most.objects}`); must(lists <= most.lists, `${level}: ${lists.toFixed(1)} MB of lists, at most ${most.lists}`)
    must(!p.errors.length, `${level}: ${p.errors.length} errors: ${[...new Set(p.errors)].slice(0, 3).join(' | ')}`)
    if (level === levels[0]) {
      // The picture is taken away, as phones do: the page must start again by itself.
      await p.run(`window.old=1;s.view.renderer.getContext().getExtension('WEBGL_lose_context').loseContext()`)
      await p.until('return !window.old&&!!window.sunvale', 400, 'After the picture was lost'); say('  lost picture: the page came back by itself')
    }
    await p.close()
  }
} catch (e) { wrong.push(String(e.message ?? e)); say('  FAILED:', e.message) }
if (wrong.length) console.log(`\nThe speed rules in AGENTS.md are broken:\n- ${wrong.join('\n- ')}\nMake it lighter. Raising budget.json needs measurements before and after, and the owner's word.`)
else console.log('\nAll within budget.')
await end(wrong.length && !process.env.SAY ? 1 : 0)
