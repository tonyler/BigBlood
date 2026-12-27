const canvas=document.querySelector('canvas'), gl=canvas.getContext('webgl2',{alpha:false})
if(!gl) throw Error('WebGL2 unavailable')
const version=new URL(import.meta.url).search
const {instance:{exports:e}}=await WebAssembly.instantiateStreaming(fetch('./walk.wasm'+version))
e.__wasm_call_ctors()
const {hear,playAt}=await import('./sound.js'+version)
async function link(prefix){
const program=gl.createProgram()
for(const [kind,suffix] of [[gl.VERTEX_SHADER,'vert'],[gl.FRAGMENT_SHADER,'frag']]){
 const file=prefix+suffix
 const s=gl.createShader(kind)
 gl.shaderSource(s,await (await fetch('./'+file+version)).text())
 gl.compileShader(s)
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
 gl.attachShader(program,s)
}
gl.linkProgram(program)
if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
return program
}
const program=await link(''),ink=await link('ink.'),pawed=await link('paw.')
const target=gl.createFramebuffer()
function attachment(unit,type,format,data){
 gl.activeTexture(gl.TEXTURE0+unit)
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
 for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE)
 const tex=gl.getParameter(gl.TEXTURE_BINDING_2D)
 gl.framebufferTexture2D(gl.FRAMEBUFFER,type,gl.TEXTURE_2D,tex,0)
 return (w,h)=>{
  gl.activeTexture(gl.TEXTURE0+unit)
  gl.texImage2D(gl.TEXTURE_2D,0,format,w,h,0,unit===1?gl.RGBA:gl.DEPTH_COMPONENT,data,null)
 }
}
gl.bindFramebuffer(gl.FRAMEBUFFER,target)
const pigment=attachment(1,gl.COLOR_ATTACHMENT0,gl.RGBA8,gl.UNSIGNED_BYTE)
const depth=attachment(2,gl.DEPTH_ATTACHMENT,gl.DEPTH_COMPONENT24,gl.UNSIGNED_INT)
gl.activeTexture(gl.TEXTURE0)
gl.useProgram(ink)
gl.uniform1i(gl.getUniformLocation(ink,'pigment'),1)
gl.uniform1i(gl.getUniformLocation(ink,'depthMap'),2)
gl.useProgram(program)
gl.enable(gl.DEPTH_TEST)
const alloc=n=>e.blood_alloc(n*4,16), view=(p,n)=>new Float32Array(e.memory.buffer,p,n)
const m=alloc(68),v=alloc(174243),indices=alloc(172800),source=alloc(1440000),visible=alloc(1800001)
view(m,68).fill(0)
const shade=alloc(262144)
const map=new Uint8Array(e.memory.buffer,shade,1048576)
map.fill(0)
const total=e.plant(source,1440000,shade,1048576)
const springs=alloc(total*4)
view(springs,total*4).fill(0)
const walls=alloc(4096*7),props=alloc(128),hand=alloc(16),drawn=alloc(256)
view(hand,16).fill(0)
// Rocks, corn, the basket and the stone pile; the last two join the collision list.
const wallSize=e.stock(props,128,walls,4096*7,e.barriers(source,total*8,walls,4096*7))
gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1024,1024,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array(e.memory.buffer,shade,1048576))
gl.generateMipmap(gl.TEXTURE_2D)
const records=gl.createBuffer()
gl.bindBuffer(gl.ARRAY_BUFFER,records)
gl.bufferData(gl.ARRAY_BUFFER,1800000*4,gl.DYNAMIC_DRAW)
function mesh(fn){
 const vao=gl.createVertexArray()
 gl.bindVertexArray(vao)
 const count=fn(v,174243,indices,345600)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,view(v,fn===e.scene?174243:count*3),gl.STATIC_DRAW)
 gl.enableVertexAttribArray(0)
 gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0)
 return {vao,count}
}
const terrain=mesh(e.scene)
// Share the indexed terrain's exact vertex positions with the grass shader.
gl.activeTexture(gl.TEXTURE4)
gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB32F,241,241,0,gl.RGB,gl.FLOAT,view(v,174243))
gl.uniform1i(gl.getUniformLocation(program,'land'),4)
const sphere=mesh(e.orb)
gl.bindVertexArray(terrain.vao)
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(e.memory.buffer,indices,terrain.count),gl.STATIC_DRAW)
const grass={vao:gl.createVertexArray(),count:e.ribbons(indices,345600)}
gl.bindVertexArray(grass.vao)
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(e.memory.buffer,indices,grass.count),gl.STATIC_DRAW)
const mode=gl.getUniformLocation(program,'mode')
function batch(mesh,id,start=0,n=1){
 gl.bindVertexArray(mesh.vao)
 gl.uniform1i(mode,id)
 if(id>=2)for(let i=1;i<=3;i++){
  gl.enableVertexAttribArray(i)
  gl.vertexAttribPointer(i,i===3?2:4,gl.FLOAT,false,40,start*40+(i-1)*16)
  gl.vertexAttribDivisor(i,1)
 }
 if(mesh===grass)gl.drawElementsInstanced(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0,n)
 else gl.drawArraysInstanced(gl.TRIANGLES,0,mesh.count,n)
}
// Paws, things and their shadows share one mesh buffer. Blood poses them.
const pose=alloc(52),posed=alloc(604),shape=alloc(30)
view(pose,52).fill(0)
const things={vao:gl.createVertexArray()}
{
 const room=alloc(300000)
 const corners=e.shapes(room,300000,indices,345600,shape,30)
 const part=view(shape,30)
 gl.bindVertexArray(things.vao)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,view(room,corners*10),gl.STATIC_DRAW)
 for(const [i,size,offset] of [[0,3,0],[1,3,12],[2,4,24]]){
  gl.enableVertexAttribArray(i)
  gl.vertexAttribPointer(i,size,gl.FLOAT,false,40,offset)
 }
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(e.memory.buffer,indices,part[10]+part[11]),gl.STATIC_DRAW)
}
const of={}
for(const name of ['lens','frame','rig','bends','wrist','furry','bites','hull','viewport','spot','sun','eye','lit'])of[name]=gl.getUniformLocation(pawed,name)
gl.useProgram(pawed)
gl.uniform3fv(of.rig,view(shape,30).subarray(12))
gl.useProgram(program)
const uniform=name=>gl.getUniformLocation(program,name)
const vp=uniform('vp'),eye=uniform('eye'),clock=uniform('clock')
// Small planar reflection target. Blood supplies the active plane and pass weight.
const pond=gl.createFramebuffer(),mirror=gl.createTexture()
gl.bindFramebuffer(gl.FRAMEBUFFER,pond)
gl.activeTexture(gl.TEXTURE3)
gl.bindTexture(gl.TEXTURE_2D,mirror)
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,768,512,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,mirror,0)
const zbuffer=gl.createRenderbuffer()
gl.bindRenderbuffer(gl.RENDERBUFFER,zbuffer)
gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,768,512)
gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,zbuffer)
if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete reflection buffer')
gl.uniform1i(uniform('reflection'),3)
const tracks=uniform('tracks[0]'),water=uniform('waterY'),weight=uniform('reflectivity')
const mirrored=uniform('mirrored'),viewport=uniform('viewport'),lift=uniform('lift')
const keys=new Set(), pointers=new Map()
let dx=0,dy=0,x=0,y=0,last=0
// Bits read once by Blood: interact, drop, throw down, throw up, use, focus lost.
let press=0,cues=0,note=0,flung=0,gripped=false
const $=id=>document.querySelector(id),say=(el,text)=>{if(el.textContent!==text)el.textContent=text}
const hud=$('#hud'),title=$('#title'),help=$('#help'),gauge=$('#gauge'),act=$('#act'),toss=$('#throw'),use=$('#use'),nav=$('nav')
const calm=matchMedia('(prefers-reduced-motion:reduce)')
onkeydown=a=>{
 if(!a.repeat&&!a.ctrlKey&&!a.metaKey)press|={KeyE:1,KeyQ:2,KeyF:16}[a.code]||0
 if(a.code==='Space'&&!a.repeat)view(m,68)[53]=1
 keys.add(a.code)
}
const sprint=document.querySelector('#sprint')
sprint.onpointerdown=a=>{sprint.setPointerCapture(a.pointerId);keys.add('run')}
sprint.onpointerup=sprint.onlostpointercapture=sprint.onpointercancel=()=>keys.delete('run')
document.querySelector('#jump').onpointerdown=()=>{view(m,68)[53]=1}
const crouch=document.querySelector('#crouch')
crouch.onpointerdown=a=>{crouch.setPointerCapture(a.pointerId);keys.add('low')}
crouch.onpointerup=crouch.onlostpointercapture=crouch.onpointercancel=()=>keys.delete('low')
onkeyup=a=>keys.delete(a.code)
onblur=()=>{keys.clear();pointers.clear();x=y=dx=dy=0;press|=32}
document.onvisibilitychange=()=>{if(document.hidden)press|=32}
document.onpointerlockchange=()=>{if(!document.pointerLockElement)press|=32}
// The first click only takes the pointer; after that left throws and right uses.
onmousedown=a=>{if(document.pointerLockElement)press|=[4,0,16][a.button]||0}
onmouseup=a=>{if(a.button===0&&document.pointerLockElement)press|=8}
canvas.oncontextmenu=a=>a.preventDefault()
act.onpointerdown=()=>{const s=view(hand,16);press|=s[0]&&(s[15]||!s[3])?2:1}
use.onpointerdown=()=>{press|=16}
toss.onpointerdown=a=>{if(a.isTrusted)toss.setPointerCapture(a.pointerId);press|=4}
toss.onpointerup=()=>{press|=8}
toss.onpointercancel=()=>{press|=2}
canvas.onpointerdown=a=>{
 if(a.isTrusted&&!document.pointerLockElement)canvas.setPointerCapture(a.pointerId)
 if(a.pointerType==="mouse"&&!document.pointerLockElement)canvas.requestPointerLock?.()?.catch(()=>{})
 pointers.set(a.pointerId,{x:a.clientX,y:a.clientY,move:a.pointerType!=='mouse'&&a.clientX<innerWidth*.45})
}
canvas.onpointermove=a=>{
 const p=pointers.get(a.pointerId)
 if(document.pointerLockElement){dx+=a.movementX*.0025;dy+=a.movementY*.0025}
 else if(p?.move){x=(a.clientX-p.x)/52;y=(p.y-a.clientY)/52}
 else if(p){dx+=(a.clientX-p.x)*.004;dy+=(a.clientY-p.y)*.004;p.x=a.clientX;p.y=a.clientY}
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=a=>{
 if(pointers.get(a.pointerId)?.move)x=y=0
 pointers.delete(a.pointerId)
}
canvas.onwebglcontextlost=a=>a.preventDefault()
canvas.onwebglcontextrestored=()=>location.reload()
const times=[]
window.stats={times,items:()=>({hand:Array.from(view(hand,16)),props:Array.from(view(props,128)),pose:Array.from(view(pose,52))})}
function draw(t){
 const desktop=matchMedia('(pointer:fine)').matches
 const scale=Math.min(Math.max(devicePixelRatio,desktop?1.75:1),Math.sqrt((desktop?3600000:1100000)/(innerWidth*innerHeight)))
 const w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale)
 gl.bindFramebuffer(gl.FRAMEBUFFER,target)
 gl.useProgram(program)
 gl.enable(gl.DEPTH_TEST)
 if(!last||canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)
  pigment(w,h)
  depth(w,h)
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete scene buffer')
 }
 const dt=last?t-last:0
 last=t
 view(m,68)[52]=Number(keys.has("ShiftLeft")||keys.has("ShiftRight")||keys.has("run"))
 view(m,68)[66]=Number(keys.has("KeyC")||keys.has("low"))
 e.frame(m,68,walls,wallSize,w/h,dt/1000,x+keys.has('KeyD')-keys.has('KeyA'),y+keys.has('KeyW')-keys.has('KeyS'),dx,dy)
 dx=dy=0
 const cards=e.carry(props,128,hand,16,m,68,walls,wallSize,drawn,256,w/h,dt/1000,press)
 press=0
 const box=nav.getBoundingClientRect()
 const count=e.paws(pose,52,posed,604,m,68,props,128,hand,16,drawn,cards*8,w/h,dt/1000,calm.matches,box.width?box.left/innerWidth*2-1:1,box.width?1-box.top/innerHeight*2:-1)
 const state=view(m,68)
 hear(state,()=>view(source,total*8),dt/1000)
 gl.uniformMatrix4fv(vp,false,state.subarray(0,16))
 gl.uniform3f(eye,state[16],state[21],state[17])
 gl.uniform1f(clock,t*.001)
 gl.clearColor(.55,.78,.9,1)
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
 const n=e.visible(source,total*8,visible,1800001,m,68,w/h,springs,total*4,dt/1000)
 const split=view(visible+n*40,1)[0]
 gl.bindBuffer(gl.ARRAY_BUFFER,records)
 gl.bufferSubData(gl.ARRAY_BUFFER,0,view(visible,n*10))
 gl.uniform4fv(tracks,state.subarray(28,52))
 gl.uniform1f(lift,state[58])
 gl.uniform1f(weight,state[25])
 gl.uniform1f(water,state[26])
 gl.uniform2f(viewport,w,h)
 gl.activeTexture(gl.TEXTURE3)
 if(state[25]>0){
  gl.bindTexture(gl.TEXTURE_2D,null)
  gl.bindFramebuffer(gl.FRAMEBUFFER,pond)
  gl.viewport(0,0,768,512)
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.uniform1i(mirrored,1)
  scene(split)
  gl.bindFramebuffer(gl.FRAMEBUFFER,target)
  gl.viewport(0,0,w,h)
 }
 gl.bindTexture(gl.TEXTURE_2D,mirror)
 gl.uniform1i(mirrored,0)
 scene(split)
 batch(grass,3,split,n-split)
 small(count,state,w,h)
 words(t)
 gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 gl.disable(gl.DEPTH_TEST)
 gl.useProgram(ink)
 gl.bindVertexArray(null)
 gl.drawArrays(gl.TRIANGLES,0,3)
 if(times.length>=600)times.shift()
 times.push(dt)
 Object.assign(stats,{motion:[state[25],state[52],state[57],state[58]],triangles:(state[25]>0?2:1)*(terrain.count/3+sphere.count/3*(1+split))+grass.count/3*(n-split)+1,pose:Array.from(state.slice(16,22)),bytes:e.memory.buffer.byteLength,start:stats.start||performance.now()})
 requestAnimationFrame(draw)
}
requestAnimationFrame(draw)

