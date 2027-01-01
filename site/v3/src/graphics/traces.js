import { CustomBlending, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, Mesh, OneMinusSrcAlphaFactor, ShaderMaterial, SrcAlphaFactor, ZeroFactor } from '../../vendor/three.core.js'
import { ground, pool, shore, slope, snow } from '../world/terrain.js'
import { aloft } from '../world/arenas.js'
import { terra } from '../world/plan.js'
import { brush } from './paint.js'
import { Comics } from './comic.js'

// What moving things leave behind: snow and dust in the air, drops, bubbles and smoke, and
// the marks of paws and tyres on the ground.
const { sin, cos, random, min, max, hypot, floor, PI } = Math
const ROOM = 520, MARKS = 640
const some = (a, b = a) => a + (b - a) * random()

export const PUFF = 0, DROP = 1, BUBBLE = 2, CLOD = 3, GLOW = 4
const tint = { snow: [0.95, 0.97, 1.03], dust: [0.80, 0.70, 0.50], smoke: [0.42, 0.40, 0.44], pale: [0.90, 0.92, 0.94], water: [0.82, 0.95, 0.98], mud: [0.36, 0.26, 0.17], grass: [0.45, 0.52, 0.20], fire: [1.5, 0.8, 0.25], sand: [0.88, 0.79, 0.56] }

const airVert = /* glsl */`
in vec4 spot,look;
in vec3 colour;
uniform vec3 eye;
out vec2 at;
out vec3 tone;
out float kind,age,seed,far;
out vec3 world;
void main(){
 at=position.xy;world=spot.xyz;kind=look.x;age=look.y;seed=look.z;tone=colour;
 vec4 p=viewMatrix*vec4(spot.xyz,1.);
 float a=seed*6.28+(kind<.5?age*(seed-.5)*2.:kind>2.5&&kind<3.5?age*9.:0.),s=sin(a),c=cos(a);
 vec2 q=mat2(c,s,-s,c)*position.xy*spot.w;
 p.xy+=q;p.z+=kind<.5?spot.w*.4:0.;
 far=length(p.xyz);
 gl_Position=projectionMatrix*p;
}`
const airFrag = /* glsl */`
${brush}
in vec2 at;
in vec3 tone;
in float kind,age,seed,far;
in vec3 world;
uniform vec3 eye;
out vec4 color;
void main(){
 float r=length(at),a;
 vec3 c=tone;
 if(kind<.5){
  // A little painted cloud: a ragged edge, lit from above.
  float n=paint(at*2.6+seed*31.)*.6+paint(at*6.+seed*57.)*.3;
  float edge=1.-smoothstep(.52,.9,r+n*.42-.12);
  a=edge*(1.-smoothstep(.25,1.,age))*smoothstep(0.,.06,age)*.72;
  c*=.80+.24*smoothstep(-.6,.7,at.y+n*.7-.3);
 }else if(kind<1.5){a=(1.-smoothstep(.55,.8,r))*.9*(1.-smoothstep(.7,1.,age));c+=.25*step(.2,at.y-at.x*.5);}
 else if(kind<2.5){a=(smoothstep(.55,.78,r)-smoothstep(.86,1.,r))*.75+.85*(1.-smoothstep(.1,.2,length(at-vec2(-.35,.38))));a*=1.-smoothstep(.85,1.,age);}
 else if(kind<3.5){vec2 q=abs(at);a=step(max(q.x,q.y*1.5+q.x*.4),.75)*(1.-smoothstep(.8,1.,age));c*=.8+.4*step(0.,at.y);}
 else{a=pow(max(0.,1.-r),1.6)*(1.-age);}
 if(a<.02)discard;
 color=vec4(air(c,world,eye),a*smoothstep(.12,.5,far));
}`
const markVert = /* glsl */`
in vec4 spot,look;
in vec4 lean;
out vec2 at;
out vec3 world;
out float kind,age,strong,white;
void main(){
 at=position.xy;kind=look.x;age=look.y;strong=look.z;white=look.w;
 float s=sin(lean.z),c=cos(lean.z);
 vec2 q=vec2(position.x*spot.w,position.y*lean.w);q=vec2(q.x*c+q.y*s,q.x*s-q.y*c);
 world=vec3(spot.x+q.x,spot.y+lean.x*q.x+lean.y*q.y,spot.z+q.y);
 vec4 p=viewMatrix*vec4(world,1.);
 // Drawn a little nearer than it is, so the ground never hides it.
 p.xyz*=1.-min(.03,.06/max(.1,-p.z));
 gl_Position=projectionMatrix*p;
}`
const markFrag = /* glsl */`
${brush}
uniform vec3 eye;
in vec2 at;
in vec3 world;
in float kind,age,strong,white;
out vec4 color;
float limb(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return 1.-smoothstep(.09,.13,length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)));}
float dot2(vec2 p,vec2 c,vec2 r){return 1.-smoothstep(.75,1.05,length((p-c)/r));}
void main(){
 float a;
 if(kind<.5){a=max(dot2(at,vec2(0.,-.28),vec2(.52,.46)),max(dot2(at,vec2(0.,.62),vec2(.24,.30)),max(dot2(at,vec2(-.52,.36),vec2(.22,.28)),dot2(at,vec2(.52,.36),vec2(.22,.28)))));}
 else if(kind<1.5){
  // A tyre: a dark band with a tread across it.
  float side=1.-smoothstep(.72,.95,abs(at.x)),tread=smoothstep(.25,.4,abs(fract(at.y*2.5+abs(at.x)*.6)-.5)*2.);
  a=side*(.6+.4*tread)*(1.-smoothstep(.93,1.,abs(at.y)))*(.7+.4*paint(world.xz*5.));
 }else if(kind>3.5){
  // Foam: a torn patch that spreads and falls apart.
  float n=paint(world.xz*2.3+strong)*.6+paint(world.xz*6.)*.4,edge=kind>4.5?1.-smoothstep(.1,.95,abs(at.x)):1.-smoothstep(.45,1.,abs(at.x));
  // Each one fades into the next, so the row looks like one ribbon.
  a=edge*(1.-abs(at.y))*smoothstep(age*.8-.12,age*.8+.16,n*.5+.5)*(1.-smoothstep(.35,1.,age));
 }else if(kind>2.5){
  // A whole dog, flat: head and ears, body, all fours, a tail.
  a=max(max(dot2(at,vec2(0.,.42),vec2(.27,.24)),dot2(at,vec2(0.,-.12),vec2(.2,.42))),max(dot2(at,vec2(-.27,.72),vec2(.13,.24)),dot2(at,vec2(.27,.72),vec2(.13,.24))));
  a=max(a,max(max(limb(at,vec2(.1,.12),vec2(.62,.3)),limb(at,vec2(-.1,.12),vec2(-.62,.36))),max(limb(at,vec2(.1,-.42),vec2(.34,-.86)),limb(at,vec2(-.1,-.42),vec2(-.38,-.8)))));
 }else a=(1.-smoothstep(.55,1.,abs(at.x)))*(1.-smoothstep(.9,1.,abs(at.y)))*(.7+.3*paint(world.xz*7.));
 a*=strong*(1.-smoothstep(.7,1.,age))*(1.-smoothstep(28.,60.,distance(world,eye)));
 if(a<.02)discard;
 color=vec4(kind>3.5?vec3(.90,.96,.97):mix(vec3(.23,.17,.11),vec3(.50,.60,.78),white),a);
}`

