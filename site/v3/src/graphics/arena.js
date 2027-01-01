import { BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Data3DTexture, DoubleSide, Frustum, GLSL3, Group, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, PlaneGeometry, RedFormat, Scene, ShaderMaterial, Sphere, SphereGeometry, Vector3 } from '../../vendor/three.core.js'
import { Kit } from '../world/kit.js'
import { drawn, joined } from '../game/stages.js'
import { THEMES, seeded } from '../world/arenas.js'
import { lightAt } from '../world/daylight.js'
import { geometry, none, painted, shaped } from './built.js'
import { brush, heaven, shadow } from './paint.js'
import { castFrag } from './valley.glsl.js'
import { draw } from './signs.js'
import { sunward } from './valley.js'
import { CROSSING, crosses, crowd } from '../world/raceway.js'
import { Karts } from './karts.js'
import { Avalanche } from './sleds.js'
import { Splats } from './splats.js'
import { Balls } from './balls.js'
import { Tennis } from './tennis.js'
import { once } from './textures.js'

// Where mini games are played: a place of its own above the lands, with a sky, a floor far below
// and light of its own. Its plan is a way of world/parkour.js; here is what moves on it as well.
const { sin, cos, PI, atan2, max, min, exp, abs, floor } = Math
const GROUNDS = ['clouds', 'boards', 'tiles', 'city', 'lava', 'sea', 'leaves', 'craters', 'plates']
const smooth = t => { t = min(1, max(0, t)); return t * t * (3 - 2 * t) }
// How light it is where, for the graphics chip (`open` in paint.js).
function volume({ at, size, cells, bytes }) {
  const map = new Data3DTexture(bytes, ...cells)
  Object.assign(map, { format: RedFormat, minFilter: LinearFilter, magFilter: LinearFilter, unpackAlignment: 1, needsUpdate: true })
  return { dayMap: { value: map }, dayAt: { value: new Vector3(...at) }, daySize: { value: new Vector3(...size) } }
}
const made = draw => { const k = new Kit(); draw(k); return geometry(k) }
const tint = hex => { const n = parseInt(hex, 16); return new Vector3(n >> 16 & 255, n >> 8 & 255, n & 255).divideScalar(255) }

const plainVert = /* glsl */`
out vec3 world;
void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`

const skyFrag = /* glsl */`
in vec3 world;
uniform vec3 eye,sunLight;
uniform float clock,cloudy,starry,sunny;
out vec4 color;
${brush}
${heaven}
// Noise along a ring of 'n' cells that closes: at 'x' = n it is where it began.
float ring(float x,float n,float y){
 float c=floor(x),f=x-c;
 return mix(paint(vec2(mod(c,n),y)),paint(vec2(mod(c+1.,n),y)),f*f*(3.-2.*f));
}
void main(){
 vec3 ray=normalize(world-eye),c=heaven(ray);
 float up=max(0.,ray.y);
 if(starry>0.){
  // Stars on a cube around the eye: big and small, they twinkle.
  vec3 a=abs(ray);vec2 p=a.x>a.y&&a.x>a.z?ray.yz/a.x:a.y>a.z?ray.xz/a.y:ray.xy/a.z;
  for(float i=0.;i<2.;i++){
   vec2 q=p*(26.+i*31.)+i*7.3+floor(ray.x/a.x+2.)*.0,cell=floor(q),o=fract(q)-.5-.6*(vec2(hash(cell),hash(cell+5.))-.5);
   float big=hash(cell+11.);
   c+=starry*smoothstep(.02,.35,ray.y+.12)*step(.72,big)*smoothstep(.13*big*big,.02,length(o))*(.65+.35*sin(clock*(1.+3.*big)+big*40.))*mix(vec3(.75,.85,1.),vec3(1.,.93,.78),hash(cell+3.));
  }
 }
 if(cloudy>0.){
  // Banks of cloud, one behind the other, lit from the sun's side and slowly on their way.
  float turn=atan(ray.z,ray.x);
  for(float i=0.;i<3.;i++){
   // Once around, in whole cells of noise, or the clouds would be cut off where the ring meets itself.
   float x=turn/6.2831853+i*.17+clock*.00064*(i+1.)/(5.-i),n=floor(6.2831853*(5.-i)*1.2+.5),n4=floor(n*3.42),n9=floor(n*9.17);
   float base=.03+.09*i,h=(ray.y-base)/(.10+.05*i),edge=ring(x*n,n,i*9.)*1.1+.35*ring(x*n4,n4,i*5.+2.)+.12*ring(x*n9,n9,ray.y*40.)-.62;
   float body=smoothstep(0.,.05,edge-abs(h)*(h>0.?.62:1.7)*.8);
   vec3 white=mix(mix(skyLow,sunLight,.35),vec3(1.),.45),dark=mix(skyLow,skyTop,.30);
   float lit=smoothstep(-.25,.75,h+.45*(ring(x*n4,n4,h*4.+30.)-.5));
   c=mix(c,mix(dark,white,lit),body*cloudy*(.88-.13*i));
  }
  // Thin veils higher up.
  vec2 uv=ray.xz/max(.12,ray.y)*.55+clock*.0015;
  float veil=paint(uv*vec2(1.4,3.6))*.6+paint(uv*vec2(4.,9.))*.4;
  c=mix(c,mix(skyLow,vec3(1.),.6),smoothstep(.52,.85,veil)*.5*cloudy*smoothstep(.12,.45,ray.y));
 }
 float glow=max(0.,dot(ray,sun));
 c=mix(c,sunLight,sunny*(.30*pow(glow,8.)+.45*pow(glow,80.)));
 c=mix(c,mix(sunLight,vec3(1.),.7),sunny*smoothstep(.9988,.9991,glow));
 color=vec4(c,0.);
}`

