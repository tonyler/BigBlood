import { BackSide, BufferAttribute, BufferGeometry, CatmullRomCurve3, CustomBlending, FrontSide, GLSL3, Matrix4, Mesh, OneMinusSrcAlphaFactor, Scene, ShaderMaterial, DynamicDrawUsage, SrcAlphaFactor, Vector2, Vector3, Vector4, ZeroFactor } from 'three'
import { mood } from '../world/plan.js'
import { PART, RIG, TOE, shapes } from '../character/shapes.js'
import { ROPE_PAINT, cord, weave } from '../character/gear.js'
import { FLAME, MORE } from '../character/paws.js'
import { LOGO, POT, colours } from '../character/looks.js'
import { brush, shadow } from './paint.js'
import { sunward } from './valley.js'

// Paws and small things. A paw is one skin whose toes and arm bend here.
const vert = /* glsl */`
in vec4 info;
uniform mat4 lens;
uniform bool inHand;
uniform vec3 rig[8];
uniform vec2 bends[3];
uniform vec3 toe[4],clasp,swing,hook;
uniform float reach;
uniform vec3 wrist;
uniform bool furry;
uniform float bites,hull;
uniform vec2 viewport;
uniform vec3 spot;
${shadow}
out vec3 rest,placed,facing;
out vec4 mark;
flat out float dim;
vec3 turn(vec3 v,vec3 k,float a){return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.-cos(a));}
void bend(inout vec3 p,inout vec3 n,vec3 joint,vec3 axis,float a){
 p=joint+turn(p-joint,axis,a);n=turn(n,axis,a);
}
void main(){
 vec3 p=position,n=normal;
 rest=position;mark=info;
 if(furry){
  int j=int(info.y);
  if(j==3){
   // The thumb swings about its root, reaches further and hooks over at its tip.
   vec3 joint=rig[6];
   float s=dot(p-joint,toe[3]),a=length(swing),h=length(hook),w=info.z;
   p+=toe[3]*max(s,0.)*(reach-1.)*w;
   if(a>.001)bend(p,n,joint,swing/a,a*w);
   if(h>.001)bend(p,n,joint+(a>.001?turn(toe[3],swing/a,a):toe[3])*reach*.3,hook/h,h*smoothstep(.2,.8,s)*w);
  }else{
  vec2 b=bends[j];
  // Toes round a thing: they lengthen, run straight past the palm, then follow a circle.
  float s=dot(p-rig[j*2],toe[j]);
  if(clasp.z>.001&&s>0.){
   vec3 joint=rig[j*2],axis=rig[j*2+1],off=(p-joint-toe[j]*s)*(1.-.17*min(clasp.z,1.));
   float far=min(s,.69)*(1.+clasp.z)+max(s-.69,0.),k=max(clasp.x,.001),t=max(far-clasp.y,0.)*k;
   vec3 q=joint+toe[j]*(min(far,clasp.y)+sin(t)/k)+cross(axis,toe[j])*(1.-cos(t))/k+turn(off,axis,t);
   p=mix(p,q,info.w);n=normalize(mix(n,turn(n,axis,t),info.w));
  }
  bend(p,n,rig[j*2],rig[j*2+1],b.x*info.z);
  bend(p,n,rig[j*2],vec3(0,1,0),b.y*info.z);
  }
  float a=length(wrist);
  if(a>.001)bend(p,n,vec3(0),wrist/a,a*smoothstep(-.25,2.1,position.z));
 }
 if(info.x==4.&&info.z>1.-.27*bites+.012*sin(info.y*62.8)&&bites>0.)p.xz*=.7;
 placed=(modelMatrix*vec4(p,1)).xyz;
 facing=normalize(mat3(modelMatrix)*n);
 // One look at the sun for the whole thing keeps the flat tones flat.
 vec3 from=inHand?spot:modelMatrix[3].xyz+vec3(0,.12,0);
 if(inHand){
  // The paws ask around them, so walking into shade darkens them step by step.
  float s=0.;
  for(int i=0;i<8;i++){float t=float(i)*2.4;s+=hidden(from+vec3(cos(t),0,sin(t))*(.16+.075*float(i)));}
  dim=dusk(from,s*.125);
 }else dim=dusk(from,(hidden(from)+hidden(from+vec3(.1,.05,0))+hidden(from+vec3(-.05,.1,.1)))/3.);
 gl_Position=lens*vec4(placed,1);
 if(hull!=0.){
  // The ink line: the same shape a little fatter, seen from behind.
  vec4 q=lens*vec4(placed+facing*.001,1);
  vec2 d=(q.xy/q.w-gl_Position.xy/gl_Position.w)*viewport;
  gl_Position.xy+=d/max(length(d),.0001)*hull*(1.+(furry?.18:.42)*sin(position.x*5.+position.z*4.+info.y*3.))*2./viewport*gl_Position.w;
  gl_Position.z+=.0006*gl_Position.w;
 }
 // What the walker holds lives in front of the eye and never touches the scenery.
 if(inHand)gl_Position.z=.02*(gl_Position.z+gl_Position.w)-gl_Position.w;
}`
const frag = /* glsl */`
in vec3 rest,placed,facing;
in vec4 mark;
flat in float dim;
uniform vec4 room;
uniform vec3 light,from;
uniform float bites,hull,lit,on;
uniform vec3 clasp,rig[8],toe[4];
// The coat, its light parts and a sleeve: lit and shaded.
uniform vec3 coat[2],sock[2],sleeve[2];
uniform float cuff;
out vec4 color;
${brush}
void main(){
 float kind=floor(mark.x+.5);
 if(kind==10.){
  float r=length(rest.xz);
  color=vec4(.16,.12,.21,.5*lit*(1.-smoothstep(.25,1.,r))*(1.-.6*dim));
  return;
 }
 if(hull!=0.){
  vec3 c=vec3(.17,.09,.12);
  if(lit>2.5)c=vec3(.7,.72,.76);
  else if(lit>1.5)c=vec3(.72,.95,.45);
  else if(lit>0.)c=mix(c,vec3(1,.93,.6),smoothstep(0.,.45,lit));
  color=vec4(c,0);
  return;
 }
 vec3 n=normalize(facing),ray=normalize(placed-from),c;
 float l=dot(n,light);
 if(kind==0.){
  // Two flat tones and one clean shadow: the Huahua's coat with light toes.
  vec3 q=rest-rig[6];
  float toes=rest.z+.40+.12*rest.x*rest.x,thumb=max(.22-dot(q,toe[3]),length(q-toe[3]*.62)-.62),day=smoothstep(-.01,.02,l);
  float near=max(0.,.35-abs(toes-thumb));
  toes=smoothstep(.01,-.01,min(toes,thumb)-near*near*.7);
  c=mix(mix(coat[1],coat[0],day),mix(sock[1],sock[0],day),toes);
  // Round pads underneath, painted on.
  float pad=length((rest.xz-vec2(0,.05))/vec2(.50,.40))-1.;
  if(clasp.z>.1)pad=1.;
  else for(float k=-1.;k<2.;k++)pad=min(pad,length((rest.xz-vec2(k*.60,-.98+.14*abs(k)))/vec2(.24,.27))-1.);
  c=mix(mix(vec3(.60,.34,.36),vec3(.93,.60,.55),smoothstep(-.4,-.38,l)),c,max(smoothstep(-.02,.03,pad),step(-.2,rest.y)));
  // Two short strokes part the three toes; on toes that close round a thing they run all the way.
  float along=atan(rest.y,-rest.z),taper=1.-pow(abs((along-.45)/.60),4.),closed=min(clasp.z,1.);
  float part=abs(abs(rest.x)-mix(.34,.24+.13*clamp(-rest.z-.3,0.,.76),closed));
  float wide=mix(.040*max(taper,0.),min(.024,1.4*fwidth(rest.x))*smoothstep(.75,.95,-rest.z),closed);
  if(rest.z<0.&&wide>0.)c=mix(vec3(.17,.09,.12),c,smoothstep(0.,.012,part-wide));
  c=mix(c,mix(sleeve[1],sleeve[0],day)*(1.-.25*smoothstep(cuff+.17,cuff+.15,rest.z)),smoothstep(cuff-.01,cuff+.01,rest.z));
  if(rest.z>cuff-.04&&rest.z<cuff)c=vec3(.17,.09,.12);
 }else if(kind==3.){
  // The held stone: broad flat faces and two dabs of a second colour.
  float dab=volume(rest*26.+2.),edge=volume(rest*70.)-.5,v=l+.08*edge+.16*(dab-.5);
  c=mix(vec3(.37,.33,.43),vec3(.67,.575,.50),smoothstep(-.01,.05,v));
  c=mix(c,vec3(.85,.75,.61),smoothstep(.72,.76,v));
  c=mix(c,c*vec3(.86,.85,.93),smoothstep(.62,.65,dab+.1*edge));
 }else if(kind==9.){
  vec3 q=rest*vec3(6,9,6);
  float chip=volume(q*1.1)+.36*volume(q*2.9),grit=volume(q*8.);
  float layer=volume(q*vec3(.5,2.6,.5)+chip*.33);
  float v=l+.35*(chip-.68);
  c=mix(vec3(.36,.325,.41),vec3(.70,.60,.50),smoothstep(-.02,.2,v));
  c=mix(c,vec3(.85,.76,.63),smoothstep(.62,.78,v));
  float seam=abs(volume(q*.9+4.)-.5);
  c*=.76+.2*chip+.16*layer;
  c*=.72+.28*smoothstep(.0,.035,seam+.02*chip);
  c*=.86+.14*smoothstep(.1,.2,layer);
  c+=.10*(grit-.5);
  float moss=n.y+.5*chip+.35*paint(q.xz*.7);
  c=mix(c,mix(vec3(.24,.30,.11),vec3(.63,.66,.24),smoothstep(.3,.9,v)),smoothstep(1.38,1.5,moss)*.8);
 }else if(kind==4.){
  bool cob=bites>0.&&mark.z>1.-.27*bites+.012*sin(mark.y*62.8);
  float row=floor(mark.y*10.),x=fract(mark.y*10.)*2.-1.;
  float down=mark.z*11.+.5*mod(row,2.),y=fract(down)*2.-1.;
  float gap=max(abs(x)*abs(x),y*y);
  float each=hash(vec2(row,floor(down)+3.));
  c=mix(vec3(.78,.42,.17),vec3(.98,.72,.21),smoothstep(-.02,.05,l+.1*(each-.5)));
  c=mix(c,vec3(1.,.88,.46),smoothstep(.52,.58,l-.35*gap));
  c=mix(c,vec3(.45,.22,.14),smoothstep(.80,.92,gap)*.8);
  if(cob){
   c=mix(vec3(.62,.46,.38),vec3(.93,.80,.56),smoothstep(-.2,.25,l));
   c*=.78+.22*smoothstep(.75,.3,gap);
  }
 }else if(kind==5.){
  float rib=paint(vec2(mark.y*5.,mark.z*1.5+3.))-.5;
  vec3 leaf=mix(vec3(.52,.64,.25),vec3(.82,.80,.42),smoothstep(.70,.76,mark.z+.35*rib));
  c=mix(leaf*vec3(.56,.62,.72),leaf,smoothstep(-.02,.04,l+.3*rib));
  c*=.72+.28*smoothstep(.03,.05,abs(mark.y-.5));
 }else if(kind==11.||kind==12.){
  // Plain paint for gear: its own colour in three flat tones; glossy things catch the sun.
  vec3 base=mark.yzw;
  c=mix(base*vec3(.52,.47,.62),base,smoothstep(-.01,.03,l));
  c=mix(c,min(base*1.14+.05,vec3(1)),smoothstep(.62,.66,l));
  if(kind==12.)c=mix(c,vec3(1.,.97,.90),.75*smoothstep(.955,.965,dot(n,normalize(light-ray))));
 }else if(kind==13.){
  c=mark.yzw*mix(.42,1.,on)+on*.25;
 }else if(kind==14.){
  // Three strands laid round each other.
  float s=fract(mark.z*21.+mark.y*2.),groove=smoothstep(.30,.48,abs(s-.5));
  c=mix(vec3(.56,.40,.28),vec3(.93,.78,.52),smoothstep(-.05,.05,l-.25*groove));
  c=mix(c,vec3(1.,.91,.70),smoothstep(.60,.66,l-.4*groove));
  c=mix(c,vec3(.42,.27,.20),.75*groove);
 }else if(kind==15.){
  float up=rest.y/.062,rim=1.-abs(dot(n,ray));
  c=mix(vec3(1.,.97,.74),vec3(1.,.70,.20),smoothstep(.25,.62,rim+.35*up));
  c=mix(c,vec3(1.,.42,.12),smoothstep(.75,1.05,rim+.45*up));
  c=mix(vec3(.45,.62,1.),c,smoothstep(.0,.16,up));
  color=vec4(c,0);
  return;
 }else{
  // Woven willow: flat strands pass over and under the uprights.
  float twist=0.,edge;
  vec2 q=vec2(mark.y*30.,mark.z*(kind==8.?9.:10.));
  if(kind==7.){
   q=vec2(mark.y*26.+mark.z,0.);
   edge=abs(fract(q.x)*2.-1.);
  }else{
   float row=floor(q.y);
   q.x+=.5*mod(row,2.);
   edge=max(abs(fract(q.y)*2.-1.),pow(abs(fract(q.x)*2.-1.),2.)*.98);
   twist=hash(vec2(floor(q.x),row));
  }
  float grain=paint(vec2(q.x*2.,mark.z*110.+mark.y*60.*step(6.5,kind)*step(kind,7.5)));
  float v=l+.2*(grain-.5)-.25*edge*edge;
  c=mix(vec3(.36,.215,.20),vec3(.80,.555,.30),smoothstep(-.15,.2,v))*(.86+.2*twist+.1*grain);
  c=mix(c,vec3(.97,.78,.48),smoothstep(.5,.7,v)*.7);
  c=mix(c,vec3(.23,.13,.14),smoothstep(.74,.96,edge)*.85);
  if(kind==8.)c*=mix(.5,.95,smoothstep(.05,1.,mark.z));
 }
 c*=mix(mix(vec3(1),vec3(.52,.55,.70),dim),room.rgb,room.a);
 if(lit>0.&&lit<1.5)c*=1.+.10*lit;
 color=vec4(air(c,distance(placed,from)),0);
}`

