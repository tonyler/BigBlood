import { BufferAttribute, BufferGeometry, GLSL3, Group, Mesh, ShaderMaterial, Vector3 } from '../../vendor/three.core.js'
import { Kit } from '../world/kit.js'
import { geometry, painted } from './built.js'
import { soft } from './truck.js'

// Where a game begins, light rises from the floor: rings that run outward, a veil with sparks in it,
// and above the table a sign that turns, one for every game. No other table in the valley does that.
const { sin, cos, PI, hypot } = Math
const NEAR = 34, HIGH = 1.9, SIDES = 40
const CREAM = 'glow fff6df'
const made = draw => { const k = new Kit(); draw(k); return geometry(k) }

// About half a metre each, around their own middle, readable from both sides.
const SIGNS = {
  // A flag on the last of three steps.
  parkour(k) {
    for (let i = 0; i < 3; i++) k.box(-0.24 + i * 0.2, -0.3 + i * 0.1, 0, 0.19, 0.09, 0.19, ['glow 35d0c0', 'glow 7fe8c8', 'glow ffd84a'][i], { bevel: 0.02 })
    k.bar([0.16, -0.02, 0], [0.16, 0.42, 0], 0.018, CREAM, 8).board([[0.17, 0.18], [0.17, 0.42], [-0.16, 0.3]], -0.018, 0.018, 'glow ff5a48')
  },
  // A steering wheel.
  race(k) {
    const r = 0.26, at = i => [r * cos(i / 24 * 2 * PI), r * sin(i / 24 * 2 * PI), 0]
    for (let i = 0; i < 24; i++) k.bar(at(i), at(i + 1), 0.045, i % 6 < 3 ? 'glow ffb52a' : CREAM, 8)
    for (const a of [90, 210, 330]) k.bar([0, 0, 0], [r * cos(a * PI / 180), r * sin(a * PI / 180), 0], 0.03, 'glow ffb52a', 7)
    k.ball(0, 0, 0, 0.085, 'glow ff6a3a', { sides: 12, flat: 0.7 })
  },
  // A drop of paint, with its splashes.
  paint(k) {
    k.lathe(0, -0.3, 0, [[0, 0], [0.13, 0.03], [0.21, 0.13], [0.2, 0.24], [0.11, 0.42], [0.03, 0.58], [0, 0.62]], 'glow ff4f9a', { sides: 18, smooth: true })
    k.ball(0.07, -0.1, 0.16, 0.045, CREAM, { sides: 8 }).ball(-0.07, -0.1, -0.16, 0.045, CREAM, { sides: 8 })
    for (const [i, c] of ['46c8ff', '7fe05a', 'ffc93a'].entries()) { const a = i / 3 * 2 * PI + 0.5; k.ball(0.33 * cos(a), -0.12 + i * 0.12, 0.33 * sin(a), 0.07 - i * 0.008, 'glow ' + c, { sides: 10 }) }
  },
  // A tennis ball, high above the grass.
  fetch(k) {
    k.ball(0, 0.02, 0, 0.27, 'glow d4ee3a', { sides: 22 })
    const on = t => [0.275 * (0.75 * cos(t) + 0.25 * cos(3 * t)), 0.02 + 0.275 * (0.75 * sin(t) - 0.25 * sin(3 * t)), 0.275 * 0.866 * sin(2 * t)]
    for (let i = 0; i < 32; i++) k.bar(on(i / 16 * PI), on((i + 1) / 16 * PI), 0.018, CREAM, 6)
  },
  // A letter with wings.
  mail(k) {
    k.box(0, -0.17, 0, 0.5, 0.34, 0.05, CREAM, { bevel: 0.01 })
    for (const z of [-0.03, 0.03]) { k.bar([-0.24, 0.16, z], [0, -0.02, z], 0.014, 'glow 3f8fe0', 6).bar([0.24, 0.16, z], [0, -0.02, z], 0.014, 'glow 3f8fe0', 6).ball(0, -0.03, z, 0.05, 'glow e2483f', { sides: 10, flat: 0.5 }) }
    for (const s of [-1, 1]) for (const [y, l] of [[0.1, 0.3], [0.01, 0.23], [-0.08, 0.15]]) k.bar([s * 0.27, y, 0], [s * (0.27 + l), y + l * 0.55, 0], 0.032, 'glow 7fb8ff', 7)
  },
  // The red ball, with speed behind it.
  dodge(k) {
    k.ball(0.08, 0, 0, 0.24, 'glow f0483c', { sides: 20 })
    for (const t of [0, 90]) k.within(0.08, 0, 0, t, k => k.lathe(0, -0.02, 0, [[0.238, 0], [0.247, 0.02], [0.238, 0.04]], CREAM, { sides: 28 }), { tip: 90 })
    for (const [y, l] of [[0.13, 0.16], [0, 0.24], [-0.13, 0.16]]) k.bar([-0.22, y, 0], [-0.22 - l, y, 0], 0.022, CREAM, 7)
  }
}
// How high above the floor: over what stands on the table, and before a Huahua's eyes.
const UP = { parkour: 1.58, race: 1.3, paint: 1.3, dodge: 1.22, fetch: 1.3, mail: 1.45 }
const COLOURS = { parkour: [0.16, 0.84, 0.76], race: [1, 0.66, 0.12], paint: [1, 0.30, 0.62], dodge: [1, 0.34, 0.24], fetch: [0.72, 0.95, 0.24], mail: [0.36, 0.66, 1] }

