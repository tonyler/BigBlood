import { BufferAttribute, BufferGeometry, DoubleSide, GLSL3, Mesh, PerspectiveCamera, Scene, ShaderMaterial, Sphere, Vector3 } from '../../vendor/three.core.js'
import { Kit } from '../world/kit.js'
import { boulder, dice } from '../world/rock.js'
import { BURROWS, DEEP, EXITS } from '../world/burrows.js'
import { SUMMIT } from '../world/mountain.js'
import { ground, slope } from '../world/terrain.js'
import { lands } from '../world/lands.js'
import { geometry, painted } from './built.js'

// What one sees of the burrows: the nearest hole and the nearest heap where one flies out, a few birds
// that circle where there is a hole, for whoever is lost and looks up, and the way through the dark.
// One mesh each, and the slide has a scene of its own: nothing of the lands is drawn meanwhile.
const { sin, cos, PI, hypot } = Math
const NEAR = 85, CALLS = 330, HUSH = 26  // metres: a hole shows, birds show, and closer than this they have flown off
const LONG = 46, SIDES = 18, FAST = 15   // metres of tunnel in sight, corners of it, and metres a second

// A low rim of dug-out earth round a hole that is black at the bottom. The ground is one skin and cannot be
// cut here, so it all lies over it, and is too low for anybody to notice.
function mouth([rim, dark, stones]) {
  const k = new Kit(), roll = dice(977), B = [16, 8, 0].map(s => parseInt(stones, 16) >> s & 255)
  k.lathe(0, 0, 0, [[1.25, -0.16], [0.95, 0.05], [0.7, 0.14], [0.57, 0.12]], rim, { sides: 13, smooth: true })
  k.lathe(0, 0, 0, [[0.57, 0.12], [0.5, 0.05], [0.42, 0.03]], dark, { sides: 13, smooth: true })
  k.lathe(0, 0, 0, [[0.43, 0.031], [0, 0.03]], 'glow 070405', { sides: 13 })
  for (let i = 0; i < 11; i++) { const a = i / 11 * 2 * PI + roll() * 0.5, r = 0.72 + 0.5 * roll(), s = 0.05 + 0.1 * roll(); boulder(k, r * sin(a), 0.06 + s * 0.2, r * cos(a), s, up => B.map(v => v * (0.75 + 0.25 * up)), i * 37, { solid: false }) }
  return geometry(k)
}
const SOILS = { earth: ['7a5a3c', '2c1c14', '8f8578'], sand: ['d9b27a', '5a3c22', 'cfa468'], ice: ['dfe9f2', '3a4a5c', '8f9aa6'] }

function flock() {
  // Four birds of a body and two wings: which bird, and how far out on the wing a corner lies.
  const at = [], g = new BufferGeometry()
  for (let b = 0; b < 4; b++) for (const s of [-1, 1]) at.push(0, 0.34, b, 0, -0.3, b, s, -0.06, b)
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3))
  g.boundingSphere = new Sphere(new Vector3(0, 2.6, 0), 18)   // all of their circles
  return g
}
const birds = new ShaderMaterial({
  glslVersion: GLSL3, side: DoubleSide, uniforms: { t: { value: 0 } },
  vertexShader: `uniform float t;void main(){float b=position.z,a=t*(.34+.05*b)+b*1.9,r=7.+2.3*b;
 float flap=sin(t*7.+b*2.)*smoothstep(.1,.6,sin(t*.5+b*1.7));
 vec2 p=vec2(position.x*.95,position.y);vec3 c=vec3(sin(a)*r,b*1.7+.6*sin(t*.4+b),cos(a)*r);
 // It flies along the circle and leans into it.
 vec3 go=vec3(cos(a),0.,-sin(a)),out_=vec3(sin(a),.45,cos(a));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(c+go*p.y+out_*p.x+vec3(0.,abs(p.x)*(.25+.55*flap),0.),1.);}`,
  fragmentShader: 'out vec4 color;void main(){color=vec4(.16,.13,.17,1.);}'
})

