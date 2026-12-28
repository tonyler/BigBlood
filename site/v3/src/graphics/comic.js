import { CanvasTexture, LinearMipmapLinearFilter, Vector3 } from 'three'
import { clamp, smooth } from '../world/terrain.js'
import { KO } from '../game/ragdoll.js'

// Pictures out of a comic, drawn once on one sheet: a cloud of strong words, a crash, stars.
// The sheet has four large squares on top and sixteen small ones below.
const { sin, cos, PI } = Math
const INK = '#2a1d1a', S = 512
const SWEAR = 0, CRASH = 1, SPLAT = 2, BONK = 3, STAR = 4, SPARK = 5, SIGNS = [6, 7, 8, 9, 10, 11], SWIRL = 12
const WORDS = '$&#+!%'
const FACE = '"Arial Black", "Helvetica Neue", Impact, "Liberation Sans", "DejaVu Sans", sans-serif'

function ring(c, points) { c.beginPath(); for (const [x, y] of points) c.lineTo(x, y); c.closePath() }
const spiky = (n, out, into, off = 0, wild = 0) => Array.from({ length: 2 * n }, (_, i) => { const r = (i % 2 ? into : out) * (1 + wild * sin(i * 7.3) * (i % 2 ? 0.4 : 1)), a = off + i * PI / n; return [sin(a) * r, -cos(a) * r] })
function painted(c, fill, line = 14) { c.lineJoin = 'round'; c.fillStyle = fill; c.fill(); c.strokeStyle = INK; c.lineWidth = line; c.stroke() }
function letter(c, text, x, y, size, turn, fill, line = 0.2) {
  c.save(); c.translate(x, y); c.rotate(turn); c.font = `900 ${size}px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'
  if (line) { c.strokeStyle = INK; c.lineWidth = size * line; c.strokeText(text, 0, 0) }
  c.fillStyle = fill; c.fillText(text, 0, 0); c.restore()
}
function bang(c, word, colours, seed) {
  c.save(); c.scale(1, 0.8)
  ring(c, spiky(13, 236, 160, seed, 0.13)); painted(c, colours[0], 16)
  ring(c, spiky(13, 186, 128, seed + 0.12, 0.13)); c.fillStyle = colours[1]; c.fill()
  c.restore()
  const size = word.length > 5 ? 104 : 122
  ;[...word].forEach((l, i, all) => { const u = i - (all.length - 1) / 2; letter(c, l, u * size * 0.72, u * -9 + (i % 2 ? 7 : -7), size * (1.08 - 0.03 * Math.abs(u)), -0.09 + 0.05 * sin(i * 5), colours[2], 0.24) })
}
const small = {
  [STAR](c) { ring(c, spiky(5, 104, 50)); painted(c, '#ffd23e', 15); ring(c, spiky(5, 52, 26)); c.fillStyle = '#fff1a8'; c.fill() },
  [SPARK](c) { ring(c, spiky(4, 108, 30)); painted(c, '#fffdf2', 13) },
  [SWIRL](c) { for (const [w, s] of [[30, INK], [14, '#ffffff']]) { c.beginPath(); for (let a = 0; a < 5 * PI; a += 0.15) c.lineTo(cos(a) * (10 + a * 5.6), sin(a) * (10 + a * 5.6)); c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = s; c.stroke() } }
}
const SIGN = ['#e8402c', '#7a3fb0', '#2a1d1a', '#e8402c', '#f0a01c', '#2b7fc4']
SIGNS.forEach((n, i) => small[n] = c => letter(c, WORDS[i], 0, 6, 190, (i % 2 ? 1 : -1) * 0.12, SIGN[i], 0))

function comics() {
  const sheet = document.createElement('canvas'), c = sheet.getContext('2d')
  sheet.width = 4 * S; sheet.height = 2 * S
  const at = (x, y, draw) => { c.save(); c.translate(x, y); draw(); c.restore() }
  at(S / 2, S / 2, () => {
    // A thundercloud with a tail towards whoever says it.
    const puffs = [[-150, 0, 78], [-86, -62, 84], [10, -82, 92], [104, -56, 80], [158, 8, 72], [92, 58, 82], [-8, 74, 88], [-104, 54, 78]]
    const blob = grow => { c.beginPath(); for (const [x, y, r] of puffs) { c.moveTo(x + r + grow, y); c.arc(x, y, r + grow, 0, 2 * PI) } c.rect(-140, -60, 280, 120); c.fill(); ring(c, [[-60 - grow, 120], [-20 + grow * 1.4, 120], [-78 - grow * 0.6, 214 + grow * 1.6]]); c.fill() }
    c.fillStyle = INK; blob(13); c.fillStyle = '#ffffff'; blob(0)
    const line = [['$', -150, -8], ['&', -93, 9], ['#', -33, -9], ['+', 23, 7], ['$', 74, -9], ['!', 113, 5], ['%', 159, -5]]
    line.forEach(([l, x, y], i) => letter(c, l, x, y - 4, 82, sin(i * 4) * 0.2, SIGN[i % 6], 0))
  })
  at(S * 1.5, S / 2, () => bang(c, 'CRASH', ['#ffcf2e', '#ff6a2a', '#ffffff'], 0.1))
  at(S * 2.5, S / 2, () => bang(c, 'SPLAT', ['#ff7a3a', '#ffe14d', '#e8402c'], 0.3))
  at(S * 3.5, S / 2, () => bang(c, 'BONK', ['#ffffff', '#ffd23e', '#e8402c'], 0.2))
  for (const [n, draw] of Object.entries(small)) { const k = n - 4; at((k % 8 + 0.5) * S / 2, S + (Math.floor(k / 8) + 0.5) * S / 2, () => draw(c)) }
  return sheet
}

const vert = /* glsl */`
in vec4 spot,look;
out vec2 at;
out float cell,alpha;
void main(){
 at=position.xy;cell=look.x;
 vec4 p=viewMatrix*vec4(spot.xyz,1.);
 float s=sin(look.z),c=cos(look.z),far=length(p.xyz);
 // Farther off it grows, so friends can read it too, and it stands a little in front.
 p.xy+=mat2(c,s,-s,c)*position.xy*spot.w*clamp(far/6.,1.,2.5);
 p.xyz*=1.-min(.3,.35/max(.4,far));
 alpha=look.y*smoothstep(.5,1.3,far)*(1.-smoothstep(70.,90.,far));
 gl_Position=projectionMatrix*p;
}`
const frag = /* glsl */`
uniform sampler2D sheet;
in vec2 at;
in float cell,alpha;
out vec4 color;
void main(){
 vec2 u=at*.5+.5;float n=floor(cell+.5);
 vec2 place=n<3.5?vec2((n+u.x)*.25,.5+.5*u.y):vec2((mod(n-4.,8.)+u.x)*.125,.25*(1.-floor((n-4.)/8.))+.25*u.y);
 vec4 c=texture(sheet,place);
 float a=c.a*alpha;
 if(a<.02)discard;
 color=vec4(c.rgb,a);
}`
const ROOM = 160, crown = new Vector3(), some = (a, b) => a + (b - a) * Math.random()

// What shows over a Huahua that fell out of a car or off a plane. Nobody is ever hurt.
export class Comics {
  constructor(valley, cards) {
    const sheet = new CanvasTexture(comics())
    sheet.minFilter = LinearMipmapLinearFilter; sheet.anisotropy = 4
    this.cards = cards(ROOM, { spot: 4, look: 4 }, vert, frag, { sheet: { value: sheet } }, 14)
    valley.scene.add(this.cards.mesh); valley.lowly.push(this.cards.mesh)
    this.bits = []; this.rings = []; this.told = new Map(); this.clock = 0
  }
  head(who) {
    const t = who.tumble
    if (!t) return crown.set(who.x, who.foot + 0.85, who.z)
    const [x, y, z] = t.at
    return crown.set(0, 0.8, 0).applyQuaternion(t.turn).add({ x, y, z })
  }
  add(cell, size, life, more) { if (this.bits.length < ROOM - 40) this.bits.push({ cell, size, life, t: 0, turn: 0, spin: 0, v: [0, 0, 0], x: 0, y: 0, z: 0, pull: 0, ...more }) }
  dog(key, who, dt, traces) {
    let s = this.told.get(key)
    if (!s) this.told.set(key, s = { oofs: who.oofs, ring: 0, kind: 0, x: 0, y: 0, z: 0 })
    if (who.oofs !== s.oofs) { s.oofs = who.oofs; s.kind = who.oof; this.oof(who, who.oof, traces) }
    s.ring = clamp(s.ring + (who.tumble && s.kind === KO.stars ? dt * 3 : -dt * 1.6), 0, 1)
    if (!who.tumble && !s.ring) s.kind = 0
    if (s.ring) { const { x, y, z } = this.head(who); this.rings.push([x, y, z, s.ring]) }
  }
  oof(who, kind, traces) {
    const { x, y, z } = this.head(who)
    const fly = (cell, i, n, force, size, life) => { const a = i / n * 2 * PI + some(0, 0.7), f = force * some(0.7, 1.2); this.add(cell, size * some(0.8, 1.2), life * some(0.8, 1.2), { x, y, z, v: [sin(a) * f, some(2.2, 4) * force / 3, cos(a) * f], pull: -7, spin: some(-5, 5), turn: some(-0.4, 0.4) }) }
    if (kind === KO.stars) {
      this.add([CRASH, SPLAT, BONK][who.oofs % 3], 0.95, 1.5, { who, y: 0.7, pop: 1, turn: some(-0.12, 0.12) })
      for (let i = 0; i < 9; i++) fly(i % 3 ? STAR : SPARK, i, 9, 3.6, 0.15, 1.1)
      traces.cloud('dust', x, who.tumble?.at[1] ?? who.foot, z, 16, { wide: 0.5, size: 0.22, rise: 1.6, life: 1.1 })
    } else if (kind === KO.swear) {
      this.add(SWEAR, 0.62, 3, { who, y: 0.8, pop: 1, shakes: 1 })
      for (let i = 0; i < 7; i++) fly(SIGNS[(i + who.oofs) % 6], i, 7, 2.6, 0.13, 1.2)
    }
  }
  update(dt) {
    const h = Math.min(dt, 0.1), { spot, look } = this.cards.sets, t = this.clock += h
    let n = 0
    const put = (x, y, z, size, cell, alpha, turn) => { if (n < ROOM) { spot.setXYZW(n, x, y, z, size); look.setXYZW(n++, cell, alpha, turn, 0) } }
    this.bits = this.bits.filter(b => (b.t += h) < b.life)
    for (const b of this.bits) {
      let { x, y, z, size, turn } = b, fade = 1 - smooth((b.t / b.life - 0.82) / 0.18)
      if (b.who) {
        const c = this.head(b.who), soon = b.at ? 1 - Math.exp(-h * 10) : 1
        b.at ??= [0, 0, 0]
        ;[c.x, Math.max(c.y, b.who.foot + 0.35) + b.y, c.z].forEach((v, i) => b.at[i] += (v - b.at[i]) * soon);[x, y, z] = b.at
        // Out it pops, a little too far, and back.
        const u = Math.min(1, b.t / 0.24); size *= u * (1 + 1.7 * (1 - u)) * (0.6 + 0.4 * fade)
        if (b.shakes) { turn += 0.05 * sin(t * 31) * (1 - smooth(b.t / 1.4)) + 0.03 * sin(t * 5); size *= 1 + 0.03 * sin(t * 23) * (1 - smooth(b.t / 1.4)) }
      } else { b.v[1] += b.pull * h; b.x += b.v[0] * h; b.y += b.v[1] * h; b.z += b.v[2] * h; b.turn += b.spin * h }
      put(x, y, z, size, b.cell, fade, turn)
    }
    // Stars go round its head until it stands again.
    for (const [x, y, z, k] of this.rings.splice(0)) for (let i = 0; i < 5; i++) {
      const a = t * 4.6 + i * 2 * PI / 5
      put(x + sin(a) * 0.36, y + 0.26 + 0.05 * sin(a * 2 + 1), z + cos(a) * 0.36, (i === 2 ? 0.1 : 0.085) * k, i === 2 ? SWIRL : i === 4 ? SPARK : STAR, k, 0.3 * sin(t * 3 + i))
    }
    const { mesh, g } = this.cards
    g.instanceCount = n; mesh.visible = n > 0
    if (n) for (const a of [spot, look]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true }
  }
}
