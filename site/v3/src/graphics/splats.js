import { Matrix4, Vector3 } from '../../vendor/three.core.js'
import { Kit } from '../world/kit.js'
import { kindOf } from '../game/paintball.js'
import { geometry } from './built.js'
import { brush, heaven, shadow } from './paint.js'
import { cards } from './traces.js'
import { seen as onto } from './globe.js'
import { topAt } from '../world/blocks.js'

// Paint in the air and on the walls, and what lies about to be found, see game/paintball.js.
const { abs, sin, min, max } = Math
const ROOM = 420, BALLS = 200
const made = draw => { const k = new Kit(); draw(k); return geometry(k) }
const seen = new Map()
// '2f8fe0' as three numbers up to 1.
export const rgb = hex => { let c = seen.get(hex); if (!c) seen.set(hex, c = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)); return c }

const splatVert = /* glsl */`
in vec4 spot,look,ends;
in vec3 up,colour;
uniform vec3 eye;
out vec2 at;
out vec3 world,tone,side,over;
out float seed,age,steep;
out vec4 room;
void main(){
 vec3 n=normalize(up),a=abs(n.y)>.7?vec3(1.,0.,0.):vec3(0.,1.,0.);
 // On a wall the picture's own up is up, so that paint runs down.
 side=normalize(cross(a,n));over=cross(n,side);
 steep=1.-smoothstep(.5,.8,abs(n.y));seed=look.x;age=look.y;tone=colour;
 float turn=look.z*(1.-steep),s=sin(turn),c=cos(turn),grow=1.-pow(1.-clamp(age*7.,0.,1.),3.);
 at=position.xy*vec2(1.,1.35)-vec2(0.,.35);
 vec2 q=mat2(c,s,-s,c)*at*spot.w*(.35+.65*grow);
 // How far it still is to where the wall ends.
 room=ends+vec4(q.x,-q.x,q.y,-q.y);
 world=spot.xyz+n*.006+side*q.x+over*q.y;
 vec4 p=viewMatrix*vec4(world,1.);
 p.xyz*=1.-min(.012,.02/max(.1,-p.z));
 gl_Position=projectionMatrix*p;
}`
const splatFrag = /* glsl */`
${brush}
${shadow}
${heaven}
uniform vec3 eye;
in vec2 at;
in vec3 world,tone,side,over;
in float seed,age,steep;
in vec4 room;
out vec4 color;
// How thick the paint is here: a middle with arms, drops around it, and what runs down a wall.
float wet(vec2 p){
 float a=atan(p.x,p.y),r=length(p),s=seed*7.13;
 float arms=.50+.10*sin(a*3.+s)+.09*sin(a*7.+s*2.7)+.05*sin(a*13.-s);
 float d=smoothstep(arms+.05,arms-.16,r);
 for(float i=0.;i<6.;i++){
  float t=i*1.047+s+hash(vec2(i,s))*.8,l=.66+.24*hash(vec2(s,i+3.)),w=.045+.075*hash(vec2(i+9.,s));
  d=max(d,smoothstep(w,w*.35,length(p-l*vec2(sin(t),cos(t)))));
 }
 for(float i=0.;i<3.;i++){
  float x=(i-1.)*.24+.1*(hash(vec2(s+i,5.))-.5),tall=.45+1.05*hash(vec2(s,i+7.)),run=tall*(1.-exp(-age*1.3)),w=.05+.02*hash(vec2(i,s+2.));
  float bead=length(vec2(p.x-x,(p.y+run)*.8))-w*.55;
  d=max(d,steep*max(smoothstep(w,w*.5,abs(p.x-x))*step(p.y,0.)*step(-run,p.y)*.8,smoothstep(w*.5,0.,bead)));
 }
 return d;
}
void main(){
 vec2 near=min(room.xz,room.yw);float left=min(near.x,near.y);
 if(left<0.)discard;
 float d=wet(at),far=distance(world,eye);
 float soft=max(.10,fwidth(d)),a=smoothstep(.30-soft,.30+soft*.5,d);
 if(a<.03)discard;
 // Lit as if it stood out a little: a bright upper edge, a dark lower one.
 vec2 e=vec2(.035,0.);vec2 slope=vec2(wet(at+e.xy)-d,wet(at+e.yx)-d)*(1.-smoothstep(9.,20.,far));
 vec3 n=cross(side,over),lean=normalize(n-side*slope.x*1.5-over*slope.y*1.5);
 float day=1.-hiddenSoft(world+lift(n)),lit=max(0.,dot(n,sun))*day;
 vec3 c=tone*(.93+.12*paint(at*5.+seed));
 c*=mix(inShade*indoors(open(world,n)),inLight,smoothstep(.0,.35,lit))*(1.+.55*dot(lean-n,normalize(sun+vec3(0.,.4,0.))));
 c+=tone*fromBelow*.2;
 vec3 ray=(world-eye)/far;
 c+=.35*pow(max(0.,dot(reflect(ray,lean),normalize(sun+vec3(0.,.5,0.)))),18.)*smoothstep(.4,.9,d);
 color=vec4(misty(c,ray,far),a);
}`
const ballVert = /* glsl */`
in vec4 spot;
in vec3 go,colour;
uniform vec3 eye;${onto}
out vec2 at;
out vec3 tone,world;
void main(){
 at=position.xy;tone=colour;
 // A round thing with a short streak behind it, always turned to the eye.
 vec3 ray=normalize(spot.xyz-eye),d=normalize(go),s=cross(d,ray);float l=length(s);
 s=l>.02?s/l:normalize(cross(vec3(0.,1.,0.),ray));
 vec3 u=normalize(cross(ray,s));if(dot(u,d)<0.)u=-u;
 float r=spot.w*(1.+.004*min(20.,distance(spot.xyz,eye)));
 world=spot.xyz+s*at.x*r+u*(at.y*(r+l*.11)-l*.11);
 at.y*=1.+l*.11/r;
 gl_Position=seen(world);
}`
const ballFrag = /* glsl */`
in vec2 at;
in vec3 tone,world;
uniform vec3 inLight;
out vec4 color;
void main(){
 // The head sits at the front end of the card.
 vec3 c=tone;vec2 p=at;float r=length(p);
 float a=max(1.-smoothstep(.85,1.,r),p.y<0.?(1.-smoothstep(.45,.8,abs(p.x)+.12*-p.y))*.55:0.);
 c*=.82+.3*smoothstep(-.6,.7,p.y-p.x*.4);c=mix(c,vec3(1.),.65*(1.-smoothstep(.18,.32,length(p-vec2(-.32,.35)))));
 c=mix(c,c*.35,smoothstep(.68,.85,r)*step(0.,p.y)*.8);
 if(a<.03)discard;
 color=vec4(c*mix(vec3(1.),inLight,.35),a);
}`

