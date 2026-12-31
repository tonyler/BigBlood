import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, GLSL3, Mesh, OneFactor, ShaderMaterial, SrcAlphaFactor, ZeroFactor } from '../../vendor/three.core.js'

// The light of the spots over a stage, where it hangs in the air and where it falls: one shape for all of them.
// It only ever brightens what is behind it, and leaves the ink alone.
const ROUND = 28
const vert = /* glsl */`
in vec3 out_;
in float along;
out vec3 world,side;
out float far;
void main(){world=position;side=out_;far=along;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`
const frag = /* glsl */`
uniform vec3 eye;
uniform float clock;
in vec3 world,side;
in float far;
out vec4 color;
void main(){
 // In the air: strongest at the lamp, soft towards the rim. On the floor (from 2 on): a round patch.
 float a;
 if(far<1.5){
  // Only its far wall counts: so it is as bright for whoever stands in it.
  if(dot(eye-world,side)>0.)discard;
  float rim=smoothstep(0.,.9,abs(dot(normalize(eye-world),normalize(side))));
  float dust=.92+.08*sin(world.x*7.+world.y*5.-clock*.5)*sin(world.z*6.+world.y*3.+clock*.4);
  a=.30*rim*rim*mix(1.,.22,smoothstep(0.,1.,far))*dust;
 }else a=.34*(1.-smoothstep(2.72,3.,far));
 color=vec4(1.,.90,.68,a);
}`
// `spots`: from where to where, in the land, and how wide each is up at the lamp and down on the floor.
export function beams(spots, { eye, clock }) {
  const at = [], out = [], along = [], index = []
  const add = (p, n, f) => { at.push(...p); out.push(...n); along.push(f); return along.length - 1 }
  for (const { from, to, top, low } of spots) {
    const long = Math.hypot(...to.map((v, i) => v - from[i])), [dx, , dz] = to.map((v, i) => (v - from[i]) / long)
    const middle = add([to[0], to[1] + 0.012, to[2]], [0, 1, 0], 2)
    for (let i = 0; i <= ROUND; i++) {
      const t = i / ROUND * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), n = [c, -(c * dx + s * dz) * 0.4, s]
      // Every ring lies flat, like the patch it ends in.
      const a = add([from[0] + c * top, from[1], from[2] + s * top], n, 0), b = add([to[0] + c * low, to[1] + 0.012, to[2] + s * low], n, 1), rim = add([to[0] + c * low, to[1] + 0.012, to[2] + s * low], [0, 1, 0], 3)
      if (i) index.push(a - 3, a, b, a - 3, b, b - 3, middle, rim - 3, rim)
    }
  }
  const g = new BufferGeometry()
  for (const [name, list, size] of [['position', at, 3], ['out_', out, 3], ['along', along, 1]]) g.setAttribute(name, new BufferAttribute(new Float32Array(list), size))
  g.setIndex(index); g.computeBoundingSphere()
  const mesh = new Mesh(g, new ShaderMaterial({
    glslVersion: GLSL3, vertexShader: vert, fragmentShader: frag, uniforms: { eye, clock }, side: DoubleSide, transparent: true, depthWrite: false,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: SrcAlphaFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor
  }))
  mesh.matrixAutoUpdate = false; mesh.renderOrder = 11
  return mesh
}
