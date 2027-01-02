import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, OneMinusSrcAlphaFactor, PlaneGeometry, Quaternion, ShaderMaterial, SrcAlphaFactor, Vector2, Vector3, Vector4, ZeroFactor } from '../../vendor/three.core.js'
import { BONE, BONES, EAR, EYE, chin } from '../character/huahua.js'
import { Body } from '../character/moves.js'
import { CHOICES, LOGO, POT, POTS, colours, tidy } from '../character/looks.js'
import { FLOWERY, NORDIC, STRANDS, dressing } from '../character/wardrobe.js'
import { FLAME, partOf } from '../character/paws.js'
import { AWAY } from '../game/items.js'
import { KINDS } from '../game/kinds.js'
import { rounded } from './globe.js'
import { brush, shadow } from './paint.js'
import { sunward } from './valley.js'
import { mood } from '../world/plan.js'

// Huahuas in the valley. One mesh wears everything; bones bend it and the coat, its
// markings and the face are painted here, so a new colour costs nothing.
const FINE = 2048                   // steps to one in `info`, half as many for its paint and pot, which are whole numbers up to 31; see `short`
const vert = /* glsl */`
in vec3 rest;
in vec4 info,carry,share;
uniform mat4 bones[${BONES.length}];
uniform mat4 stand;
uniform float hull;
uniform vec2 viewport;
uniform bool mirrored;
uniform float waterY;
uniform vec3 eye;
${rounded}
${shadow}
out vec3 still,placed,facing;
out vec4 mark;
flat out float gloom;
void main(){
 still=rest;mark=info/${FINE}.;mark.xy*=2.;
 mat4 m=stand*(bones[int(carry.x)]*share.x+bones[int(carry.y)]*share.y+bones[int(carry.z)]*share.z+bones[int(carry.w)]*share.w);
 placed=(m*vec4(position,1)).xyz;
 facing=normalize(mat3(m)*normal);
 vec3 from=stand[3].xyz;
 float s=0.;
 for(int i=0;i<6;i++){float t=float(i)*2.4;s+=hidden(from+vec3(.16*cos(t),.25+.14*float(i),.16*sin(t)));}
 gloom=dusk(from+vec3(0,.3,0),s/6.);
 vec3 p=placed;
 if(mirrored)p.y=2.*waterY-p.y;
 p=rounded(p);
 gl_Position=seen(p);
 if(hull!=0.){
  vec3 f=facing;
  if(mirrored)f.y=-f.y;
  vec4 q=seen(p+f*.001);
  vec2 d=(q.xy/q.w-gl_Position.xy/gl_Position.w)*viewport;
  gl_Position.xy+=d/max(length(d),.0001)*hull*(1.+.18*sin(rest.x*17.+rest.y*23.))*2./viewport*gl_Position.w;
  gl_Position.z+=.0004*gl_Position.w;
  // Eyes lie flat on the face: their line only shows where they stand out against the open.
  if(int(mark.x+.5)==${1}){vec4 back=projectionMatrix*vec4(mat3(viewMatrix)*(p-cameraPosition)-vec3(0,0,.05),1);gl_Position.z=back.z/back.w*gl_Position.w;}
 }
}`
const n = v => '(' + v.toFixed(5) + ')'
const frag = /* glsl */`
in vec3 still,placed,facing;
in vec4 mark;
flat in float gloom;
uniform vec4 room;
uniform vec3 light,eye;
uniform vec3 lit[${POTS.length}],dim[${POTS.length}];
uniform float hull,blink,open,wide,waterY;
uniform bool mirrored;
uniform vec2 gaze;
uniform int eyes,mouth,cheeks;
uniform bool blaze,belly,socks,patched,spots;
out vec4 color;
${brush}
// How far a pixel lies inside an outline. It compares with the pixels beside it, and those must
// have worked it out too: inside an 'if' about where on the coat we are, graphics cards guess at
// the border and leave a line of dark dots. So such places are masks to multiply with instead.
float in_(float d){float w=max(fwidth(d),.00001);return 1.-smoothstep(-w*.7,w*.7,d);}
// Half the width of the white blaze at a height of the face, traced from the logo.
float blazing(float y){
 float w=.066*sqrt(max(0.,1.-pow(max(0.,(y-.30)/.072),2.)))-.02*step(.372,y);
 w=mix(.09,w,smoothstep(0.,.33,y));w=mix(.187,w,smoothstep(-.34,0.,y));
 w=mix(.375,w,smoothstep(-.53,-.34,y));w=mix(.43,w,smoothstep(-.69,-.53,y));
 return w;
}
float star(vec2 p,float r){float a=atan(p.x,p.y),k=mod(a+.6283,1.2566)-.6283;return length(p)*(cos(k)+1.05*abs(sin(k)))-r;}
void main(){
 if(mirrored&&placed.y<waterY)discard;
 if(gl_FrontFacing==(mirrored!=(hull!=0.)))discard;
 if(hull!=0.){color=vec4(.17,.09,.12,0);return;}
 vec3 n=normalize(facing),ray=normalize(placed-eye),ink=vec3(.17,.09,.12);
 float l=dot(n,light),day=smoothstep(-.01,.02,l);
 int kind=int(mark.x+.5),pot=int(mark.y+.5);
 vec3 c,a,b,p=still;
 // A hard edge between light and shade would lie on the face like a dark disc when the sun is
 // behind it. The head goes over softly, and its front never gets quite dark.
 if(kind<2)day=mix(day,.42+.58*smoothstep(-.95,.6,l),smoothstep(.585,.615,p.y));
 float X=abs(p.x);
 vec3 coat=mix(dim[0],lit[0],day),pale=mix(dim[1],lit[1],day),rim=mix(lit[2]*vec3(.70,.60,.66),lit[2],day);
 if(kind==${0}){
  c=coat;
  vec2 h=vec2(X,p.y-.845)/.25;
  float face=float(p.z>(p.y>.65?.0:.085)&&p.y>.585);
  // The ear: its own colour at the edge, white in the bowl.
  vec2 e=vec2(X-${n(EAR.root[0])},p.y-${n(EAR.root[1])}),axis=vec2(${n(EAR.tip[0] - EAR.root[0])},${n(EAR.tip[1] - EAR.root[1])});
  float along=clamp(dot(e,axis)/dot(axis,axis),0.,1.),r=mix(${n(EAR.r)},${n(EAR.s)},along)+${n(EAR.full * 4)}*along*(1.-along);
  float up=dot(e,axis)/length(axis),off=length(e-axis*along);
  float hole=off-r*.70,skull=1.-length(vec2(p.x/.25,(p.y-.845)/.2375));
  float front=float(p.y>.90&&up>.0)*step(${n(EAR.root[2])}-${n(EAR.flat * 0.62)}*sqrt(max(0.,r*r-off*off)),p.z)*in_(skull+.02);
  c=mix(c,rim,in_(hole-.020)*front);
  c=mix(c,mix(lit[1],dim[1],.55*smoothstep(.10,-.02,up)),in_(hole)*front);
  if(patched)c=mix(c,rim,face*in_(length((p.xy-vec2(${n(EYE.at[0])},.822))/vec2(.125,.135))-1.));
  if(spots){
   vec3 q=p*vec3(8.,7.,8.)+4.;
   c=mix(c,rim,in_(.66-volume(q)-.02*step(.62,p.y)));
  }
  if(blaze)c=mix(c,pale,face*in_(h.x-blazing(h.y)));
  if(cheeks==1)c=mix(c,mix(c,vec3(1.,.42,.42),.7),face*in_(length((vec2(X,p.y)-vec2(.160,.690))/vec2(.034,.021))-1.));
  if(cheeks==2)for(int i=0;i<3;i++)c=mix(c,lit[2]*.72,face*in_(length(vec2(X,p.y)-vec2(.128+.024*float(i),.690+.015*float(i%2)))-.0058));
  if(belly)c=mix(c,pale,float(p.y<.60&&p.z>0.&&X<.16)*in_(length(vec2(p.x,p.y-.415)/vec2(.098,p.y>.415?.150:.120))-1.));
  if(socks){
   float hand=dot(vec2(X,p.y)-vec2(.243,.366),vec2(.55,-.835));
   c=mix(c,pale,float(X>.2&&p.y<.46)*in_(-hand));
   c=mix(c,pale,float(X<.2)*in_(p.y-.098-.012*sin(p.x*60.+p.z*50.)));
   c=mix(c,pale,float(p.z<-.17&&p.y<.60)*in_(.475-p.y));
  }
  // The muzzle: a stroke down from the nose and the mouth.
  float d,muzzle=face*step(.12,p.z);
  vec2 q=vec2(X,p.y);
  if(mouth==3)d=q.y>.640?abs(length(q-vec2(0,.628))-.044):length(q-vec2(.0423,.640));
  else d=q.y<.680?abs(length(q-vec2(.034,.680))-.034):min(length(q-vec2(0,.680)),length(q-vec2(.068,.680)));
  d=min(d,max(X,abs(p.y-.697)-.017));
  d-=.0042;
  c=mix(c,ink,muzzle*in_(d));
  if(open>.02){
   // The skin between lip and chin stretches as the jaw drops: that is the mouth.
   float m=X/(1.+.22*wide),lip=mouth==3?.628+sqrt(max(0.,.0019-m*m)):.680-sqrt(max(0.,.00116-(m-.034)*(m-.034)));
   float low=mix(lip,.621+12.*m*m,smoothstep(0.,.3,open)),gape=max(max(p.y-lip,low-p.y),m-.062);
   c=mix(c,vec3(.30,.09,.13),muzzle*in_(gape));
   c=mix(c,ink,muzzle*in_(abs(gape)-.0032));
  }
  c*=1.-.28*mark.w;
 }else if(kind==${1}){
  vec2 q=mark.zw;
  float r=length(q);
  c=rim;
  vec2 g=q-gaze*.16;
  vec3 dark=lit[4];
  float iris=in_(length(g)-.79);
  vec3 ball=mix(dark,dark*.62,in_(length(g)-.46));
  ball=mix(ball,min(dark*1.35+.03,vec3(1)),in_(length((g-vec2(0,-.40))/vec2(.50,.27))-1.)*.55*smoothstep(.25,.5,max(dark.r,max(dark.g,dark.b))));
  c=mix(c,ball,iris);
  if(eyes==4){
   c=mix(c,vec3(1.,.99,.90),in_(star(g-vec2(.24,.26),.27)));
   c=mix(c,vec3(1.,.99,.90),in_(star(g+vec2(.30,.28),.15)));
  }else{
   c=mix(c,vec3(1.,.995,.93),in_(length(g-vec2(.28,.38))-.235));
   c=mix(c,vec3(1.,.995,.93),in_(length(g+vec2(.33,.48))-.135));
  }
  // Lids: their edge comes down as the eye closes, and some looks keep them low.
  float inner=-q.x*mark.y,edge=1.4;
  if(eyes==1)edge=.18;
  if(eyes==3)edge=.56-.52*inner;
  edge=mix(edge,-1.05,blink);
  if(eyes==2){
   float arc=abs(length((q-vec2(0,-.42))/vec2(.62,.72))-1.)*.66;
   c=mix(coat,ink,in_(max(arc-.085,-.34-q.y)));
  }else{
   float d=edge-.10*(1.-q.x*q.x)*sign(edge)-q.y;
   c=mix(c,coat,in_(d));
   c=mix(c,ink,step(edge,1.1)*in_(abs(d)-.045));
  }
 }else{
  a=lit[pot];b=dim[pot];
  float v=l;
  if(kind==${2}){
   float band=X>.17?dot(vec2(X,p.y),vec2(.738,-.674)):p.y;
   if(sin(band*165.)>.0){a=lit[1];b=dim[1];}
  }else if(kind==${3}){
   float rib=abs(fract(atan(p.x,p.z)*7.6)-.5);
   v+=.30*(rib-.25);
  }else if(kind==${4}){
   float z=abs(fract(atan(p.x,p.z)*2.55+.5)-.5)*2.,y=(p.y+p.z*.08-.967)/.022;
   if(abs(y-(z*1.5-.75))<.42){a=lit[1];b=dim[1];}
  }else if(kind==${5}){
   v+=.34*(paint(vec2(atan(p.x,p.z)*13.,p.y*9.+2.))-.5);
  }else if(kind==${FLOWERY}){
   // Flowers in rows, laid round the body and round the sleeves. All is worked out from one smooth
   // place, so the rows have no seams of dots.
   vec2 q=X>.165?vec2(p.z+.02,dot(vec2(X,p.y),vec2(.55,-.835))):vec2(atan(p.x,p.z)*.135,p.y);
   float w=1.2*max(length(dFdx(p)),length(dFdy(p)))+.0006;q/=.062;q.x+=.5*mod(floor(q.y),2.);
   vec2 g=fract(q)-.5,s=floor(q);g+=.12*vec2(sin(s.x*5.+s.y*3.),cos(s.x*3.-s.y*7.));
   float r=length(g)*.062,turn=atan(g.x,g.y)+s.x*2.+s.y;
   a=mix(a,lit[1],1.-smoothstep(-w,w,r-.0145-.0065*cos(turn*5.)));b=mix(b,dim[1],1.-smoothstep(-w,w,r-.0145-.0065*cos(turn*5.)));
   float heart=1.-smoothstep(-w,w,r-.0062);a=mix(a,lit[18],heart);b=mix(b,dim[18],heart);
  }else if(kind==${NORDIC}){
   // Ribs all over and a row of white zigzags across the chest and round the sleeves.
   float down=X>.165?dot(vec2(X,p.y),vec2(.738,-.674))+.285:p.y-.475,round_=X>.165?p.z*14.:atan(p.x,p.z)*2.55;
   v+=.22*(abs(fract(round_*3.)-.5)-.25);
   float z=abs(fract(round_+.5)-.5)*2.,y=down/.024;
   if(abs(y-(z*1.5-.75))<.40||abs(abs(y)-1.75)<.22){a=lit[1];b=dim[1];}
  }
  c=mix(b,a,smoothstep(-.01,.03,v));
  c=mix(c,min(a*1.12+.05,vec3(1)),smoothstep(.66,.70,v));
  if(kind==12)c=mix(c,vec3(1.,.98,.92),.8*smoothstep(.950,.962,dot(n,normalize(light-ray))));
  if(kind==${6}){
   // Dark glass with two slanted streaks of sky.
   float g=p.x+p.y*.55;
   c=mix(vec3(.13,.11,.17),vec3(.30,.28,.42),smoothstep(.74,.90,p.y));
   c=mix(c,vec3(.80,.90,1.),.75*(in_(abs(g-.575)-.016)+in_(abs(g-.625)-.007)));
  }
  c*=1.-.30*mark.w*step(float(kind),10.5+.5)*step(1.5,float(kind));
 }
 c*=mix(mix(vec3(1),vec3(.62,.54,.67),gloom),room.rgb,room.a);
 color=vec4(air(c,placed,eye),0);
}`
const discVert = 'in vec4 spot;in float weight;out vec2 at;out float dark;void main(){at=position.xz;dark=weight;gl_Position=projectionMatrix*viewMatrix*vec4(position*spot.w+spot.xyz,1.);}'
const discFrag = 'in vec2 at;in float dark;out vec4 color;void main(){color=vec4(.16,.12,.21,dark*(1.-smoothstep(.15,1.,length(at))));}'

