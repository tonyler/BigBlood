// node check/live.mjs [address]: the published game, two whole pages in a real Chrome, in a valley of their own on the live referee.
// They meet, one walks, the other one sees it, and a jump from the console is put back. Not part of npm test.
process.env.FLAGS = '--host-resolver-rules= --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows ' + (process.env.FLAGS ?? '')
const {page,end,within}=await import('./chrome.mjs'); within(8)
const t0=Date.now(),wait=ms=>new Promise(r=>setTimeout(r,ms)),say=(...a)=>console.log(((Date.now()-t0)/1000).toFixed(0)+'s',...a)
let bad=0;const must=(ok,w)=>{say(ok?'fine:  ':'BROKEN:',w);if(!ok)bad++}
const until=async(ok,ms)=>{for(const t=Date.now();Date.now()-t<ms;await wait(150))if(await ok())return true;return false}
const word=Math.random().toString(36).slice(2,9),home=process.argv[2]??'https://tonyler.github.io/BigBlood/'
try{
 const ps=await Promise.all(['Rex','Ada'].map(async name=>{const p=await page('low',word,home);p.name=name;await p.until('return!!window.sunvale',300,name+' loads')
  await p.run(`window.s=sunvale;window.w=s.walker;blind(true);await __step(3);const f=document.querySelector('#name');f.querySelector('input').value='${name}';f.requestSubmit();await __step(3)
   let t=performance.now();setInterval(()=>{const n=performance.now();if(n-t<30)return;__now(Math.min(100,n-t));t=n},8)
   window.key=(code,on=true)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}));window.fixes=()=>s.company.caller?.fixes`);say(name,'loaded');return p}))
 const [a,b]=ps
 must(await until(async()=>(await Promise.all(ps.map(p=>p.run('return s.company.friends.length===1')))).every(Boolean),40000),'they are together')
 for(const p of ps)say(p.name,await p.run('const n=s.company.net;return JSON.stringify({state:n.state,at:n.at,lag:Math.round(n.lag*1000),fixes:fixes()})'))
 const pos=()=>a.run('return[w.x,w.foot,w.z]'),far=async()=>{const[x,,z]=await pos(),[u,v]=await b.run('const f=s.company.friends[0];return[f.x,f.z]');return Math.hypot(x-u,z-v)}
 const p0=await pos(),f0=await a.run('return fixes()')
 await a.run('w.yaw+=1;key("KeyW")');for(let n=0;n<30;n++){await wait(1000);const q=await pos();if(Math.hypot(q[0]-p0[0],q[2]-p0[2])>5)break}await a.run('key("KeyW",false)');await wait(2000)
 const p1=await pos();must(Math.hypot(p1[0]-p0[0],p1[2]-p0[2])>4,'Rex walked '+Math.hypot(p1[0]-p0[0],p1[2]-p0[2]).toFixed(1)+' m');say('corrections',await a.run('return fixes()')-f0)
 must(await far()<.5,'Ada sees Rex '+(await far()).toFixed(2)+' m off')
 await a.run('w.x+=200;w.foot+=30');await wait(3000);const p2=await pos();must(Math.hypot(p2[0]-p1[0],p2[2]-p1[2])<3&&await far()<.5,'a 200 m jump from the console is put back')
 for(const p of ps)must(!p.errors.length,p.name+' errors: '+(p.errors.slice(0,3).join(' | ')||'none'))
}catch(e){must(false,e.stack)}
await end(bad?1:0)
