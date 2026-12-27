const canvas=document.querySelector('canvas'), gl=canvas.getContext('webgl2',{alpha:false})
if(!gl) throw Error('WebGL2 unavailable')
const {instance:{exports:e}}=await WebAssembly.instantiateStreaming(fetch('./walk.wasm'))
e.__wasm_call_ctors()
const program=gl.createProgram()
for(const [kind,file] of [[gl.VERTEX_SHADER,'vert'],[gl.FRAGMENT_SHADER,'frag']]){
 const s=gl.createShader(kind)
 gl.shaderSource(s,await (await fetch('./'+file)).text())
 gl.compileShader(s)
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
 gl.attachShader(program,s)
}
gl.linkProgram(program)
if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
gl.useProgram(program)
gl.enable(gl.DEPTH_TEST)
const alloc=n=>e.blood_alloc(n*4,16), view=(p,n)=>new Float32Array(e.memory.buffer,p,n)
const m=alloc(24),v=alloc(174243),indices=alloc(172800),source=alloc(1248000),visible=alloc(1248001)
view(m,24).fill(0)
const shade=alloc(262144)
const map=new Uint8Array(e.memory.buffer,shade,1048576)
map.fill(0)
const total=e.plant(source,1248000,shade,1048576)
gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1024,1024,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array(e.memory.buffer,shade,1048576))
gl.generateMipmap(gl.TEXTURE_2D)
const records=gl.createBuffer()
gl.bindBuffer(gl.ARRAY_BUFFER,records)
gl.bufferData(gl.ARRAY_BUFFER,1248000*4,gl.DYNAMIC_DRAW)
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
const terrain=mesh(e.scene),sphere=mesh(e.orb),grass={vao:gl.createVertexArray(),count:15}
gl.bindVertexArray(terrain.vao)
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(e.memory.buffer,indices,terrain.count),gl.STATIC_DRAW)
const mode=gl.getUniformLocation(program,'mode')
function batch(mesh,id,start=0,n=1){
 gl.bindVertexArray(mesh.vao)
 gl.uniform1i(mode,id)
 if(id>=2)for(let i=1;i<=2;i++){
  gl.enableVertexAttribArray(i)
  gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,start*32+(i-1)*16)
  gl.vertexAttribDivisor(i,1)
 }
 gl.drawArraysInstanced(gl.TRIANGLES,0,mesh.count,n)
}
const uniform=name=>gl.getUniformLocation(program,name)
const vp=uniform('vp'),eye=uniform('eye'),clock=uniform('clock')
const keys=new Set(), pointers=new Map()
let dx=0,dy=0,x=0,y=0,last=0
onkeydown=a=>keys.add(a.code)
onkeyup=a=>keys.delete(a.code)
onblur=()=>{keys.clear();pointers.clear();x=y=dx=dy=0}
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
window.stats={times}
function draw(t){
 const scale=Math.min(devicePixelRatio,Math.sqrt(1000000/(innerWidth*innerHeight)))
 const w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale)
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}
 const dt=last?t-last:0
 last=t
 e.frame(m,24,w/h,dt/1000,x+keys.has('KeyD')-keys.has('KeyA'),y+keys.has('KeyW')-keys.has('KeyS'),dx,dy)
 dx=dy=0
 const state=view(m,24)
 gl.uniformMatrix4fv(vp,false,state.subarray(0,16))
 gl.uniform3f(eye,state[16],state[21],state[17])
 gl.uniform1f(clock,t*.001)
 gl.clearColor(.55,.78,.9,1)
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
 const n=e.visible(source,total*8,visible,1248001,m,24,w/h)
 const split=view(visible+n*32,1)[0]
 gl.bindBuffer(gl.ARRAY_BUFFER,records)
 gl.bufferSubData(gl.ARRAY_BUFFER,0,view(visible,n*8))
 gl.bindVertexArray(terrain.vao)
 gl.uniform1i(mode,0)
 gl.drawElements(gl.TRIANGLES,terrain.count,gl.UNSIGNED_SHORT,0)
 // The sky uses the same sphere without per-instance attributes.
 gl.bindVertexArray(sphere.vao)
 gl.disableVertexAttribArray(1)
 gl.disableVertexAttribArray(2)
 batch(sphere,1)
 batch(sphere,2,0,split)
 batch(grass,3,split,n-split)
 if(times.length>=600)times.shift()
 times.push(dt)
 Object.assign(stats,{pose:Array.from(state.slice(16,22)),bytes:e.memory.buffer.byteLength,start:stats.start||performance.now()})
 requestAnimationFrame(draw)
}
requestAnimationFrame(draw)