// The soft round shadows under all Huahuas of a scene, drawn in one go: one for each would cost a phone
// as much as a house. Each Huahua keeps its own; `fill` takes those to be seen, right before a picture is made.
export class Discs {
  static of(scene) { return scene.userData.discs ??= new Discs(scene) }
  constructor(scene) {
    this.all = []
    const g = this.geometry = new InstancedBufferGeometry(), flat = new PlaneGeometry(2, 2, 1, 1).rotateX(-Math.PI / 2)
    g.setIndex(flat.index); g.setAttribute('position', flat.attributes.position)
    this.room(32)
    this.mesh = new Mesh(g, new ShaderMaterial({
      glslVersion: GLSL3, vertexShader: discVert, fragmentShader: discFrag, transparent: true, depthWrite: false, side: DoubleSide,
      blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneMinusSrcAlphaFactor
    }))
    this.mesh.frustumCulled = this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = -1
    scene.add(this.mesh); this.fill()
  }
  room(many) {
    this.geometry.dispose()
    for (const [name, size] of [['spot', 4], ['weight', 1]]) this.geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(many * size), size).setUsage(DynamicDrawUsage))
  }
  add() { const disc = { visible: false, x: 0, y: 0, z: 0, r: 0, weight: 0.5 }; this.all.push(disc); return disc }
  fill() {
    const seen = this.all.filter(d => d.visible), n = this.geometry.instanceCount = seen.length
    this.mesh.visible = n > 0
    if (!n) return
    if (n > this.geometry.attributes.weight.count) this.room(n * 2)
    const { spot, weight } = this.geometry.attributes
    seen.forEach((d, i) => { spot.setXYZW(i, d.x, d.y, d.z, d.r); weight.setX(i, d.weight) })
    spot.needsUpdate = weight.needsUpdate = true
  }
}