const floorFrag = /* glsl */`
in vec3 world;
uniform vec3 eye,one,two,middle;
uniform float clock;
out vec4 color;
${brush}
${shadow}
${heaven}
float line(float d,float w,float px){return (1.-smoothstep(w,w+px*1.5,d))*min(1.,2.*w/px);}
void main(){
 vec3 ray=world-eye;float far=length(ray);ray/=far;
 vec2 p=world.xz-middle.xz;
 float px=max(max(fwidth(p.x),fwidth(p.y)),.002),fine=1.-smoothstep(.05,.5,px),own=0.,ink=.4,day=1.-hiddenSoft(world+vec3(0.,.05,0.));
 vec3 c=one;
 #if GROUND == 0
 // A sea of clouds that slowly rolls by.
 vec2 q=p*.055+clock*vec2(.012,.005);
 float a=paint(q)*.55+paint(q*2.3+clock*.01)*.3+paint(q*6.1)*.15,b=paint((q+vec2(.13,-.06)))*.55+paint((q+vec2(.13,-.06))*2.3+clock*.01)*.3+paint(q*6.1+.6)*.15;
 float puff=smoothstep(.25,.72,a),lit=clamp(.5+(a-b)*4.2,0.,1.);
 c=mix(two,one,clamp(.35*puff+.75*lit,0.,1.));c=mix(c,vec3(1.),.35*smoothstep(.55,.95,lit)*puff);own=.6;ink=0.;
 #elif GROUND == 1
 float row=floor(p.x/1.3),x=p.y+hash(vec2(row,3.))*9.,u=fract(p.x/1.3)*1.3,v=abs(fract(x/9.)-.5)*9.;
 c=mix(one,two,.75*hash(vec2(row,floor(x/9.))));
 c*=.90+.20*paint(vec2(p.x*7.,x*.5+row*3.));
 c*=1.-.22*smoothstep(.55,.8,paint(vec2(p.x*22.,x*.8+row)))*fine;
 c=mix(c,c*.45,max(line(min(u,1.3-u),.02,px),line(4.5-v,.02,px)));
 #elif GROUND == 2
 vec2 q=p/3.2,g=abs(fract(q)-.5);float odd=mod(floor(q.x)+floor(q.y),2.);
 c=mix(one,two,mix(.5,odd,smoothstep(3.,.8,px)))*(.94+.10*hash(floor(q)));
 c=mix(c,vec3(.72,.66,.60),line((.5-max(g.x,g.y))*3.2,.05,px));
 c+=.16*smoothstep(.62,.8,paint(p*.14+ray.xz*3.))*fine;
 #elif GROUND == 3
 // A town at night or at dusk, far below: roads with lights on the move, blocks of roofs.
 vec2 size=vec2(17.,13.),q=p/size,cell=floor(q),g=(fract(q)-.5)*size,e=size*.5-abs(g);
 float road=min(e.x,e.y);
 c=one*(.75+.6*hash(cell));
 vec2 r=fract(g/vec2(2.6,2.2)),k=floor(g/vec2(2.6,2.2));
 float on=step(.62,hash(cell*7.+k))*step(.2,r.x)*step(r.x,.75)*step(.25,r.y)*step(r.y,.75);
 c=mix(c,mix(two,vec3(1.,.9,.6),hash(k+cell)),on*.75*smoothstep(1.2,.3,px));
 c=mix(c,one*.55,smoothstep(1.9,1.8,road));
 bool up=e.x<e.y;float along=up?p.y:p.x,side=up?sign(g.x):sign(g.y);
 float run=along*side*.16+clock*(.55+.3*hash(vec2(cell.x+cell.y,side)))+hash(up?vec2(floor(q.x+.5),side):vec2(side,floor(q.y+.5)))*9.;
 float car=smoothstep(.10,.03,abs(fract(run)-.5))*smoothstep(.34,.12,abs(road-.9));
 c=mix(c,side>0.?vec3(1.,.95,.75):vec3(1.,.28,.25),car);own=max(max(own,car),on*.8);
 c=mix(c,two,.5*line(abs(road-1.85),.05,px));ink=.2;
 #elif GROUND == 4
 // Black crust adrift on what glows.
 vec2 q=p*.11+.35*vec2(paint(p*.05+clock*.02),paint(p*.05-clock*.017+7.));
 vec2 i=floor(q),f=fract(q);float d1=9.,d2=9.;vec2 mine=vec2(0.);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(hash(i+g),hash(i+g+31.));o=.5+.42*sin(clock*.11+6.28*o);float d=length(g+o-f);if(d<d1){d2=d1;d1=d;mine=i+g;}else if(d<d2)d2=d;}
 float gap=d2-d1+.10*(paint(p*1.1)-.5),hot=1.-smoothstep(.02,.20,gap),beat=.85+.15*sin(clock*.9+p.x*.1+p.y*.07);
 c=one*(.8+.7*hash(mine)+.5*(paint(p*1.3)-.5));
 c=mix(c,two*.8,hot);c=mix(c,vec3(1.,.86,.45),smoothstep(.10,.0,gap)*beat);own=hot;c+=two*.16*smoothstep(.5,.0,gap);ink=.12;
 #elif GROUND == 5
 vec2 q=p*.35;float t=clock*.55;
 float w=paint(q+vec2(t*.5,t*.3))+paint(q*1.9-vec2(t*.45,-t*.5)),deep=paint(p*.035);
 c=mix(one*.72,one*1.25,deep);
 c=mix(c,mix(one,two,.45),smoothstep(.95,1.25,w)*.6);
 c=mix(c,two,smoothstep(1.34,1.42,w+.10*paint(q*7.))*mix(.35,.95,fine));
 c=mix(c,heaven(reflect(ray,vec3(0.,1.,0.))),.12+.5*pow(1.-max(0.,-ray.y),4.));own=.35;ink=.1;
 #elif GROUND == 6
 // The roof of a forest: heads of leaves, lit at the top.
 vec2 q=p*.32;vec2 i=floor(q),f=fract(q);float best=9.;vec2 to=vec2(0.),mine=i;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(hash(i+g),hash(i+g+17.));vec2 d=g+o-f;float l=length(d)-.25*hash(i+g+3.);if(l<best){best=l;to=d;mine=i+g;}}
 float round_=1.-smoothstep(.0,.75,best+.22*(paint(p*2.6)-.5)),lit=clamp(.45-dot(to,normalize(sun.xz))*.9+.5*(paint(p*3.1)-.5),0.,1.);
 c=mix(one*.45,mix(one,two,.25+.5*hash(mine)),round_)*(.62+.6*lit);ink=.15;
 #elif GROUND == 7
 c=mix(one,two,paint(p*.045)*.9)*(.92+.14*paint(p*.9));
 for(float s=0.;s<3.;s++){
  float size=26./(1.+s*1.6);vec2 q=p/size+s*4.7,i=floor(q),o=(vec2(hash(i+s),hash(i+s+9.))-.5)*.45,d=fract(q)-.5-o;float r=.13+.14*hash(i+2.),l=length(d)/r,on=step(.42,hash(i+5.));
  float side=dot(d/max(.001,length(d)),normalize(sun.xz));
  c*=1.-on*(1.-smoothstep(.85,1.,l))*(.26+.30*side)*(.5+.5*smoothstep(.1,.9,l));
  c*=1.+on*.32*smoothstep(.22,.0,abs(l-1.08))*(.35+.65*side);
 }
 #else
 // Sheets of brass, bolted down, with great wheels let in.
 vec2 q=p/6.,g=(fract(q)-.5)*6.;float each=hash(floor(q)),r=length(g),a=atan(g.x,g.y)+(each>.5?1.:-1.)*clock*(.2+.3*each);
 c=one*(.80+.30*each)*(.92+.16*paint(p*vec2(.7,5.)));
 float wheel=step(.35,each)*smoothstep(2.35+px,2.35-px,r+.16*smoothstep(-.2,.2,sin(a*18.)));
 vec3 brass=mix(two,one*1.35,each)*(.8+.3*paint(vec2(a*6.,r*3.)));
 c=mix(c,c*.4,smoothstep(2.62+px,2.62-px,r)*step(.35,each));c=mix(c,brass,wheel);
 c=mix(c,one*.35,wheel*max(smoothstep(.36+px,.36-px,r),step(.8,r)*step(r,1.75)*smoothstep(.0,.2,sin(a*5.))));
 vec2 e=3.-abs(g);c=mix(c,c*.4,line(min(e.x,e.y),.035,px));
 c=mix(c,one*1.4,smoothstep(.10+px,.10-px,length(e-.34)));
 #endif
 vec3 light=mix(inShade,inLight,day);
 c=mix(c*light+c*fromBelow*.2,c,own);
 color=vec4(misty(c,ray,far),ink);
}`

