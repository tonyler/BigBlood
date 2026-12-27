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
const v=alloc(460800),m=alloc(24)
view(m,24).fill(0)
const count=e.scene(v,460800)
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
gl.bufferData(gl.ARRAY_BUFFER,view(v,count*3),gl.STATIC_DRAW)
gl.enableVertexAttribArray(0)
gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0)
const uniform=name=>gl.getUniformLocation(program,name)
const vp=uniform('vp'),eye=uniform('eye'),clock=uniform('clock')
const keys=new Set(), pointers=new Map()
let dx=0,dy=0,x=0,y=0,last=0
onkeydown=a=>keys.add(a.code)
onkeyup=a=>keys.delete(a.code)
onblur=()=>{keys.clear();pointers.clear();x=y=dx=dy=0}
canvas.onpointerdown=a=>{
 if(a.pointerType==='mouse') canvas.requestPointerLock?.()?.catch(()=>{})
 canvas.setPointerCapture(a.pointerId)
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
 gl.drawArrays(gl.TRIANGLES,0,count)
 if(times.length>=600)times.shift()
 times.push(dt)
 Object.assign(stats,{pose:Array.from(state.slice(16,22)),bytes:e.memory.buffer.byteLength,start:stats.start||performance.now()})
 requestAnimationFrame(draw)
}
requestAnimationFrame(draw)
