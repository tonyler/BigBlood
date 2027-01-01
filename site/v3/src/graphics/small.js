import { BackSide, BufferAttribute, BufferGeometry, Color, CatmullRomCurve3, CustomBlending, FrontSide, GLSL3, InstancedMesh, Matrix4, Mesh, OneMinusSrcAlphaFactor, Scene, ShaderMaterial, DynamicDrawUsage, Frustum, Sphere, SrcAlphaFactor, Vector2, Vector3, Vector4, ZeroFactor } from '../../vendor/three.core.js'
import { smooth } from '../world/terrain.js'
import { stirred } from '../game/items.js'
import { things } from '../game/things.js'
import { mood } from '../world/plan.js'
import { CAPS, PART, RIG, TOE, shapes } from '../character/shapes.js'
import { ROPE_PAINT, cord, weave } from '../character/gear.js'
import { FLAME, MORE, partOf } from '../character/paws.js'
import { KINDS } from '../game/kinds.js'
import { LOGO, POT, colours } from '../character/looks.js'
import { brush, shadow } from './paint.js'
import { sunward } from './valley.js'

// Colours of things are written straight on the picture, as all others here.
export const tinted = (v, hue) => v.set((hue >> 16 & 255) / 255, (hue >> 8 & 255) / 255, (hue & 255) / 255)