// ---- What moves ---------------------------------------------------------------
function sweeper(s, C) {
  return k => {
    k.drum(0, -s.high, 0, 0.24, s.high, C.post, { sides: 14, bevel: 0.03 }).ball(0, 0, 0, 0.28, C.hub, { sides: 16 })
    const n = 5, long = s.long - 0.25
    for (const q of [-1, 1]) { for (let i = 0; i < n; i++) { const a = 0.25 + i * long / n; k.bar([q * a, 0, 0], [q * (a + long / n), 0, 0], 0.125, i % 2 ? C.b : C.a, 14) } k.ball(q * s.long, 0, 0, 0.17, C.hub, { sides: 12 }) }
  }
}
function swing(s, C) {
  return k => {
    k.bar([0, 0, 0], [0, -s.long + s.ball * 0.9, 0], 0.045, C.b, 10).ball(0, -s.long, 0, s.ball, C.ball, { sides: 20 })
    k.lathe(0, -s.long, 0, [[s.ball * 1.005, -0.07], [s.ball * 1.02, 0], [s.ball * 1.005, 0.07]], C.hub, { sides: 20, smooth: true })
  }
}
// A boxing glove on a pole; it looks along z.
const fist = C => k => {
  k.bar([0, 0, -3], [0, 0, -0.3], 0.09, C.b, 12)
  k.within(0, 0, 0, 0, k => { k.lathe(0, -0.62, 0, [[0, 0], [0.24, 0], [0.26, 0.1], [0.24, 0.2]], C.hub, { sides: 16, smooth: true }); k.lathe(0, -0.44, 0, [[0.22, 0], [0.36, 0.12], [0.4, 0.28], [0.34, 0.42], [0.16, 0.5], [0, 0.51]], C.glove, { sides: 18, smooth: true }) }, { tip: 90 })
  k.ball(0.34, 0.06, -0.2, 0.15, C.glove, { sides: 12, tall: 0.9 })
}
const cloth = (one, two) => k => k.board([[0, 0], [0.95, 0.26], [0, 0.52]], -0.012, 0.012, one).board([[0.07, 0.16], [0.44, 0.26], [0.07, 0.36]], -0.016, 0.016, two)
// One stripe of a running floor, pointing ahead.
const chevron = (w, colour) => k => { for (const s of [-1, 1]) k.within(s * w * 0.21, 0, 0, s * -28, k => k.box(0, 0, 0, w * 0.46, 0.014, 0.17, colour, { bevel: 0 })) }