const soft = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneMinusSrcAlphaFactor }
export function cards(room, layout, vertexShader, fragmentShader, uniforms, order) {
  const g = new InstancedBufferGeometry(), sets = {}
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3))
  g.setIndex([0, 1, 2, 0, 2, 3])
  for (const [name, size] of Object.entries(layout)) { sets[name] = new InstancedBufferAttribute(new Float32Array(room * size), size); sets[name].setUsage(DynamicDrawUsage); g.setAttribute(name, sets[name]) }
  const mesh = new Mesh(g, new ShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader, uniforms, side: 2, ...soft }))
  mesh.frustumCulled = false; mesh.renderOrder = order
  return { mesh, sets, g }
}

export class Traces {
  constructor(valley, scene = valley.scene) {
    const { eye, murk } = valley.uniforms
    this.air = cards(ROOM, { spot: 4, look: 4, colour: 3 }, airVert, airFrag, { eye, murk }, 12)
    this.floor = cards(MARKS, { spot: 4, look: 4, lean: 4 }, markVert, markFrag, { eye, murk }, 4)
    scene.add(this.air.mesh, this.floor.mesh)
    valley.lowly.push(this.air.mesh, this.floor.mesh)
    this.comics = new Comics(valley, cards, scene)
    this.bits = []; this.marks = []; this.next = 0
    this.walks = new Map()
    this.eye = eye.value
    this.calm = false
  }
  // One bit in the air. `rises` is its pull upwards, `drag` how the air holds it.
  add(kind, colour, x, y, z, { v = [0, 0, 0], size = 0.1, grow = 0, life = 1, pull = 0, drag = 1, floor = null } = {}) {
    if (this.bits.length >= ROOM) this.bits.shift()
    this.bits.push({ kind, colour: tint[colour] ?? colour, x, y, z, v, size, grow, life, pull, drag, floor, t: 0, seed: random() })
  }
  cloud(colour, x, y, z, n, { v = [0, 0, 0], wide = 0.1, size = 0.12, rise = 0.5, life = 0.8, drag = 2.4 } = {}) {
    for (let i = 0; i < n; i++) this.add(PUFF, colour, x + some(-wide, wide), y + some(0, wide * 0.6), z + some(-wide, wide),
      { v: [v[0] + some(-0.5, 0.5) * rise, v[1] + some(0.3, 1) * rise, v[2] + some(-0.5, 0.5) * rise], size: size * some(0.7, 1.3), grow: size * 1.7, life: life * some(0.7, 1.3), drag })
  }
  spray(colour, x, y, z, n, force, { v = [0, 0, 0], size = 0.022, kind = DROP, wide = 0.12, floor = y - 0.1 } = {}) {
    for (let i = 0; i < n; i++) { const a = random() * 2 * PI, f = force * some(0.4, 1); this.add(kind, colour, x + sin(a) * wide, y, z + cos(a) * wide, { v: [v[0] + sin(a) * f * 0.55, v[1] + f * some(0.6, 1.1), v[2] + cos(a) * f * 0.55], size: size * some(0.6, 1.5), life: some(0.6, 1.1), pull: -9.8, drag: 0.3, floor }) }
  }
  bubble(x, y, z, n, wide = 0.1) {
    for (let i = 0; i < n; i++) this.add(BUBBLE, 'water', x + some(-wide, wide), y + some(-wide, wide), z + some(-wide, wide), { v: [some(-0.1, 0.1), some(0.4, 0.9), some(-0.1, 0.1)], size: some(0.012, 0.035), life: some(1, 2.2), drag: 0.1 })
  }
  // A mark on the ground: `kind` 0 a paw, 1 a tyre, 2 a groove, 3 a whole dog; on the water 4 is
  // foam and 5 a wave that `runs` to the right so many metres a second.
  mark(kind, x, z, yaw, wide, long, strong, high = null, runs = 0, near) {
    const [u, w] = high === null ? slope(x, z, near) : [0, 0], white = snow(x, z)
    this.marks[this.next] = { kind, x, y: (high ?? ground(x, z, near)) + 0.012, z, u, w, yaw, wide, long, strong, white: kind > 3 || white > 0.15 ? 1 : 0, t: 0, life: kind > 3 ? kind > 4 ? 3.2 : 4.5 : 70, runs }
    this.next = (this.next + 1) % MARKS
  }