const LINKS = 7, UP = new Vector3(0, 1, 0)
const at = new Vector3(), off = new Vector3(), axle = new Vector3(), tip = new Vector3()
// The middle line of every toe as it lies now, and how fat the toe is there: what `curl` in the shader does to it.
// Round a thing the toes and the thumb are slender: they keep their flesh as they lengthen, and lie side by side.
const slim = (s, stretch) => 1 - Math.min(stretch, 1) * (0.28 * smooth((s + 0.1) / 0.5) + 0.12 * smooth((s - 0.1) / 0.7))
const snug = (s, stretch) => 0.16 * Math.min(stretch, 1) * smooth(s / 0.6)
function spine(o, bends, out) {
  CAPS.forEach((c, j) => {
    const joint = RIG[j * 2], axis = RIG[j * 2 + 1], way = TOE[j], { x: K, y: straight, z: stretch } = o.clasp
    for (let i = 0; i < LINKS; i++) {
      const h = i / (LINKS - 1), w = smooth((h + 0.18) / 0.8), s = at.copy(c.b).sub(c.a).multiplyScalar(h).add(c.a).sub(joint).dot(way)
      if (j === 3) {
        const a = o.swing.length() * w, k = o.hook.length() * smooth((s - 0.2) / 0.6) * w
        at.addScaledVector(way, Math.max(s, 0) * (o.reach - 1) * w)
        tip.copy(way)
        if (a > 0.001) { axle.copy(o.swing).normalize(); at.applyAxisAngle(axle, a); tip.applyAxisAngle(axle, a / w) }
        tip.multiplyScalar(o.reach * 0.3)
        if (k > 0.001) at.sub(tip).applyAxisAngle(axle.copy(o.hook).normalize(), k).add(tip)
      } else {
        if (stretch > 0.001 && s > 0) {
          const far = Math.min(s, 0.69) * (1 + stretch) + Math.max(s - 0.69, 0), k = Math.max(K, 0.001), t = Math.max(far - straight, 0) * k
          at.copy(way).multiplyScalar(Math.min(far, straight) + Math.sin(t) / k).addScaledVector(off.copy(axis).cross(way), (1 - Math.cos(t)) / k)
        }
        at.x -= (j - 1) * snug(s, stretch)
        at.applyAxisAngle(axis, bends[j].x * w).applyAxisAngle(UP, bends[j].y * w)
      }
      at.add(joint)
      out[j * LINKS + i].set(at.x, at.y, at.z, (c.r + (c.s - c.r) * h) * slim(s, stretch))
    }
  })
}
// Paws and small things. A paw is a palm and four toes, each a skin of its own, that bend here.
const vert = /* glsl */`
in vec4 info;
uniform mat4 lens;
uniform bool inHand;
uniform vec3 rig[8];
uniform vec2 bends[3];
uniform vec3 toe[4],clasp,swing,hook;
uniform float reach;
uniform vec4 spine[${4 * LINKS}];
uniform vec3 wrist;
uniform bool furry;
uniform float bites,hull;
uniform vec2 viewport;
uniform vec3 spot,tint;
#ifdef STILL
uniform vec3 from;
#endif
${shadow}
out vec3 rest,placed,facing;
out vec4 mark;
out float gap;
flat out float dim;
flat out vec3 own;
vec3 turn(vec3 v,vec3 k,float a){return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.-cos(a));}
void bend(inout vec3 p,inout vec3 n,vec3 joint,vec3 axis,float a){
 p=joint+turn(p-joint,axis,a);n=turn(n,axis,a);
}
float slim(float s){return 1.-min(clasp.z,1.)*(.28*smoothstep(-.1,.4,s)+.12*smoothstep(.1,.8,s));}
// Where a toe, or the thumb as number 3, takes a place, and which way its skin looks there. The function spine above does the same.
void curl(int j,inout vec3 p,inout vec3 n){
 vec3 joint=rig[j*2],axis=rig[j*2+1];
 if(j==3){
  // The thumb swings about its root, reaches further and hooks over at its tip.
  float s=dot(p-joint,toe[3]),a=length(swing),h=length(hook),w=info.z;
  float thin=mix(1.,slim(s),info.w),core=dot(p-joint,toe[3]);
  p=joint+toe[3]*(min(core,.63)+max(core-.63,0.)*thin)+(p-joint-toe[3]*core)*thin;
  p+=toe[3]*clamp(s,0.,.63)*(reach-1.)*w;
  vec3 k=a>.001?swing/a:axis,tip=joint+turn(toe[3],k,a)*reach*.3;
  p=joint+turn(p-joint,k,a*w);
  vec3 l=h>.001?hook/h:axis;h*=smoothstep(.2,.8,s)*w;
  p=tip+turn(p-tip,l,h);
  n=turn(turn(n,k,a*w),l,h);
  return;
 }
 // Toes round a thing: they lengthen, run straight past the palm, then follow a circle.
 float s=dot(p-joint,toe[j]);
 if(clasp.z>.001&&s>0.){
  float thin=slim(s);
  vec3 off=(p-joint-toe[j]*s)*thin;
  float far=min(s,.69)*(1.+clasp.z)+max(s-.69,0.)*thin,k=max(clasp.x,.001),t=max(far-clasp.y,0.)*k;
  vec3 q=joint+toe[j]*(min(far,clasp.y)+sin(t)/k)+cross(axis,toe[j])*(1.-cos(t))/k+turn(off,axis,t);
  p=mix(p,q,info.w);
  n=normalize(mix(n,turn(n,axis,t),info.w));
  p.x-=float(j-1)*.16*min(clasp.z,1.)*smoothstep(0.,.6,s)*info.w;
 }
 vec2 b=bends[j]*info.z;
 p=joint+turn(turn(p-joint,axis,b.x),vec3(0,1,0),b.y);
 n=turn(turn(n,axis,b.x),vec3(0,1,0),b.y);
}
// From a place to the skin of a toe as it lies now, a little fatter where it grows out of the ball of the paw, as in shapes.js.
float toToe(int k,vec3 p){
 float t=9.;
 for(int i=k*${LINKS};i<k*${LINKS}+${LINKS - 1};i++){
  vec3 d=spine[i+1].xyz-spine[i].xyz,q=p-spine[i].xyz;
  float h=clamp(dot(q,d)/dot(d,d),0.,1.);
  t=min(t,length(q-d*h)-mix(spine[i].w,spine[i+1].w,h));
 }
 float a=length(p/vec3(1.08,.94,1.02)),ball=a*(a-1.)/length(p/vec3(1.1664,.8836,1.0404)),b=max(0.,.22-abs(t-ball))/.22;
 return t-b*b*.055;
}
void main(){
 vec3 p=position,n=normal;
 gap=9.;
 rest=position;mark=info;
 if(furry){
  int j=int(info.y);
  if(info.w>0.){
   curl(j,p,n);
   // How far the toes beside it are from here: the painter parts them there.
   for(int k=0;k<4;k++)if(k!=j&&(k==3||j==3||abs(k-j)==1))gap=min(gap,toToe(k,p));
  }
  float a=length(wrist);
  if(a>.001)bend(p,n,vec3(0),wrist/a,a*smoothstep(-.25,2.1,position.z));
 }
 if(info.x==4.&&info.z>1.-.27*bites+.012*sin(info.y*62.8)&&bites>0.)p.xz*=.7;
 own=tint;
 mat4 model=modelMatrix;
#ifdef STILL
 model=instanceMatrix;own=instanceColor;
#endif
 placed=(model*vec4(p,1)).xyz;
 facing=normalize(mat3(model)*n);
 // One look at the sun for the whole thing keeps the flat tones flat.
 vec3 at=inHand?spot:model[3].xyz+vec3(0,.12,0);
 if(inHand){
  // The paws ask around them, so walking into shade darkens them step by step.
  float s=0.;
  for(int i=0;i<8;i++){float t=float(i)*2.4;s+=hidden(at+vec3(cos(t),0,sin(t))*(.16+.075*float(i)));}
  dim=dusk(at,s*.125);
 }else{
#ifdef STILL
  dim=dusk(at,hidden(at));
#else
  dim=dusk(at,(hidden(at)+hidden(at+vec3(.1,.05,0))+hidden(at+vec3(-.05,.1,.1)))/3.);
#endif
 }
 gl_Position=lens*vec4(placed,1);
 if(hull!=0.){
  // The ink line: the same shape a little fatter, seen from behind.
  vec4 q=lens*vec4(placed+facing*.001,1);
  vec2 d=(q.xy/q.w-gl_Position.xy/gl_Position.w)*viewport;
  float wide=hull;
#ifdef STILL
  wide*=min(1.,2.2/max(distance(placed,from),.1));
#endif
  gl_Position.xy+=d/max(length(d),.0001)*wide*(1.+(furry?.18:.42)*sin(position.x*5.+position.z*4.+info.y*3.))*2./viewport*gl_Position.w;
  gl_Position.z+=(furry?.00012:.0006)*gl_Position.w;
 }
 // Leaves and corners of what is held stay under the toes round it.
 if(inHand&&!furry)gl_Position.z+=.0006*gl_Position.w;
 // What the walker holds lives in front of the eye and never touches the scenery.
 if(inHand)gl_Position.z=.02*(gl_Position.z+gl_Position.w)-gl_Position.w;
}`
const frag = /* glsl */`
in vec3 rest,placed,facing;
in vec4 mark;
in float gap;
flat in float dim;
flat in vec3 own;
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
  // The Huahua's coat with light toes: flat tones whose edges are combed like short fur.
  vec3 q=rest-rig[6];
  float comb=paint(vec2(rest.x*9.+rest.y*7.,rest.z*2.2))-.5,fine=paint(vec2(rest.x*23.-rest.y*19.,rest.z*5.))-.5;
  float toes=rest.z+.40+.12*rest.x*rest.x+.16*comb+.05*fine,thumb=max(.22-dot(q,toe[3]),length(q-toe[3]*.62)-.62)+.10*comb;
  float v=l+.10*comb+.05*fine,day=smoothstep(-.02,.03,v);
  float near=max(0.,.35-abs(toes-thumb));
  toes=smoothstep(.01,-.01,min(toes,thumb)-near*near*.7);
  vec3 dark=mix(coat[1],sock[1],toes),fair=mix(coat[0],sock[0],toes);
  c=mix(dark,fair,day);
  // Half a tone where it turns away from the sun, light from the ground in the shade, and sun on top.
  c=mix(c,mix(dark,fair,.62),day*smoothstep(.34,.28,v));
  c=mix(c,dark*vec3(.86,.85,.93),smoothstep(-.42,-.52,v)*smoothstep(-.6,.1,n.y));
  c=mix(c,mix(fair,vec3(1.,.97,.86),.26),smoothstep(.74,.80,v));
  // Single hairs.
  c*=1.-.07*smoothstep(.17,.30,fine)*smoothstep(-.1,.2,comb);
  // Round pads underneath, painted on.
  float pad=length((rest.xz-vec2(0,.05))/vec2(.50,.40))-1.;
  if(clasp.z>.1)pad=1.;
  else for(float k=-1.;k<2.;k++)pad=min(pad,length((rest.xz-vec2(k*.60,-.98+.14*abs(k)))/vec2(.24,.27))-1.);
  c=mix(mix(vec3(.60,.34,.36),vec3(.93,.60,.55),smoothstep(-.4,-.38,l)),c,max(smoothstep(-.02,.03,pad),step(-.2,rest.y)));
  // Where two toes touch: soft shade in the fold, and one stroke of the pen that runs out on the palm.
  float fold=smoothstep(.28,.75,mark.z),px=max(fwidth(gap),.0001),w=min(px*1.7+.014,.07)*fold;
  c*=1.-.20*fold*smoothstep(.17,.02,gap)*smoothstep(-.06,.02,v+.2);
  if(w>0.)c=mix(vec3(.17,.09,.12),c,smoothstep(w-px,w+px*.4,gap));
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
 }else if(kind==11.||kind==12.||kind>15.5){
  // Plain paint for gear: its own colour in three flat tones; glossy things catch the sun.
  vec3 base=kind>15.5?mark.yzw*own:mark.yzw;
  c=mix(base*vec3(.52,.47,.62),base,smoothstep(-.01,.03,l));
  c=mix(c,min(base*1.14+.05,vec3(1)),smoothstep(.62,.66,l));
  if(kind==12.||kind==17.)c=mix(c,vec3(1.,.97,.90),.75*smoothstep(.955,.965,dot(n,normalize(light-ray))));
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
 color=vec4(air(c,placed,from),0);
}`

