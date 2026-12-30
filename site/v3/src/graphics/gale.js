import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, GLSL3, Mesh, NormalBlending, ShaderMaterial, Sphere, Vector3 } from '../../vendor/three.core.js'
import { SUMMIT, gale, gust, sheer } from '../world/mountain.js'

// The wind round the Top of the Top as one sees it: snow that is torn off its top, from far away already,
// and in a gust streaks that fly past whoever stands on the way. Both are a few thin strips that the graphics
// chip moves by itself; the processor only says how strong it blows.
const { hypot, max, min, random } = Math
const FAR = 620, [X, Z, HIGH] = SUMMIT

// `many` strips of two triangles: which corner, and four rolls of the dice for each strip.
function strips(many) {
  const at = [], luck = [], index = [], g = new BufferGeometry()
  for (let i = 0; i < many; i++) {
    const l = [random(), random(), random(), random()], n = i * 4
    for (const [a, b] of [[0, -1], [1, -1], [1, 1], [0, 1]]) { at.push(a, b, 0); luck.push(...l) }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setAttribute('luck', new BufferAttribute(new Float32Array(luck), 4)); g.setIndex(index)
  return g
}
const paint = (uniforms, path, tone = '.86,.93,1.', blending = AdditiveBlending) => new ShaderMaterial({
  glslVersion: GLSL3, side: DoubleSide, transparent: true, depthWrite: false, blending, uniforms: { t: { value: 0 }, much: { value: 0 }, ...uniforms },
  vertexShader: `uniform float t,much;in vec4 luck;out vec2 on;out float thin;${path}
 void main(){float wide,fade;vec3 a,b;spot(a,b,wide,fade);
 vec4 p=modelViewMatrix*vec4(a,1.),q=modelViewMatrix*vec4(b,1.);vec2 way=normalize(q.xy-p.xy+vec2(1e-4,0.));
 // It turns its flat side to whoever looks.
 vec4 at=mix(p,q,position.x);at.xy+=vec2(-way.y,way.x)*position.y*wide;
 on=position.xy;thin=fade;gl_Position=projectionMatrix*at;}`,
  fragmentShader: `uniform float much;in vec2 on;in float thin;out vec4 color;void main(){color=vec4(${tone},(1.-on.y*on.y)*sin(on.x*3.14159)*thin*much);}`
})
// Off the top, outwards and round it, and a little down behind the edge.
const banner = () => paint({}, `
 vec3 fly(float k,float a){float r=5.+58.*k;a+=k*1.1;return vec3(sin(a)*r,1.5+luck.y*7.+5.*sin(k*5.+luck.z*6.)*k-9.*k*k,cos(a)*r);}
 void spot(out vec3 a,out vec3 b,out float wide,out float fade){float k=fract(t*(.22+.12*luck.w)+luck.x),turn=luck.z*6.2832;
 a=fly(k,turn);b=fly(k+.05+.06*luck.w,turn);wide=.1+1.5*k*luck.y;fade=(.5-.38*luck.y)*smoothstep(0.,.08,k)*(1.-smoothstep(.45,1.,k));}`)
// Past the eye, along the wind; a little blue, or one would not see them before the snow.
const streaks = () => paint({ way: { value: new Vector3(1, 0, 0) }, fast: { value: 0 } }, `uniform vec3 way;uniform float fast;
 void spot(out vec3 a,out vec3 b,out float wide,out float fade){vec3 side=vec3(-way.z,0.,way.x);float k=fract(fast+luck.x)-.5;
 vec2 off=vec2((luck.y-.5)*15.,(luck.z-.42)*6.);off*=max(1.,2./max(.01,length(off)));a=way*k*22.+side*off.x+vec3(0.,off.y+.5*sin(k*9.+luck.w*6.),0.);b=a+way*(1.2+2.2*luck.w)+vec3(0.,.12*sin(luck.x*40.),0.);
 wide=.01+.018*luck.w;fade=smoothstep(1.2,3.,length(a))*(1.-smoothstep(9.,13.,length(a)))*.9;}`, '.76,.86,1.', NormalBlending)

export class Gale {
  constructor(valley) {
    this.banner = new Mesh(strips(150), banner()); this.banner.position.set(X, HIGH, Z)
    this.banner.geometry.boundingSphere = new Sphere(new Vector3(), 90)
    this.streaks = new Mesh(strips(130), streaks())
    for (const m of [this.banner, this.streaks]) { m.visible = false; m.renderOrder = 8; valley.scene.add(m) }
    this.streaks.frustumCulled = false
    valley.lowly?.push(this.banner, this.streaks)
    this.much = 0
  }
  // `now` is the clock everybody shares: the gusts come for all at once.
  update(eye, dt, now) {
    const { banner, streaks } = this, x = eye.x - X, z = eye.z - Z, d = hypot(x, z), g = now ? gust(now) : -2
    banner.visible = d < FAR && eye.y > 0
    if (banner.visible) { banner.material.uniforms.t.value = (now || 0) % 3600; banner.material.uniforms.much.value = min(1, (FAR - d) / 150) }
    const want = d > 160 ? 0 : max(gale(eye.x, eye.y, eye.z) * 0.55, sheer(eye.x, eye.z, eye.y) ? g > 0 ? g : g > -1.5 ? 0.35 * (1 + g) : 0 : 0)
    this.much += (want - this.much) * min(1, dt * 4)
    streaks.visible = this.much > 0.02
    if (!streaks.visible) return
    const u = streaks.material.uniforms
    u.much.value = this.much; u.fast.value = (u.fast.value + dt * (0.35 + 1.1 * this.much)) % 1; u.way.value.set(x / (d || 1), 0, z / (d || 1))
    streaks.position.copy(eye); streaks.updateMatrixWorld()
  }
}