// One wall around, open above, and one disc on the floor. `spot`: turn, height; on the disc x, z and -1.
function light() {
  const at = [], index = []
  for (let i = 0; i <= SIDES; i++) for (const h of [0, 1]) at.push(i / SIDES, h, 0)
  for (let i = 0; i < SIDES; i++) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3)
  const n = at.length / 3; at.push(-1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1); index.push(n, n + 2, n + 1, n, n + 3, n + 2)
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setIndex(index)
  return g
}
const vertexShader = `uniform float wide;out vec3 spot;out float far,along;void main(){
 spot=position;float a=position.x*${(2 * PI).toFixed(5)};
 vec3 p=position.z>.5?vec3(position.x*wide*1.5,.02,position.y*wide*1.5):vec3(cos(a)*wide,.02+position.y*${HIGH.toFixed(2)},sin(a)*wide);
 vec4 v=viewMatrix*modelMatrix*vec4(p,1.);far=-v.z;
 // At its sides one looks along the veil: there it thins out, so that it has no edge.
 along=position.z>.5?1.:abs(dot(normalize((mat3(viewMatrix)*vec3(cos(a),0.,sin(a))).xz),normalize(v.xz)));gl_Position=projectionMatrix*v;}`
const fragmentShader = `uniform vec3 tint;uniform float t;in vec3 spot;in float far,along;out vec4 color;
float dice(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4758.5);}
void main(){
 float a;vec3 c=tint;
 if(spot.z>.5){
  // The floor: a bright edge, and rings on their way out.
  float r=length(spot.xy)*1.5;if(r>1.5)discard;
  float edge=1.-smoothstep(.03,.075,abs(r-1.)),run=fract(r*2.-t*.45);
  a=.42*(1.-smoothstep(.2,1.5,r))+edge+.75*smoothstep(.62,.95,run)*(1.-smoothstep(.95,1.,run))*(1.-smoothstep(1.,1.5,r));
  c=mix(tint,vec3(1.,.98,.9),edge*.55);
 }else{
  float h=spot.y,wave=.75+.25*sin(spot.x*37.7+t*.9)*sin(spot.x*18.85-t*.6);
  a=pow(1.-h,1.5)*.55*wave;
  // Sparks that climb, each at its own pace.
  vec2 g=vec2(spot.x*26.,h*7.);float lane=floor(g.x);g.y-=t*(.45+.5*dice(vec2(lane,3.)));
  vec2 cell=vec2(lane,floor(g.y)),in_=fract(g)-.5;
  float s=step(.62,dice(cell))*(1.-smoothstep(.10,.2,length(in_*vec2(1.05,1.))));
  a=max(a,s*(1.-h)*.95);c=mix(tint,vec3(1.,.98,.86),max(s*.75,.35*(1.-smoothstep(0.,.12,h))));
 }
 a*=smoothstep(.0,.7,along);
 // Right before the eyes it steps aside.
 a*=smoothstep(.15,.8,far)*(1.-smoothstep(${NEAR - 8}.,${NEAR}.,far));
 if(a<.01)discard;color=vec4(c,min(a,1.));}`

export class Lures {
  constructor(valley, signs, uses) {
    const paint = painted(valley, signs), g = light(), shapes = {}
    this.t = { value: 0 }; this.clock = 0
    this.all = uses.filter(u => SIGNS[u.does]).map(({ does, at: [x, y, z] }, i) => {
      // On its stand before the gate there is less room, and the gate is sign enough.
      const low = y < 1.12, group = new Group(), wide = low ? 1.18 : 0.72
      const veil = new Mesh(g, new ShaderMaterial({ glslVersion: GLSL3, ...soft, vertexShader, fragmentShader, uniforms: { t: this.t, wide: { value: wide }, tint: { value: new Vector3(...COLOURS[does]) } } }))
      veil.frustumCulled = false; veil.renderOrder = 11
      group.position.set(x, y, z); group.add(veil)
      const sign = low && new Mesh(shapes[does] ??= made(SIGNS[does]), paint)
      if (sign) group.add(sign)
      group.visible = false; valley.scene.add(group); valley.lowly.push(group)
      return { group, sign, up: UP[does], at: new Vector3(x, y, z), i }
    })
  }
  update(eye, dt) {
    this.t.value = this.clock = (this.clock + dt) % 3600
    for (const { group, sign, up, at, i } of this.all) {
      group.visible = hypot(eye.x - at.x, eye.y - at.y, eye.z - at.z) < NEAR
      if (!group.visible) continue
      if (sign) { sign.position.y = up + 0.05 * sin(this.clock * 1.9 + i); sign.rotation.y = this.clock * 1.1 + i }
      group.updateMatrixWorld(true)
    }
  }
}