// What one can find: a sponge that wipes the paint off, a marker's lightning, three at once.
const GIFT = {
  sponge: k => { k.box(0, -0.09, 0, 0.36, 0.13, 0.24, 'cloth ffd84d', { bevel: 0.03 }).box(0, 0.035, 0, 0.36, 0.05, 0.24, 'cloth 4db04a', { bevel: 0.02 }); for (const [x, y, z, r] of [[-0.1, 0.13, 0.03, 0.055], [0.03, 0.15, -0.03, 0.07], [0.13, 0.12, 0.05, 0.04], [0.02, 0.24, 0.02, 0.035]]) k.ball(x, y, z, r, 'bubble dff4ff', { sides: 12 }) },
  rapid: k => k.board([[0.05, 0.3], [-0.15, -0.03], [-0.02, -0.03], [-0.07, -0.3], [0.16, 0.07], [0.02, 0.07], [0.13, 0.3]], -0.045, 0.045, 'glow ffc21e'),
  three: k => { for (const [x, y, c] of [[-0.13, -0.07, 'ff5d3a'], [0.13, -0.07, '2f8fe0'], [0, 0.13, '4db04a']]) k.ball(x, y, 0, 0.115, c, { sides: 18 }) }
}
const PAD = k => { k.drum(0, 0, 0, 0.34, 0.05, 'fff6dc', { sides: 26, bevel: 0.015 }); k.drum(0, 0.05, 0, 0.25, 0.012, '2e2a33', { sides: 26, bevel: 0 }) }