const RINGS = 150, SIDES = 7

// Shape, ink line and soft shadow of every small thing, as posed by Paws.
export class Small {
  constructor(scene, valley) {
    this.scene = scene
    const { corners, index, parts } = shapes(MORE), count = corners.length / 10
    const pick = (from, size) => {
      const out = new Float32Array(count * size)
      for (let i = 0; i < count; i++) for (let k = 0; k < size; k++) out[i * size + k] = corners[i * 10 + from + k]
      return new BufferAttribute(out, size)
    }
    const position = pick(0, 3), normal = pick(3, 3), info = pick(6, 4), order = new BufferAttribute(index, 1)
    this.geometry = parts.map(([start, n]) => {
      const g = new BufferGeometry()
      g.setAttribute('position', position); g.setAttribute('normal', normal); g.setAttribute('info', info)
      g.setIndex(order)
      g.setDrawRange(start, n)
      return g
    })
    const { sunMap, sunMatrix, sunTexel, shade, plan, viewport } = valley.uniforms
    this.shared = { sunMap, sunMatrix, sunTexel, shade, plan, viewport, spot: { value: new Vector3() }, room: { value: new Vector4() }, coat: { value: [] }, sock: { value: [] }, sleeve: { value: [] }, cuff: { value: 9 }, rig: { value: RIG }, toe: { value: TOE } }
    this.worldLens = { value: new Matrix4() }; this.handLens = { value: new Matrix4() }
    this.worldEye = { value: new Vector3() }; this.handEye = { value: new Vector3() }
    this.worldSun = { value: sunward }; this.handSun = { value: new Vector3() }
    this.taps = valley.quality.taps
    this.wear(colours(LOGO), true)
    this.pool = []; this.echoes = []
    this.place = new Matrix4()
    this.hands = [0, 1].map(() => this.thing())
    // One for the walker, the others for friends who climb.
    this.ropes = [0, 1, 2].map(() => { const t = this.thing(); t.shape = this.ribbon(); return t })
    this.rope = this.ropes[0]
  }
  thing(scene = this.scene) {
    const uniforms = {
      ...this.shared, lens: this.worldLens, from: this.worldEye, light: this.worldSun, inHand: { value: false }, furry: { value: false },
      bends: { value: [0, 1, 2].map(() => new Vector2()) }, wrist: { value: new Vector3() }, clasp: { value: new Vector3() }, swing: { value: new Vector3() }, hook: { value: new Vector3() }, reach: { value: 1 }, bites: { value: 0 }, on: { value: 0 }, lit: { value: 0 }, hull: { value: 0 }
    }
    const make = (more, extra) => {
      const m = new Mesh(this.geometry[0], new ShaderMaterial({ glslVersion: GLSL3, vertexShader: vert, fragmentShader: frag, defines: { TAPS: this.taps }, uniforms: { ...uniforms, ...extra }, ...more }))
      m.frustumCulled = false; m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.visible = false; m.renderOrder = -1
      scene.add(m)
      return m
    }
    const line = { value: 1 }
    return { body: make({ side: FrontSide }), ink: make({ side: BackSide }, { hull: line }), uniforms, line }
  }
  // Paws in the colours of a look.
  wear({ lit, dim }, socks, sleeves) {
    const { coat, sock, sleeve, cuff } = this.shared, pair = name => [new Vector3(...lit[POT[name]]), new Vector3(...dim[POT[name]])]
    coat.value = pair('coat'); sock.value = pair(socks ? 'light' : 'coat'); sleeve.value = pair('top')
    cuff.value = sleeves ? 0.55 : 9
  }
  // A rope is woven anew each frame along the points it hangs on.
  ribbon() {
    const g = new BufferGeometry(), n = RINGS * (SIDES + 1), index = []
    for (const [name, size] of [['position', 3], ['normal', 3], ['info', 4]]) g.setAttribute(name, new BufferAttribute(new Float32Array(n * size), size).setUsage(DynamicDrawUsage))
    weave(RINGS, SIDES, 0, index)
    g.setIndex(index)
    return g
  }
  string(points, pen, eye, t = this.rope) {
    const g = t.shape, { position, normal, info } = g.attributes, origin = points[Math.min(3, points.length - 1)]
    // Even steps along a smooth line through the points.
    const curve = new CatmullRomCurve3(points.map(p => p.clone().sub(origin)), false, 'centripetal')
    const list = Array.from({ length: RINGS }, (_, i) => curve.getPoint(i / (RINGS - 1)))
    let i = 0
    cord(list, (k, last) => k === last ? 0.002 : k > last - 3 ? 0.027 : 0.0135, SIDES, (p, q, around, along) => {
      position.setXYZ(i, p.x, p.y, p.z); normal.setXYZ(i, q.x, q.y, q.z); info.setXYZW(i++, ROPE_PAINT, around, along, 0)
    })
    position.needsUpdate = normal.needsUpdate = info.needsUpdate = true
    this.show(t, g, this.place.makeTranslation(origin), false, Math.min(1, 2.2 / Math.max(0.1, origin.distanceTo(eye))) * pen)
  }
  disc(t) {
    // Ground shadows darken the colour and leave the ink weight alone.
    Object.assign(t.body.material, {
      transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor,
      blendSrcAlpha: ZeroFactor, blendDstAlpha: OneMinusSrcAlphaFactor
    })
    t.flat = true
  }
  show(t, part, frame, near, ink) {
    const u = t.uniforms
    for (const m of [t.body, t.ink]) {
      m.geometry = part.isBufferGeometry ? part : this.geometry[part]
      m.matrixWorld.copy(frame)
      m.visible = true
      const w = m.material.uniforms
      w.lens = near ? this.handLens : this.worldLens
      w.from = near ? this.handEye : this.worldEye
      w.light = near ? this.handSun : this.worldSun
      w.inHand.value = near
      m.material.uniformsNeedUpdate = true
    }
    u.inHand.value = near
    t.ink.visible = ink > 0
    t.line.value = ink
  }
  // Seen from outside, `dog` shows what the walker holds and the walker's own paws stay away.
  update(camera, walker, paws, w, h, dog = null, others = []) {
    const eye = this.worldEye.value.copy(camera.position)
    this.shared.spot.value.copy(eye); this.shared.room.value.set(...mood(walker.x, walker.z, walker.foot))
    this.worldLens.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    const { half, aspect } = paws.lens, near = 0.02, far = 4
    this.handLens.value.set(1 / (half * aspect), 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, (far + near) / (near - far), 2 * far * near / (near - far), 0, 0, -1, 0)
    this.handSun.value.copy(paws.sun)
    // Ink widths follow the drawing size, so a phone gets the same line as a desktop.
    const pen = Math.max(1.1, Math.min(w, h) / 560)
    for (const t of this.pool) t.body.visible = t.ink.visible = false
    const free = { flat: 0, solid: 0 }
    for (const t of this.ropes) t.body.visible = t.ink.visible = false
    const rope = dog?.cord(paws.held?.line) ?? paws.cord
    if (rope) this.string(rope, pen, eye)
    others.filter(o => o.body.doing.apart && o.body.doing.climb && o.body.doing.climb < 3).slice(0, 2).forEach((o, k) => this.string(o.cord(null), pen, eye, this.ropes[k + 1]))
    for (const e of [...dog ? [...paws.things.filter(e => !e.held), ...dog.things] : paws.things, ...others.flatMap(o => o.things)]) {
      const flat = e.shape === PART.shadow, wanted = free[flat ? 'flat' : 'solid']++
      let t = this.pool.filter(o => !!o.flat === flat)[wanted]
      if (!t) { t = this.thing(); if (flat) this.disc(t); this.pool.push(t) }
      t.uniforms.lit.value = e.lit
      t.uniforms.bites.value = e.bites
      t.uniforms.on.value = e.on ? 1 : 0
      const m = e.frame.elements, away = e.held ? 0 : Math.hypot(m[12] - eye.x, m[13] - eye.y, m[14] - eye.z)
      this.show(t, e.shape, e.frame, e.held, flat || away >= 30 || e.shape === FLAME ? 0 : e.held ? 1.7 * pen : Math.min(1, 2.2 / Math.max(away, 0.1)) * pen * (e.lit > 0 ? 1.9 : 1))
    }
    paws.hands.forEach((o, k) => {
      const t = this.hands[k], u = t.uniforms
      if (!o.shown || dog) { t.body.visible = t.ink.visible = false; return }
      u.furry.value = true
      u.wrist.value.copy(o.wrist)
      u.clasp.value.copy(o.clasp)
      u.swing.value.copy(o.swing); u.hook.value.copy(o.hook); u.reach.value = o.reach
      u.bends.value.forEach((b, j) => b.set(o.bend, o.fan * (j - 1)))
      this.show(t, PART.paw, o.frame, true, 1.7 * pen)
    })
  }
  // What the Huahua holds, upside down for the pond's mirror; nothing once that is painted.
  echo(things, waterY = 0) {
    for (const t of this.echoes) t.body.visible = false
    things.forEach((e, k) => {
      const t = this.echoes[k] ??= this.thing(), m = this.place.makeScale(1, -1, 1).setPosition(0, 2 * waterY, 0).multiply(e.frame)
      t.uniforms.bites.value = e.bites; t.uniforms.on.value = e.on ? 1 : 0
      this.show(t, e.shape, m, false, 0)
    })
  }
}