// The sky and the floor of a place, and what is above it: each a paint of its own.
const flat = (fragmentShader, uniforms, more) => new ShaderMaterial({ glslVersion: GLSL3, vertexShader: plainVert, fragmentShader, uniforms, ...more })
const floorPaint = (kind, u, taps) => flat(floorFrag, u, { defines: { GROUND: GROUNDS.indexOf(kind), TAPS: taps } }), domePaint = u => flat(skyFrag, u, { side: BackSide, depthWrite: false })
const casting = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: 'void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}', fragmentShader: castFrag, side: DoubleSide, colorWrite: false })

const MIST = 645                                             // metres from where all is mist, see `misty` in paint.js: nothing further off is drawn
const inView = new Frustum(), seen = new Matrix4(), ball = new Sphere(), spot = new Vector3()

export class Arena {
  constructor(valley, live) {
    this.valley = valley; this.live = live
    this.scene = new Scene(); this.casting = new Scene()
    this.scene.matrixWorldAutoUpdate = this.casting.matrixWorldAutoUpdate = false
    this.stage = null; this.sunAt = null; this.tick = 0
    // One of every paint that any map needs. They are never let go: view.js has them ready before
    // anybody opens a mini game, and so the picture does not stand still when one begins.
    // Where there is no inside, all is under the open sky.
    this.open = volume({ at: [0, 0, 0], size: [1, 1, 1], cells: [1, 1, 1], bytes: new Uint8Array([255]) })
    const { quality: { taps } } = valley, uniforms = { ...valley.uniforms, ...this.open }, nine = new BufferAttribute(new Float32Array(9), 3), bare = new BufferGeometry().setAttribute('position', nine), dot = bare.clone().setAttribute('normal', nine), blank = { image: { height: 2048 } }
    this.paints = [painted(valley, blank, none(), false, this.open), domePaint(uniforms), ...GROUNDS.map(kind => floorPaint(kind, uniforms, taps)), casting, ...Splats.paints(uniforms, taps)].map((paint, i, { length }) => {
      // three.js makes another one for shapes that have no normals.
      const o = new Mesh(i < length - 2 ? dot : bare, paint); o.frustumCulled = o.matrixAutoUpdate = false
      if (paint.uniforms.signs) paint.uniforms.signs.value = null
      return o
    })
  }
  // Puts up the stage of a map, and takes down the last one.
  enter(map, stage) {
    if (this.stage === stage) return
    this.leave()
    const { valley, scene } = this, T = THEMES[map.theme], C = T.hits, { way } = stage, { lists, patches, about, signs: marks, used, picture, day } = stage.drawn ?? drawn(stage)
    this.stage = stage
    const v = value => ({ value }), sky = this.sky = {
      skyTop: v(tint(T.sky[0])), skyLow: v(tint(T.sky[1])), skyMist: v(tint(T.mist)), inShade: v(tint(T.shade)), inLight: v(tint(T.day)), fromBelow: v(T.glow ? tint(T.glow) : new Vector3()), thickness: v(T.thick), ...day ? volume(day) : this.open
    }
    const signs = this.signs = once(new CanvasTexture(picture ?? draw(marks, used)))
    signs.minFilter = LinearMipmapLinearFilter; signs.magFilter = LinearFilter; signs.anisotropy = valley.quality.sharp; signs.flipY = false
    const paint = this.paint = painted(valley, signs, none(), false, sky)
    this.group = new Group(); this.shades = new Group(); this.shapes = []
    const add = (g, casts = true, cast = g) => {
      const m = new Mesh(g, paint); m.matrixAutoUpdate = false; this.group.add(m); this.shapes.push(g, cast)
      if (casts) { m.shade = new Mesh(cast, casting); m.shade.matrixAutoUpdate = false; this.shades.add(m.shade) }
      return m
    }
    // The big one. Its lists go to the graphics chip and are let go: who comes back gets new ones.
    const big = shaped(lists, about)
    for (const [on, group, coat, most, far] of [[this.scene, this.group, paint, 8, MIST], [this.casting, this.shades, casting, 4, Infinity]]) {
      const runs = Array.from({ length: most }, () => {
        const g = new BufferGeometry(), m = new Mesh(g, coat)
        for (const key in big.attributes) g.setAttribute(key, big.attributes[key])
        g.setIndex(big.index).boundingSphere = new Sphere(); m.frustumCulled = m.matrixAutoUpdate = false; group.add(m); this.shapes.push(g)
        return m
      })
      on.onBeforeRender = (renderer, scene, camera) => {
        inView.setFromProjectionMatrix(seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
        const { x: ex, y: ey, z: ez } = camera.position, now = joined(patches, ([, , x, y, z, r]) => (x - ex) ** 2 + (y - ey) ** 2 + (z - ez) ** 2 < (far + r) ** 2 && inView.intersectsSphere(ball.set(spot.set(x, y, z), r)), most)
        runs.forEach((m, i) => { if (m.visible = i < now.length) m.geometry.setDrawRange(...now[i]) })
      }
    }
    stage.drawn = null
    for (const a of [...Object.values(big.attributes), big.index]) a.onUpload(function () { this.array = null })
    this.movers = stage.movers.map(f => {
      const d = f.deck, m = add(made(k => T.skin(k, d.w, d.d, { thick: d.thick, i: d.i, rnd: seeded('m' + d.i), small: true, down: d.thick + 0.45 })))
      m.turn = -d.h * PI / 2
      return m
    })
    const face = ([x, z]) => atan2(x, z)
    this.sweepers = stage.sweepers.map(s => add(made(sweeper(s, C))))
    // Balls hang from a gallows, gloves come out of a post: these stand still.
    this.swings = stage.swings.map(s => {
      const m = add(made(swing(s, C))), w = s.deck.w / 2 + 1.5
      const frame = add(made(k => { for (const q of [-1, 1]) k.box(q * w, -s.up - 0.45, 0, 0.16, s.up + 0.6, 0.16, C.post, { bevel: 0.03 }); k.box(0, 0, 0, w * 2 + 0.3, 0.16, 0.2, C.post, { bevel: 0.03 }).box(0, -s.up - 0.55, 0, w * 2 + 0.16, 0.14, 0.16, C.post, { bevel: 0.03 }).ball(0, 0, 0, 0.13, C.hub, { sides: 12 }) }))
      frame.matrix.makeRotationY(face(s.f)).setPosition(...s.at)
      return m
    })
    this.fists = stage.fists.map(f => {
      const m = add(made(fist(C))), post = add(made(k => k.box(0, -0.95, 0, 0.8, 1.9, 0.5, C.post, { bevel: 0.05 }).box(0, 0.95, 0, 0.94, 0.12, 0.64, C.hub, { bevel: 0.03 }).drum(0, -1.25, 0, 0.2, 0.3, C.post, { sides: 10, top: 1.8 })))
      const [rx, rz] = f.r, out = f.side * (f.from + 0.62)
      post.matrix.makeRotationY(face(f.r)).setPosition(f.at[0] + rx * out, f.at[1] + 0.45, f.at[2] + rz * out)
      return m
    })
    // Who crosses a race track, and two halves of those who watch.
    this.cross = (stage.cross ?? []).map(() => add(made(CROSSING[map.theme].draw)))
    this.crowd = stage.stands?.length ? [0, 1].map(half => add(made(k => { for (const [i, s] of stage.stands.entries()) k.within(s.x - way.middle[0], s.y, s.z - way.middle[2], s.turn, k => crowd(k, half, map.key + i)) }), false)) : []
    this.belts = way.belts.flatMap(({ deck: d }) => { const n = max(2, floor(d.d / 0.9)); return Array.from({ length: n }, (_, i) => { const m = add(made(chevron(d.w - 0.4, C.hub)), false); Object.assign(m, { deck: d, i, n }); return m }) })
    this.karts = new Karts(add); this.snow = way.downhill ? new Avalanche(add) : null
    this.flags = way.flags.map(() => { const m = add(made(cloth(T.flag, 'fff8ea'))); m.up = 0; m.pop = 9; return m })

    const u = { ...valley.uniforms, ...sky, sunLight: v(tint(T.sky[2])), cloudy: v(T.clouds ?? 0), starry: v(T.stars ?? 0), sunny: v(T.sun ?? 0), one: v(tint(T.ground[1])), two: v(tint(T.ground[2])), middle: v(new Vector3(...way.middle)) }
    const plain = (g, paint) => { const m = new Mesh(g, paint); m.matrixAutoUpdate = false; m.frustumCulled = false; this.group.add(m); this.shapes.push(g); return m }
    this.balls = map.grounds ? new Tennis(add) : map.court ? new Balls(add, stage.field.gifts) : null
    this.splats = map.field && !map.court ? new Splats(add, this.group, u, valley.quality.taps, stage.field.gifts) : null
    const wide = max(1400, 1300 + max(...way.size ?? [0]))
    this.floor = plain(new PlaneGeometry(wide, wide).rotateX(-PI / 2), floorPaint(T.ground[0], u, valley.quality.taps))
    this.floor.matrix.setPosition(way.middle[0], way.floor, way.middle[2])
    this.dome = plain(new SphereGeometry(1, 32, 20), domePaint(u))
    this.dome.renderOrder = 9
    scene.add(this.group, this.live); this.casting.add(this.shades)
    this.sunAt = null
    // A field is small enough for the sun to see all of it at once. So its shadows lie still.
    const { box, kit } = stage.field ?? {}
    this.whole = box ? valley.sunSees([box[0], way.middle[1] - 1, box[1]], [box[2], day.at[1] + day.size[1], box[3]]) : null
    // Whoever is in a room is in its shade.
    if (day) valley.moodAt = (x, z, y) => [0.60, 0.54, 0.66, 1 - smooth((lightAt(day, x, y + 0.6, z) - 0.04) / 0.7)]
  }
  leave() {
    if (!this.stage) return
    this.valley.scene.add(this.live)
    this.scene.remove(this.group); this.casting.remove(this.shades)
    this.scene.onBeforeRender = this.casting.onBeforeRender = () => {}
    for (const g of this.shapes) g.dispose()
    this.splats?.dispose()
    for (const m of [this.paint, this.floor.material, this.dome.material, this.signs]) m.dispose()
    if (this.sky.dayMap !== this.open.dayMap) this.sky.dayMap.value.dispose()
    this.stage = this.karts = this.snow = this.splats = this.balls = null; this.valley.sunAt = this.valley.moodAt = null
  }
  // `game` is game/parkour.js: which flags are reached, and what the time is.
  move(game, dt, eye) {
    const { stage } = this, { t } = game, { way } = stage
    this.movers.forEach((m, i) => {
      const { deck: d, off, there } = stage.movers[i], shaky = there < 1 && there > 0 ? 0.03 * sin(t * 60 + i) : 0
      m.visible = there > 0; if (m.shade) m.shade.visible = m.visible
      m.matrix.makeRotationY(m.turn).setPosition(d.x + off[0] + shaky, d.top + off[1] - (there < 0.35 ? 0.1 * (0.35 - there) : 0), d.z + off[2] - shaky)
      // About to go: it shrinks a little, so one sees it from afar too.
      if (there < 1 && there > 0) { const e = m.matrix.elements, s = 0.72 + 0.28 * there; for (const q of [0, 1, 2, 8, 9, 10]) e[q] *= s }
    })
    stage.sweepers.forEach((s, i) => this.sweepers[i].matrix.makeRotationY(s.turn(t)).setPosition(...s.at))
    stage.swings.forEach((s, i) => hang(this.swings[i].matrix, ...s.r, s.angle(t), s.at))
    stage.cross?.forEach((c, i) => crosses(this.cross[i].matrix, c, t))
    this.crowd.forEach((m, i) => m.matrix.makeTranslation(way.middle[0], 0.26 * max(0, sin(t * 5.2 + i * PI)) ** 0.7, way.middle[2]))
    stage.fists.forEach((f, i) => { const q = f.side * (f.from + 0.12 - f.far * f.out(t)); this.fists[i].matrix.makeRotationY(atan2(-f.side * f.r[0], -f.side * f.r[1])).setPosition(f.at[0] + f.r[0] * q, f.at[1] + 0.45, f.at[2] + f.r[1] * q) })
    for (const m of this.belts) {
      const { deck: d, i, n } = m, on = (((i + 0.5) / n + t * abs(d.speed) / d.d) % 1 + 1) % 1, way = d.speed < 0 ? -1 : 1, q = (on - 0.5) * d.d * way, a = -d.h * PI / 2, fx = -sin(a), fz = -cos(a)
      const small = min(1, 6 * min(on, 1 - on))
      m.matrix.makeRotationY(a + (way > 0 ? 0 : PI)).setPosition(d.x + fx * q, d.top + 0.024, d.z + fz * q)
      for (const e of [0, 1, 2, 8, 9, 10]) m.matrix.elements[e] *= small
    }
    this.flags.forEach((m, i) => {
      const f = way.flags[i], goal = i <= game.flag ? 1 : 0
      if (goal && m.up < 0.1) m.pop = 0
      m.pop += dt; m.up += (goal - m.up) * (1 - exp(-dt * 7))
      const s = 1 + 0.5 * exp(-m.pop * 4) * cos(m.pop * 12)
      m.matrix.makeRotationY(-f.yaw + 0.5 + 0.35 * sin(t * 2.1 + i) + m.pop * 9 * exp(-m.pop * 2)).setPosition(f.pole[0], f.at[1] + 0.35 + 1.5 * m.up, f.pole[1])
      for (const e of [0, 1, 2, 4, 5, 6, 8, 9, 10]) m.matrix.elements[e] *= s
    })
    if (game.marks) this.splats?.update(game, t)
    this.balls?.update(game)
    if (game.karts) this.karts.update(game.karts(), dt, eye)
    this.snow?.update(game, eye)
    for (const m of this.group.children) if (m.shade) m.shade.matrix.copy(m.matrix)
  }
  update(renderer, eye, walker, game, clock, dt) {
    const u = this.valley.uniforms
    u.eye.value.copy(eye); u.clock.value = clock; u.reflectivity.value = 0; u.mirrored.value = false
    this.move(game, dt, eye)
    this.dome.matrix.makeScale(1450, 1450, 1450).setPosition(eye.x, eye.y, eye.z)
    this.group.updateMatrixWorld(true); this.shades.updateMatrixWorld(true)
    // What drives fast needs its shadow in every picture, or it runs after it in jerks.
    const often = game.karts || this.valley.quality.shadow > 1024 ? 1 : 2, { sunAt: s } = this
    if (!s || abs(s.x - walker.x) + abs(s.y - walker.foot) + abs(s.z - walker.z) > 3 || ++this.tick % often === 0) {
      this.sunAt = { x: walker.x, y: walker.foot, z: walker.z }
      this.valley.sunLooks(this.whole ?? this.sunAt)
      renderer.setRenderTarget(this.valley.sun)
      renderer.render(this.casting, this.valley.sunCamera)
    }
  }
}
// A ball's own down is -y; it swings along r = (x, z).
function hang(m, x, z, a, at) {
  const c = cos(a), s = sin(a)
  // Columns: along the swing, up the rope, across.
  m.set(x * c, -x * s, -z, at[0], s, c, 0, at[1], z * c, -z * s, x, at[2], 0, 0, 0, 1)
}