const RINGS = 150, SIDES = 7
// How far the small things of a village are drawn, inside a house and out of doors, and how far with a line round them, in metres.
const INDOORS = 18, OUTDOORS = 28, INKED = 8, ONE = new Vector3(1, 1, 1), sight = new Frustum(), ball = new Sphere(new Vector3(), 2)
const turned = new Matrix4(), hue = Object.assign(new Color(), { set(r, g, b) { this.r = r; this.g = g; this.b = b; return this } })

// A friend's rope that caught on a tree hangs tight under whoever climbs it. One that was let down hangs there anyway.
const borrowed = climb => climb?.by && climb.by.line.hook && climb.mount <= 0 ? [0, 1, 2, 3].map(k => { const { rope, floor, top } = climb, down = 1 - k / 3; return new Vector3(rope.x + rope.lean.x * down, top + (floor + 0.02 - top) * down, rope.z + rope.lean.z * down) }) : null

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
    this.valley = valley; this.taps = valley.quality.taps; this.close = valley.quality.close ?? 1
    this.shared.murk = valley.uniforms.murk
    this.wear(colours(LOGO), true)
    this.pool = []; this.echoes = []; this.lent = []
    this.place = new Matrix4()
    this.hands = [0, 1].map(() => this.thing())
    // One for the walker, the others for friends who climb.
    this.ropes = [0, 1, 2].map(() => { const t = this.thing(); t.shape = this.ribbon(); return t })
    this.rope = this.ropes[0]
    this.still = new Map(); this.seenFrom = new Vector3(0, 1e6, 0); this.stirred = -1; this.near = null
    // One of these and one soft shadow are made at once, so that their paint is ready before the first picture, see `prepare` in view.js.
    const soft = this.thing(); this.disc(soft); this.pool.push(soft)
    const first = this.many(0, 8)
    first.body.count = first.ink.count = 0
    this.still.set(0, first)
  }
  // The things nobody has touched yet: all of one kind in one go, or a library would take a thousand strokes.
  // They are gathered anew only when the eye has moved a little or one of them was taken.
  rest(items, near, eye, pen) {
    if (this.items !== items) { this.items = items; this.stirred = -1 }
    if (stirred.count !== this.stirred || near !== this.near || eye.distanceToSquared(this.seenFrom) > 2) {
      this.stirred = stirred.count; this.near = near; this.seenFrom.copy(eye)
      const lists = new Map()
      things(items).around(eye.x, eye.z, Math.max(INDOORS, OUTDOORS) * this.close, o => {
        if (o === near) return
        const x = o.at.x - eye.x, y = o.at.y - eye.y, z = o.at.z - eye.z, d = x * x + y * y + z * z
        if (d > ((o.inside ? INDOORS : OUTDOORS) * this.close) ** 2) return
        let l = lists.get(o.kind)
        if (!l) lists.set(o.kind, l = [])
        l.push([d, o])
      })
      for (const s of this.still.values()) s.body.count = s.ink.count = 0
      for (const [kind, l] of lists) {
        let s = this.still.get(kind)
        if (!s || s.room < l.length) { for (const m of s ? [s.body, s.ink] : []) { this.scene.remove(m); m.dispose(); m.material.dispose() } this.still.set(kind, s = this.many(kind, Math.ceil(l.length * 1.5) + 8)) }
        // The nearest first, for only those get a line of ink.
        l.sort((a, b) => a[0] - b[0])
        l.forEach(([, o], i) => {
          for (const m of [s.body, s.ink]) { m.setMatrixAt(i, turned.compose(o.at, o.pose, o.size ?? ONE)); m.setColorAt(i, tinted(hue, o.hue)) }
        })
        s.body.count = l.length
        const far = l.findIndex(([d]) => d > (INKED * this.close) ** 2)
        s.ink.count = far < 0 ? l.length : far
        for (const m of [s.body, s.ink]) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true
      }
    }
    for (const s of this.still.values()) { s.body.visible = s.body.count > 0; s.ink.visible = s.ink.count > 0; s.line.value = pen }
  }
  many(kind, room) {
    const line = { value: 1 }, uniforms = { ...this.shared, lens: this.worldLens, from: this.worldEye, light: this.worldSun, bites: { value: 0 }, on: { value: 0 }, lit: { value: 0 }, clasp: { value: new Vector3() }, wrist: { value: new Vector3() }, inHand: { value: false }, furry: { value: false }, tint: { value: new Vector3(1, 1, 1) } }
    const make = (side, hull) => {
      const m = new InstancedMesh(this.geometry[partOf(KINDS[kind])], new ShaderMaterial({ glslVersion: GLSL3, vertexShader: vert, fragmentShader: frag, defines: { TAPS: this.taps, STILL: 1 }, uniforms: { ...uniforms, hull }, side }), room)
      m.setColorAt(0, hue.set(1, 1, 1))
      m.frustumCulled = false; m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.renderOrder = -1
      this.scene.add(m)
      return m
    }
    return { body: make(FrontSide, { value: 0 }), ink: make(BackSide, line), line, room }
  }
  thing(scene = this.scene) {
    const uniforms = {
      ...this.shared, lens: this.worldLens, from: this.worldEye, light: this.worldSun, inHand: { value: false }, furry: { value: false },
      bends: { value: [0, 1, 2].map(() => new Vector2()) }, wrist: { value: new Vector3() }, clasp: { value: new Vector3() }, swing: { value: new Vector3() }, hook: { value: new Vector3() }, reach: { value: 1 }, tint: { value: new Vector3(1, 1, 1) }, spine: { value: Array.from({ length: 4 * LINKS }, () => new Vector4()) }, bites: { value: 0 }, on: { value: 0 }, lit: { value: 0 }, hull: { value: 0 }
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
    const { moodAt } = this.valley
    this.shared.spot.value.copy(eye); this.shared.room.value.set(...moodAt ? moodAt(eye.x, eye.z, eye.y - 0.6) : mood(walker.x, walker.z, walker.foot))
    this.worldLens.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    sight.setFromProjectionMatrix(this.worldLens.value)
    const { half, aspect } = paws.lens, near = 0.02, far = 4
    this.handLens.value.set(1 / (half * aspect), 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, (far + near) / (near - far), 2 * far * near / (near - far), 0, 0, -1, 0)
    this.handSun.value.copy(paws.sun)
    // Ink widths follow the drawing size, so a phone gets the same line as a desktop.
    const pen = Math.max(1.1, Math.min(w, h) / 560)
    this.rest(paws.items, paws.near, eye, pen)
    for (const t of this.pool) t.body.visible = t.ink.visible = false
    const free = { flat: 0, solid: 0 }
    for (const t of this.ropes) t.body.visible = t.ink.visible = false
    const rope = dog?.cord(paws.held?.line) ?? paws.cord ?? borrowed(walker.climb)
    if (rope) this.string(rope, pen, eye)
    others.filter(({ body: { doing: d } }) => d.apart && (d.out || d.climb && d.climb < 3)).slice(0, 2).forEach((o, k) => { const cord = o.cord(o.body.doing.line); if (cord) this.string(cord, pen, eye, this.ropes[k + 1]) })
    // What the things are drawn with in this picture: cover.js hides it together with who holds them.
    for (const e of this.lent) e.drawn = null
    this.lent.length = 0
    for (const e of [...dog ? [...paws.things.filter(e => !e.held), ...dog.things] : paws.things, ...others.flatMap(o => o.things)]) {
      // What is not in the picture, or a dot on a phone, is left out.
      if (!e.held) {
        const p = e.frame.elements, x = p[12], y = p[13], z = p[14]
        if (this.close < 1 && Math.hypot(x - eye.x, y - eye.y, z - eye.z) > 45 * this.close) continue
        ball.center.set(x, y, z)
        if (!sight.intersectsSphere(ball)) continue
      }
      const flat = e.shape === PART.shadow, wanted = free[flat ? 'flat' : 'solid']++
      let t = this.pool.filter(o => !!o.flat === flat)[wanted]
      if (!t) { t = this.thing(); if (flat) this.disc(t); this.pool.push(t) }
      e.drawn = [t.body, t.ink]; this.lent.push(e)
      t.uniforms.lit.value = e.lit
      t.uniforms.bites.value = e.bites
      t.uniforms.on.value = e.on ? 1 : 0
      tinted(t.uniforms.tint.value, e.hue ?? 0xffffff)
      const m = e.frame.elements, away = e.held ? 0 : Math.hypot(m[12] - eye.x, m[13] - eye.y, m[14] - eye.z)
      this.show(t, e.shape, e.frame, e.held, flat || away >= 30 * this.close || e.shape === FLAME ? 0 : e.held ? 1.7 * pen : Math.min(1, 2.2 / Math.max(away, 0.1)) * pen * (e.lit > 0 ? 1.9 : 1))
    }
    paws.hands.forEach((o, k) => {
      const t = this.hands[k], u = t.uniforms
      if (!o.shown || dog) { t.body.visible = t.ink.visible = false; return }
      u.furry.value = true
      u.wrist.value.copy(o.wrist)
      u.clasp.value.copy(o.clasp)
      u.swing.value.copy(o.swing); u.hook.value.copy(o.hook); u.reach.value = o.reach
      u.bends.value.forEach((b, j) => b.set(o.bend, o.fan * (j - 1)))
      spine(o, u.bends.value, u.spine.value)
      this.show(t, PART.paw, o.frame, true, 1.7 * pen)
    })
  }
  // What the Huahua holds, upside down for the pond's mirror; nothing once that is painted.
  echo(things, waterY = 0) {
    for (const t of this.echoes) t.body.visible = false
    things.forEach((e, k) => {
      const t = this.echoes[k] ??= this.thing(), m = this.place.makeScale(1, -1, 1).setPosition(0, 2 * waterY, 0).multiply(e.frame)
      t.uniforms.bites.value = e.bites; t.uniforms.on.value = e.on ? 1 : 0; tinted(t.uniforms.tint.value, e.hue ?? 0xffffff)
      this.show(t, e.shape, m, false, 0)
    })
  }
}