function scene(split){
 gl.bindVertexArray(terrain.vao)
 gl.uniform1i(mode,0)
 gl.drawElements(gl.TRIANGLES,terrain.count,gl.UNSIGNED_SHORT,0)
 // The sky uses the same sphere without per-instance attributes.
 gl.bindVertexArray(sphere.vao)
 gl.disableVertexAttribArray(1)
 gl.disableVertexAttribArray(2)
 batch(sphere,1)
 batch(sphere,2,0,split)
}

function small(count,state,w,h){
 const o=view(posed,604),part=view(shape,30)
 const draw=(k,line)=>{
  gl.uniform1f(of.hull,line)
  if(line)gl.cullFace(gl.FRONT)
  gl.drawElements(gl.TRIANGLES,part[k*2+1],gl.UNSIGNED_SHORT,part[k*2]*2)
  gl.cullFace(gl.BACK)
 }
 // Ink widths follow the drawing size, so a phone gets the same line as a desktop.
 const pen=Math.max(1.1,Math.min(w,h)/560)
 const thing=(a,near)=>{
  const far=near?0:Math.hypot(o[a+13]-state[16],o[a+14]-state[21],o[a+15]-state[17])
  gl.uniformMatrix4x3fv(of.frame,false,o.subarray(a+4,a+16))
  gl.uniform1f(of.lit,o[a+1])
  gl.uniform1f(of.bites,o[a+2])
  if(o[a]===5){
   gl.enable(gl.BLEND)
   gl.depthMask(false)
   draw(5,0)
   gl.depthMask(true)
   gl.disable(gl.BLEND)
   return
  }
  draw(o[a],0)
  if(far<30)draw(o[a],near?-1.7*pen:Math.min(1,2.2/Math.max(far,.1))*pen*(o[a+1]>0?1.9:1))
 }
 gl.useProgram(pawed)
 gl.bindVertexArray(things.vao)
 gl.enable(gl.CULL_FACE)
 gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA)
 gl.uniform2f(of.viewport,w,h)
 gl.uniform2f(of.spot,state[16],state[17])
 gl.uniform1i(of.furry,0)
 gl.uniformMatrix4fv(of.lens,false,state.subarray(0,16))
 gl.uniform3f(of.eye,state[16],state[21],state[17])
 gl.uniform3f(of.sun,.7447,.5542,-.3637)
 for(let a=92;a<92+count*16;a+=16)if(!o[a+3])thing(a,false)
 // What the walker holds lives in front of the eye and never touches the scenery.
 gl.depthRange(0,.02)
 gl.uniformMatrix4fv(of.lens,false,o.subarray(0,16))
 gl.uniform3f(of.eye,0,0,0)
 gl.uniform3fv(of.sun,o.subarray(16,19))
 for(let a=92;a<92+count*16;a+=16)if(o[a+3])thing(a,true)
 gl.uniform1f(of.lit,0)
 gl.uniform1i(of.furry,1)
 for(const a of [20,56])if(o[a+15]){
  gl.frontFace(a===56?gl.CW:gl.CCW)
  gl.uniformMatrix4x3fv(of.frame,false,o.subarray(a,a+12))
  gl.uniform3fv(of.wrist,o.subarray(a+12,a+15))
  gl.uniform2fv(of.bends,o.subarray(a+16,a+22))
  draw(0,0)
  draw(0,-1.7*pen)
 }
 gl.frontFace(gl.CCW)
 gl.depthRange(0,1)
 gl.disable(gl.CULL_FACE)
}