// Beards go with the chin; the rest of the face stays with the head. A backpack
// swings a little, all but the front of its straps.
const BAG = ['pack', 'flap', 'leather', 'straw', 'chute', 'sash', 'back'].map(name => POT[name])
function jawed(d) {
  for (let i = 0; i < d.info.length; i += 4) {
    const kind = Math.round(d.info[i]), at = i / 4 * 3
    if (/^pack|^back:satchel/.test(d.pieces.at(-1)) && d.bones[i] === BONE.chest && d.share[i] > 0.999 && BAG.includes(Math.round(d.info[i + 1]))) {
      const w = Math.min(1, Math.max(0, (-0.07 - d.rest[at + 2]) / 0.05))
      d.bones[i + 1] = BONE.pack; d.share[i] = 1 - w; d.share[i + 1] = w
      continue
    }
    if (kind !== STRANDS || d.bones[i] !== BONE.head || d.share[i] < 0.999) continue
    const w = chin(d.rest[at], d.rest[at + 1], d.rest[at + 2])
    d.bones[i + 1] = BONE.jaw; d.share[i] = 1 - w; d.share[i + 1] = w
  }
  return d
}
const X = new Vector3(1, 0, 0), lean = new Quaternion(), spin = new Quaternion(), size = new Vector3(), tilted = new Matrix4()