const m = new Matrix4(), v = new Vector3()
// How far a splat can spread each way before what it sits on ends or something stands in front:
// [left, right, down, up], as splatVert lays it out.
const STEPS = 8, SKIN = 0.03
export function reach(solids, { at, n, size }) {
  const far = size * 1.75, flat = abs(n[1]) > 0.7
  const side = flat ? [0, -n[2], n[1]] : [n[2], 0, -n[0]], s = Math.hypot(...side), a = side.map(v => v / s)
  const over = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]]
  const near = solids.filter(b => !b.unseen && at[0] > b[0] - far && at[0] < b[2] + far && at[2] > b[1] - far && at[2] < b[3] + far && at[1] > b[4] - far)
  const full = (x, y, z) => near.some(b => x > b[0] && x < b[2] && z > b[1] && z < b[3] && y > b[4] && y < topAt(b, x, z))
  const holds = (d, t) => { const [x, y, z] = at.map((v, i) => v + d[i] * t); return full(...[x, y, z].map((v, i) => v - n[i] * SKIN)) && !full(...[x, y, z].map((v, i) => v + n[i] * SKIN)) }
  // What it hit is no box, or it is gone: then it spreads as it likes.
  if (!holds(a, 0)) return [9, 9, 9, 9]
  return [[a, -1], [a, 1], [over, -1], [over, 1]].map(([d, sign]) => {
    let on = 0
    for (let i = 1; i <= STEPS; i++) {
      if (holds(d, sign * far * i / STEPS)) { on = far * i / STEPS; continue }
      let off = far * i / STEPS
      for (let k = 0; k < 5; k++) { const mid = (on + off) / 2; if (holds(d, sign * mid)) on = mid; else off = mid }
      return on
    }
    return 9
  })
}
// When a splat was made is kept in full: the games' clock counts from 1970, and in half the digits
// it is up to a minute off. A splat from the future grew larger than the whole place.
export class Splats {
  // Its two paints, for whoever gets them ready beforehand.
  static paints(u, taps) { const { marks, balls } = Splats.cards(u, taps, 1, 1); return [marks, balls].map(c => { c.g.dispose(); return c.mesh.material }) }
  static cards(u, taps, room, many) {
    const marks = cards(room, { spot: 4, look: 4, ends: 4, up: 3, colour: 3 }, splatVert, splatFrag, u, 3)
    marks.mesh.material.defines = { TAPS: taps, ARENA: 1 }
    return { marks, balls: cards(many, { spot: 4, go: 3, colour: 3 }, ballVert, ballFrag, u, 11) }
  }
  // `add(geometry, casts)` puts a shape on the stage, `u` has the colours of its sky.
  constructor(add, group, u, taps, gifts) {
    Object.assign(this, Splats.cards(u, taps, ROOM, BALLS))
    this.born = new Float64Array(ROOM); this.got = new Array(ROOM)
    group.add(this.marks.mesh, this.balls.mesh)
    const shapes = Object.fromEntries(Object.entries(GIFT).map(([key, draw]) => [key, made(draw)])), pad = made(PAD)
    this.gifts = gifts.map(([x, y, z]) => {
      const base = add(pad, false); base.matrix.makeTranslation(x, y, z)
      return { pop: 0, kinds: Object.fromEntries(Object.entries(shapes).map(([key, g]) => [key, add(g)])) }
    })
  }
  update(game, t) {
    const { marks, balls } = this
    const { spot, look, ends, up, colour } = marks.sets
    let fresh = false
    marks.g.instanceCount = min(ROOM, game.marks.length)
    game.marks.forEach((s, i) => {
      if (this.got[i] !== s) {
        this.got[i] = s; this.born[i] = t; fresh = true
        spot.setXYZW(i, ...s.at, s.size); up.setXYZ(i, ...s.n); colour.setXYZ(i, ...rgb(s.hue)); ends.setXYZW(i, ...reach(game.solids ?? [], s)); look.setXYZW(i, s.seed + (i * 0.37) % 5, 0, s.turn, 0)
      }
      look.setY(i, max(0, t - this.born[i]))
    })
    if (fresh) spot.needsUpdate = ends.needsUpdate = up.needsUpdate = colour.needsUpdate = true
    look.needsUpdate = true
    const n = balls.g.instanceCount = min(BALLS, game.balls.length), b = balls.sets
    for (let i = 0; i < n; i++) { const o = game.balls[i]; b.spot.setXYZW(i, o.x, o.y, o.z, 0.045); b.go.setXYZ(i, o.vx, o.vy, o.vz); b.colour.setXYZ(i, ...rgb(o.by.coat)) }
    b.spot.needsUpdate = b.go.needsUpdate = b.colour.needsUpdate = true
    game.gifts.forEach((g, i) => {
      const own = this.gifts[i], now = g.gone ? '' : kindOf(g)
      if (!own) return
      own.pop = now ? own.pop + (1 - own.pop) * 0.12 : 0
      for (const [key, mesh] of Object.entries(own.kinds)) {
        mesh.visible = key === now; if (mesh.shade) mesh.shade.visible = mesh.visible
        if (mesh.visible) mesh.matrix.makeRotationY(t * 1.6 + i).multiply(m.makeScale(own.pop, own.pop, own.pop)).setPosition(v.set(g.at[0], g.at[1] + 0.55 + 0.06 * sin(t * 2.4 + i), g.at[2]))
      }
    })
  }
  dispose() { for (const c of [this.marks, this.balls]) { c.g.dispose(); c.mesh.material.dispose() } }
}
// What happens, for the eyes.
export function burst(traces, [what, x, y, z, n]) {
  if (what === 'splat') { traces.spray(rgb(n), x, y, z, 7, 2.2, { size: 0.02, wide: 0.04, floor: y - 1.2 }); traces.cloud(rgb(n), x, y, z, 2, { wide: 0.04, size: 0.07, rise: 0.4, life: 0.3 }) }
  if (what === 'out' || what === 'gotcha' || what === 'lost') { traces.spray(rgb(n), x, y, z, 16, 3.4, { size: 0.03, wide: 0.15, floor: y - 0.5 }); traces.cloud('pale', x, y, z, 7, { wide: 0.25, size: 0.2, rise: 0.8, life: 0.6 }) }
  if (what === 'bonk' || what === 'caught') { traces.spray([1, 0.86, 0.4], x, y, z, 10, 3, { size: 0.03, floor: y - 1 }); traces.cloud('pale', x, y, z, 3, { wide: 0.08, size: 0.12, rise: 0.4, life: 0.35 }) }
  if (what === 'gift') traces.spray([1, 0.85, 0.35], x, y + 0.5, z, 9, 2.4, { size: 0.022, floor: y })
}