function pipe() {
  const at = [], index = [], g = new BufferGeometry(), rows = 58
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= SIDES; i++) at.push(i / SIDES, (j / rows) ** 1.6 * LONG - 0.6, 0)
  for (let j = 0; j < rows; j++) for (let i = 0; i < SIDES; i++) { const a = j * (SIDES + 1) + i, b = a + SIDES + 1; index.push(a, a + 1, b, b, a + 1, b + 1) }
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setIndex(index)
  return g
}
const way = `vec2 way(float s){return vec2(sin(s*.13)*2.1+sin(s*.057+1.)*3.4,sin(s*.094+2.)*1.7+sin(s*.21)*.35);}`
const earth = new ShaderMaterial({
  glslVersion: GLSL3, side: DoubleSide, uniforms: { gone: { value: 0 }, light: { value: 0 }, deep: { value: new Vector3() }, pale: { value: new Vector3() } },
  vertexShader: `uniform float gone;out vec3 spot;${way}
 float bump(float a,float s){return .13*sin(a*3.+s*.8)+.09*sin(a*5.-s*1.3)+.05*sin(a*8.+s*2.6);}
 void main(){float d=position.y,s=gone+d,a=position.x*6.283185;
 // Seen along the way: it lies ahead, and bends away further on.
 vec2 c=way(s)-way(gone)-(way(gone+.6)-way(gone))/.6*d;float r=.98+bump(a,s);
 spot=vec3(position.x,s,d);gl_Position=projectionMatrix*viewMatrix*vec4(c.x+r*sin(a),c.y+r*cos(a)*.92+.2,-d,1.);}`,
  fragmentShader: `uniform float light;uniform vec3 deep,pale;in vec3 spot;out vec4 color;
 float dice(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4758.5);}
 float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(dice(i),dice(i+vec2(1,0)),f.x),mix(dice(i+vec2(0,1)),dice(i+vec2(1,1)),f.x),f.y);}
 void main(){float s=spot.y,d=spot.z,a=abs(spot.x*2.-1.);vec2 p=vec2(a*7.,s*1.3);
 // Layers of earth, scraped along by many bellies.
 float n=soft(p)*.6+soft(p*2.7)*.4,line=soft(vec2(a*34.,s*.55));
 vec3 c=mix(deep,pale,smoothstep(.25,.8,n)*.75+.2*line);
 // Roots that cross it, and small stones.
 float root=abs(fract(s*.16+.35*sin(a*5.+floor(s*.16)*3.))-.5);c=mix(c,pale*.45,1.-smoothstep(.0,.022,root));
 vec2 q=vec2(a*9.,s*2.1),cell=floor(q);float r=dice(cell),stone=1.-smoothstep(.16*r+.06,.16*r+.12,length(fract(q)-.5));
 c=mix(c,vec3(.55,.52,.5),stone*step(.72,r)*.8);
 // It is as light as eyes that got used to it can see, and at the end there is day.
 c*=.16+.95*exp(-max(d,0.)*.17);c*=.65+.35*cos(spot.x*6.283185)*-.6+.2;
 float glow=step(.93,dice(cell+7.))*(1.-smoothstep(.05,.3,length(fract(q)-.5)));c+=vec3(.25,.9,.72)*glow*exp(-max(d,0.)*.05);
 float day=light*smoothstep(${LONG}.-34.*light,${LONG}.,d+light*10.);c=mix(c,vec3(1.,.95,.8),clamp(day,0.,1.));
 color=vec4(c,1.);}`
})
const TONES = { earth: [[0.2, 0.12, 0.09], [0.56, 0.38, 0.25]], sand: [[0.42, 0.25, 0.14], [0.86, 0.62, 0.36]], ice: [[0.1, 0.16, 0.26], [0.46, 0.62, 0.78]] }
const soil = (x, z) => hypot(x - SUMMIT[0], z - SUMMIT[1]) < 60 ? 'ice' : lands(x, z).desert > 0.5 ? 'sand' : 'earth'

export class Burrows {
  constructor(valley, signs) {
    const paint = painted(valley, signs)
    this.shapes = Object.fromEntries(Object.entries(SOILS).map(([k, v]) => [k, mouth(v)]))
    this.hole = new Mesh(this.shapes.earth, paint); this.heap = new Mesh(this.shapes.earth, paint); this.birds = new Mesh(flock(), birds)
    // Where one flies out it is a heap with hardly a hole in it.
    this.heap.scale.set(0.8, 2.1, 0.8)
    for (const m of [this.hole, this.heap, this.birds]) { m.visible = false; valley.scene.add(m) }
    valley.lowly?.push(this.hole, this.heap, this.birds)
    this.scene = new Scene(); this.tube = new Mesh(pipe(), earth); this.tube.frustumCulled = false; this.scene.add(this.tube)
    this.lens = new PerspectiveCamera(74, 1, 0.035, 1600)
    this.look = 0; this.clock = 0; this.at = null; this.out = null; this.lean = 0
  }
  // Which are near changes slowly: asked four times a second.
  update(eye, dt) {
    birds.uniforms.t.value = this.clock = (this.clock + dt) % 3600
    if ((this.look -= dt) > 0 && this.at) return
    this.look = 0.25
    const near = list => { let best = 1e9, one = list[0]; for (const o of list) { const d = hypot(o.x - eye.x, o.z - eye.z); if (d < best) { best = d; one = o } } return [one, hypot(best, eye.y - one.y)] }
    const [hole, far] = near(this.holes ??= [...BURROWS, ...DEEP].map(([x, z, , , y], i) => ({ x, z, y: ground(x, z, y), told: i < BURROWS.length }))), [out, off] = near(this.outs ??= EXITS.map(([, x, z, , y]) => ({ x, z, y: ground(x, z, y) })))
    this.hole.visible = far < NEAR; this.heap.visible = off < NEAR; this.birds.visible = hole.told && far > HUSH && far < CALLS
    if (hole !== this.at) { this.at = hole; this.lay(this.hole, hole); this.birds.position.set(hole.x, hole.y + 15, hole.z); this.birds.updateMatrixWorld(true) }
    if (out !== this.out) { this.out = out; this.lay(this.heap, out) }
  }
  lay(mesh, { x, y, z }) {
    const [u, w] = slope(x, z, y)
    mesh.geometry = this.shapes[soil(x, z)]
    mesh.position.set(x, y, z); mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(-u, 1, -w).normalize()); mesh.updateMatrixWorld(true)
  }
  // On the way through: puts the eye where it is and gives what it sees there.
  slide(slip, aspect) {
    const { lens } = this, gone = slip.t * slip.seconds * FAST, bend = s => sin(s * 0.13 + 0.6) * 0.27 + sin(s * 0.057 + 1.3) * 0.19, tone = TONES[soil(...slip.from)]
    earth.uniforms.gone.value = gone; earth.uniforms.light.value = Math.max(0, (slip.t - 0.72) / 0.28) ** 2 * 1.6
    earth.uniforms.deep.value.set(...tone[0]); earth.uniforms.pale.value.set(...tone[1])
    lens.aspect = aspect; lens.position.set(slip.lean * 0.36, -0.42 + 0.13 * slip.lean * slip.lean + 0.02 * sin(gone * 2.3), 0)
    lens.rotation.set(0, 0, bend(gone) - slip.lean * 0.42)
    lens.updateProjectionMatrix(); lens.updateMatrixWorld(true)
    return this.scene
  }
}