  // One Huahua on its way: its prints, and what it kicks up. `who` is a walker, or a friend who moves like one.
  dog(key, who, dt) {
    this.comics.dog(key, who, dt, this)
    const [bx, bz] = who.borne ?? [0, 0]
    let w = this.walks.get(key)
    if (!w) this.walks.set(key, w = { x: who.x - bx, z: who.z - bz, foot: who.foot, step: 0, side: 1, wet: 0, rise: 0, air: false, drip: 0 })
    const dx = who.x - bx - w.x, dz = who.z - bz - w.z, went = hypot(dx, dz), speed = went / max(dt, 0.001), { x, z, foot } = who
    w.x = x - bx; w.z = z - bz
    if (went > 2 || hypot(x - this.eye.x, z - this.eye.z) > 45) { w.wet = who.immersion; w.air = false; return }
    const level = pool(x, z, foot + 0.5), wet = who.immersion ?? 0, white = who.ride || aloft(foot) ? 0 : snow(x, z), lively = this.calm ? 0.4 : 1
    if (who.ride || who.tumble || who.dive) { w.air = false; w.wet = who.tumble ? wet : 0; return }
    // Into the water, and out of it again.
    if (wet > 0.2 && w.wet <= 0.2 && w.rise < -1.6) {
      const f = min(3.4, 1 + -w.rise * 0.42)
      this.spray('water', x, level + 0.03, z, floor(34 * lively), f, { size: 0.03, floor: level - 0.05 })
      this.cloud('water', x, level, z, 7, { wide: 0.22, size: 0.16, rise: f * 0.5, life: 0.7 })
    }
    if (wet > 0.05 && speed > 0.6 && !(who.under > 0.6)) {
      w.drip += dt * speed * (who.swimming ? 9 : 5) * lively
      while (w.drip > 1) { w.drip--; const s = random() < 0.5 ? 1 : -1, c = cos(who.yaw), n = sin(who.yaw); this.spray('water', x + n * 0.3 + c * s * 0.16, level + 0.02, z - c * 0.3 + n * s * 0.16, 1, some(0.5, 1.5), { v: [n * speed * 0.5, 0, -c * speed * 0.5], size: 0.018, wide: 0.03, floor: level - 0.04 }) }
    }
    if (who.under > 0.6 && random() < dt * (speed > 0.5 ? 9 : 3)) this.bubble(x + sin(who.yaw) * 0.25, foot + 0.6, z - cos(who.yaw) * 0.25, 1)
    // Off the ground and back on it.
    if (who.grounded && w.air && w.rise < -2.4 && wet < 0.1) this.cloud(white > 0.1 ? 'snow' : 'dust', x, foot, z, floor((white > 0.1 ? 9 : 5) * lively), { wide: 0.17, size: 0.1, rise: min(1.5, -w.rise * 0.2) })
    w.air = !who.grounded
    if (who.sliding && who.grounded && speed > 0.5 && white > 0.03) {
      w.step += went
      w.drip += went * 3.2 * lively
      while (w.drip > 1) { w.drip--; const s = random() < 0.5 ? 1 : -1, c = cos(who.yaw), n = sin(who.yaw); this.cloud('snow', x + c * s * 0.2 + n * 0.25, foot + 0.05, z + n * s * 0.2 - c * 0.25, 1, { v: [dx / dt * 0.35 + c * s * 0.8, 0.5, dz / dt * 0.35 + n * s * 0.8], wide: 0.06, size: 0.1, rise: 0.6 }) }
      if (w.step > 0.4) { w.step = 0; this.mark(2, x, z, Math.atan2(dx, -dz), 0.19, 0.24, 0.85) }
    } else if (who.grounded && wet < 0.1) {
      w.step += went
      const long = speed > 3 ? 0.62 : who.crouching ? 0.28 : 0.4
      if (w.step > long) {
        w.step = 0; w.side = -w.side
        const a = went > 0.0005 ? Math.atan2(dx, -dz) : who.yaw, px = x + cos(a) * w.side * 0.085, pz = z + sin(a) * w.side * 0.085, kind = terra(px, pz, foot)
        if (white > 0.12) {
          this.mark(0, px, pz, a, 0.082, 0.095, 0.55 + 0.4 * white)
          this.cloud('snow', px, foot + 0.03, pz, speed > 2.6 ? 3 : 1, { wide: 0.05, size: 0.055, rise: 0.4 + speed * 0.12, life: 0.55 })
        } else if (who.support > -50) { /* Floors and stones take no marks. */ }
        else if (kind === 'sand') this.mark(0, px, pz, a, 0.075, 0.09, 0.34, null, 0, foot)
        else if (kind === 'earth') { this.mark(0, px, pz, a, 0.07, 0.085, 0.2, null, 0, foot); if (speed > 3) this.cloud('dust', px, foot, pz, 1, { wide: 0.04, size: 0.05, rise: 0.4, life: 0.5 }) }
      }
    }
    w.wet = wet; w.rise = who.rise ?? 0
  }