// Blood's item cues, heard from where the item is. An ear of corn lands softly.
function noise(cue,p){
 const a=(flung-1)*16
 const name={1:'pickup',3:'throw',4:'stow',6:'bite',8:p[a+6]?'grass':'thud'}[cue]
 if(name&&flung)playAt(name,p[a],p[a+2])
}

function words(t){
 const h=view(hand,16),held=h[0]>0
 const p=view(props,128),name=i=>p[i*16-10]?(p[i*16-4]>2?'Corn cob':'Corn'):'Rock'
 if(held)flung=h[0]
 if(h[11]!==cues){
  // A throw at the feet lands within one frame and hides its own cue.
  if(gripped&&!held&&h[10]===8)noise(3,p)
  cues=h[11]
  noise(h[10],p)
  if(h[10]===5||h[10]===7)note=t+1000
 }
 gripped=held
 const refused=t<note
 say(title,refused?(h[10]===5?"Doesn't fit":h[10]===7&&held&&name(h[0])==='Corn cob'?'All eaten':"Can't use that"):held?name(h[0]):h[2]?name(h[2]):'')
 const place=h[4]?'on stone pile':'in basket'
 say(help,h[15]?'Release to throw · Q cancel':held?(h[3]===1?'E put '+place+' · ':'')+'Hold click to throw · '+(name(h[0])==='Corn'?'F eat · ':'')+'Q drop':h[2]?'E pick up':'')
 hud.hidden=!title.textContent
 gauge.style.transform='scaleX('+h[1]+')'
 gauge.parentNode.hidden=!h[15]
 gauge.className=h[1]>=1?'full':''
 act.hidden=!held&&!h[2]
 toss.hidden=use.hidden=!held
 say(act,!held?'Pick up':h[3]&&!h[15]?'Put in':'Drop')
 say(use,held&&p[h[0]*16-10]?'Eat':'Use')
}