// How finely it is made: up close, a few steps away, and far off. Each up to a distance in metres
// as the usual lens shows it. Every other frame is enough for those far away, or even fewer.
const CELLS = [0, 0.018, 0.045], UPTO = [9, 26, Infinity]
export const rest = d => d < 14 ? 1 : d < 40 ? 2 : d < 90 ? 3 : 5
// A body is thousands of points, and dozens of bodies are about: its numbers are kept as short as nobody can see.
// What the bones share adds up to exactly one, or a dog far from the middle of the valley would tremble. Where a skirt
// opens the hips hold back: they have less than nothing of it, so a share needs room for its minus.
export const short = d => {
  const n = d.position.length / 3, normal = new Int16Array(n * 4), info = new Int16Array(n * 4), share = new Int16Array(n * 4)
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) normal[i * 4 + k] = Math.round(d.normal[i * 3 + k] * 32767)
    let left = 32767, most = 0
    for (let k = 0; k < 4; k++) {
      const j = i * 4 + k
      info[j] = Math.round(d.info[j] * (k < 2 ? FINE / 2 : FINE)); left -= share[j] = Math.round(d.share[j] * 32767)
      if (d.share[j] > d.share[i * 4 + most]) most = k
    }
    share[i * 4 + most] += left
  }
  return { position: [d.position, 3], rest: [d.rest, 3], normal: [normal, 4, true], info: [info, 4], carry: [d.bones, 4], share: [share, 4, true], index: n < 65536 ? new Uint16Array(d.index) : d.index }
}
const sized = d => {
  const g = new BufferGeometry(), { index, ...lists } = short(d)
  for (const name in lists) g.setAttribute(name, new BufferAttribute(...lists[name]))
  g.setIndex(new BufferAttribute(index, 1))
  g.computeBoundingSphere()
  // The graphics chip has it from then on; the page keeps no second copy.
  for (const a of [...Object.values(g.attributes), g.index]) a.onUpload(function () { this.array = null })
  return g
}