  update(dt) {
    const h = min(dt, 0.1), { spot, look, colour } = this.air.sets
    let n = 0
    this.bits = this.bits.filter(b => {
      b.t += h
      if (b.t >= b.life) return false
      const k = Math.exp(-b.drag * h)
      b.v[0] *= k; b.v[1] = b.v[1] * k + b.pull * h; b.v[2] *= k
      b.x += b.v[0] * h; b.y += b.v[1] * h; b.z += b.v[2] * h
      if (b.floor !== null && b.y < b.floor && b.v[1] < 0) return false
      if (b.kind === BUBBLE && shore(b.x, b.z, b.y) < 1.2 && b.y > pool(b.x, b.z, b.y)) return false
      b.size += b.grow * h
      return true
    })
    // Far ones first: they are laid over each other.
    const e = this.eye
    for (const b of this.bits) b.far = (b.x - e.x) ** 2 + (b.y - e.y) ** 2 + (b.z - e.z) ** 2
    this.bits.sort((a, b) => b.far - a.far)
    for (const b of this.bits) { spot.setXYZW(n, b.x, b.y, b.z, b.size); look.setXYZW(n, b.kind, b.t / b.life, b.seed, 0); colour.setXYZ(n++, ...b.colour) }
    this.send(this.air, n)
    const f = this.floor.sets
    let m = 0
    this.marks.forEach(p => {
      p.t += h
      if (p.t > p.life || (p.x - e.x) ** 2 + (p.z - e.z) ** 2 > 3600) return
      if (p.runs) { p.x += cos(p.yaw) * p.runs * h; p.z += sin(p.yaw) * p.runs * h }
      if (p.kind === 4) { p.wide += 0.22 * h; p.long += 0.1 * h }
      f.spot.setXYZW(m, p.x, p.y, p.z, p.wide); f.look.setXYZW(m, p.kind, p.t / p.life, p.strong, p.white); f.lean.setXYZW(m++, p.u, p.w, p.yaw, p.long)
    })
    this.send(this.floor, m)
    this.comics.update(dt)
  }
  send({ mesh, sets, g }, n) {
    g.instanceCount = n; mesh.visible = n > 0
    if (n) for (const a of Object.values(sets)) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true }
  }
}