// The plain body of any Huahua: another player who comes is seen at once in this one, in its own colours, and gets
// hat and coat as soon as they are made. It is made once and never let go.
const bare = { work: null, shape: null, make() { this.work ??= dressing(LOGO, CELLS[2]); const { done, value } = this.work.next(); if (done) this.shape = sized(jawed(value)); return done } }

// One Huahua standing in the valley.
export class Dog {
  constructor(scene, valley) {
    const { sunMap, sunMatrix, sunTexel, shade, plan, viewport, mirrored, waterY, eye, murk, ball } = valley.uniforms
    this.body = new Body()
    this.valley = valley; this.close = valley.quality?.close ?? 1     // how far off it is still drawn finely
    this.frame = new Matrix4()
    this.place = null; this.moved = [0, 0]
    const thing = shape => ({ shape, lit: 0, bites: 0, held: false, on: true, frame: new Matrix4() })
    this.things = []                 // what it holds, for Small to draw
    this.held = thing(0); this.fire = thing(FLAME)
    this.flame = new Vector3()       // where its light is
    this.uniforms = {
      sunMap, sunMatrix, sunTexel, shade, plan, viewport, mirrored, waterY, eye, ...murk && { murk }, ...ball && { ball }, light: { value: sunward }, stand: { value: this.frame }, bones: { value: this.body.matrices },
      lit: { value: [] }, dim: { value: [] }, blink: { value: 0 }, open: { value: 0 }, wide: { value: 0 }, gaze: { value: new Vector2() }, eyes: { value: 0 }, mouth: { value: 0 }, cheeks: { value: 0 }, room: { value: new Vector4() },
      blaze: { value: false }, belly: { value: false }, socks: { value: false }, patched: { value: false }, spots: { value: false }
    }
    this.line = { value: 1 }
    const make = (geometry, more) => {
      const m = new Mesh(geometry, new ShaderMaterial({ glslVersion: GLSL3, defines: { TAPS: valley.quality?.taps ?? 4 }, ...more }))
      m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = -1
      scene.add(m)
      return m
    }
    this.levels = []; this.old = this.wish = this.making = null
    const g = new BufferGeometry()
    this.skin = make(g, { vertexShader: vert, fragmentShader: frag, side: DoubleSide, uniforms: { ...this.uniforms, hull: { value: 0 } } })
    this.ink = make(g, { vertexShader: vert, fragmentShader: frag, side: DoubleSide, uniforms: { ...this.uniforms, hull: this.line } })
    this.disc = Discs.of(scene).add()
    this.show(false)
  }
  show(on) { this.shown = this.skin.visible = this.ink.visible = this.disc.visible = on }
  // Out of the way for a moment, and back just as it was.
  hide(away) {
    const all = [this.skin, this.ink, this.disc]
    if (away) { this.was = all.map(m => m.visible); for (const m of all) m.visible = false } else if (this.was) { all.forEach((m, k) => { m.visible = this.was[k] }); this.was = null }
  }
  // Nobody's body: the next one to wear it starts without a shape.
  clear() { this.show(false); for (const g of [...this.levels, ...this.old ?? []]) g?.dispose(); this.levels = []; this.old = this.place = this.wish = this.making = null; this.shape = '' }
  // Put on a look. Only a new shape needs a new mesh. `later`: `sharpen` makes it, bit by bit.
  wear(wish, pack = '', later = false) {
    const look = this.look = tidy(wish), u = this.uniforms, flags = CHOICES.marks.options[look.marks][1]
    const { lit, dim } = colours(look), vecs = l => l.map(c => new Vector3(...c))
    u.lit.value = vecs(lit); u.dim.value = vecs(dim)
    for (const f of ['blaze', 'belly', 'socks', 'spots']) u[f].value = !!flags[f]
    u.patched.value = !!flags.patch
    for (const k of ['eyes', 'mouth', 'cheeks']) u[k].value = CHOICES[k].options[look[k]][1]
    this.body.bears = pack ? '' : look.back === 'none' ? '' : look.back
    this.body.fit(look.weight, CHOICES.ears.options[look.ears][1])
    const shape = Object.entries(CHOICES).filter(([, c]) => !c.colours).map(([k]) => look[k]).join() + pack
    if (shape === this.shape) return
    this.shape = shape
    this.old = [...this.old ?? [], ...this.levels]; this.levels = []
    this.making = null; this.wish = { ...look, pack }
    if (!later) { while (!this.make(0)); this.put(0) }
  }
  // One bit of work on the mesh of a level; true once it is there.
  make(level) {
    if (this.levels[level]) return true
    if (this.making?.level !== level) this.making = { level, work: dressing(this.wish, CELLS[level]) }
    const { done, value } = this.making.work.next()
    if (!done) return false
    this.levels[level] = sized(jawed(value)); this.making = null
    return true
  }
  put(level) {
    this.skin.geometry = this.ink.geometry = this.levels[level]
    this.old?.forEach(g => g?.dispose()); this.old = null
  }
  get ready() { return !!this.wish && (this.levels.some(Boolean) || !!this.old?.some(Boolean) || this.skin.geometry === bare.shape) }
  // Seen already, though its own shape is not made yet; true once it can be.
  bares(until) {
    while (!bare.shape && performance.now() < until) bare.make()
    if (bare.shape) this.skin.geometry = this.ink.geometry = bare.shape
    return this.ready
  }
  // Whether it is as fine as it is to be at a distance, see `sharpen`.
  sharp(d) { const m = this.levels[UPTO.findIndex(far => d < far * this.close)]; return !!m && this.skin.geometry === m }
  // The right mesh for how large it is seen, `d` being its distance; the next finer one is made
  // ahead of time, until the clock says `until`. `least`: 1 or 2 when others are nearer and so many are
  // about that not all can be made of the finest.
  sharpen(d, until, least = 0) {
    const { levels, close } = this, fits = d => Math.max(least, UPTO.findIndex(far => d < far * close)), best = fits(d), soon = fits(d / 1.5)
    for (const level of [...levels.some(Boolean) ? [] : [2], best, soon]) while (!levels[level] && performance.now() < until) this.make(level)
    // The finest is large: it goes once the dog is well out of reach.
    if (levels[0] && (d > 60 * close || least === 2) && levels[2]) { levels[0].dispose(); levels[0] = null }
    // What was made ahead of time for somebody who then walked on was never drawn, so its lists still lie in the page:
    // it goes sooner, though not at the very border, where it would be made again at once.
    const idle = fits(d / 2.2)
    for (let level = 0; level < idle; level++) if (levels[level]?.index.array && this.skin.geometry !== levels[level]) levels[level] = null
    if (this.making?.level < idle) this.making = null
    const use = levels[best] ? best : [0, 1, 2].filter(k => levels[k]).sort((a, b) => Math.abs(a - best) - Math.abs(b - best))[0]
    if (use !== undefined && this.skin.geometry !== levels[use]) this.put(use)
  }
  // Stand at a place looking along the walker's yaw, on ground `floor`.
  // `tilt` leans it, for instance with the car it sits in; `borne` is how far it was carried.
  stand(x, y, z, yaw, floor = y, tilt = null, [bx, bz] = [0, 0], tall = 1) {
    const { place } = this
    // How far it has gone is what its feet must keep up with.
    const a = x - bx, b = z - bz
    this.moved = place && Math.hypot(a - place.a, b - place.b) < 1 ? [this.moved[0] + a - place.a, this.moved[1] + b - place.b] : [0, 0]
    this.place = { x, y, z, floor, a, b }
    this.frame.makeRotationY(Math.PI - yaw)
    if (tilt) this.frame.premultiply(tilted.makeRotationFromQuaternion(tilt))
    if (tall !== 1) this.frame.scale(size.setScalar(tall))
    this.frame.setPosition(x, y, z)
  }
  // Go along with where it stands, the limbs as they were.
  follow() {
    const { place } = this, e = this.frame.elements
    e[13] = place.y + this.body.hop
    const high = Math.max(0, e[13] - place.floor), r = 0.30 * (1 + 0.25 * Math.max(0, this.look.weight)) * (1 + 0.5 * high)
    Object.assign(this.disc, { x: place.x, y: place.floor + 0.012, z: place.z, r, weight: 0.5 / (1 + 2.5 * high) })
  }
  update(dt, doing, pen, eye) {
    const { body, uniforms: u, place, moved: [a, b] } = this, e = this.frame.elements
    body.update(dt, doing, doing.spot ? null : [a * e[0] + b * e[2], a * e[8] + b * e[10]])
    this.moved = [0, 0]
    this.follow()
    const away = Math.hypot(e[12] - eye.x, e[13] + 0.5 - eye.y, e[14] - eye.z)
    u.blink.value = body.blink; u.open.value = body.open; u.wide.value = body.wide
    u.gaze.value.set(...body.gaze); u.room.value.set(...(this.valley.moodAt ?? mood)(place.x, place.z, place.y))
    this.line.value = Math.min(1.5, 3.4 / Math.max(away, 0.1)) * pen
    this.ink.visible = this.shown && away < 40 * this.close
    this.disc.visible = this.shown && away < 60 * this.close
    this.carry()
  }
  // What it holds, listed the way Small draws things in the valley, and a flame with its light.
  carry() {
    const { item, clock, sway } = this.body, kind = KINDS[item.kind], { held, fire } = this
    this.things.length = 0
    if (!kind) return
    held.shape = partOf(kind); held.bites = item.bites; held.on = item.on; held.hue = item.hue
    held.frame.multiplyMatrices(this.frame, item.frame)
    this.things.push(held)
    if (!kind.light || !item.on) return
    // It points up whatever the paw does, flickers, and leans away from where it is carried.
    const flick = 0.5 * Math.sin(clock * 23) + 0.3 * Math.sin(clock * 37 + 1) + 0.2 * Math.sin(clock * 61 + 2), e = held.frame.elements
    this.flame.set(...kind.light.at).applyMatrix4(held.frame)
    lean.setFromRotationMatrix(this.frame).multiply(spin.setFromAxisAngle(X, Math.max(-0.6, Math.min(0.6, sway[0][0] - 0.13 * this.body.speed))))
    fire.frame.compose(this.flame, lean, size.set(1 - 0.06 * flick, 1 + 0.12 * flick, 1 - 0.06 * flick).multiplyScalar(Math.hypot(e[0], e[1], e[2])))
    this.flame.y += 0.03
    this.things.push(fire)
  }
  // The thing has just left the paw. Paws lets it glide away from the walker's own paw; from
  // outside that must be the Huahua's.
  leave({ gone, things }) {
    if (!this.things.length) return
    const { frame } = this.held, from = gone.item.state === AWAY ? gone.item.from : gone.item.at, was = from.clone().add(gone.offset)
    const now = things.find(({ held, frame: { elements: e } }) => !held && Math.hypot(e[12] - was.x, e[13] - was.y, e[14] - was.z) < 0.02)
    frame.decompose(gone.offset, gone.turn, size)
    gone.offset.sub(from)
    gone.size = size.x
    now?.frame.copy(frame)
  }
  // A rope through both its paws, as points in the valley: the thrown `line`, or one of its
  // own to climb in the wardrobe.
  cord(line) {
    const { doing } = this.body, world = p => p.applyMatrix4(this.frame)
    if (!line || !doing.out || doing.apart && doing.climb && doing.climb < 3) return doing.loop === 'climb' || doing.apart && doing.climb && doing.climb < 3 ? [0, 1, 2, 3].map(k => world(new Vector3(doing.rope[0], doing.top - doing.span * (1 - k / 3), doing.rope[1]))) : null
    if (line.climb) return null
    const fists = [0, 1].map(k => this.body.grasp(k, new Vector3())).sort((a, b) => b.z - a.z), [front, rear] = fists
    const tail = [[-0.10, -0.30, -0.10], [-0.07, -0.15, -0.09], [-0.02, -0.04, -0.05]].map(([x, y, z]) => new Vector3(rear.x + x, rear.y + y, rear.z + z))
    const middle = rear.clone().lerp(front, 0.5), ahead = world(front)
    return [...tail.map(world), world(rear), world(middle), ...line.path(ahead)]
  }
}
