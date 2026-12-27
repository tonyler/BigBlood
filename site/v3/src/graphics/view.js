import { BufferAttribute, BufferGeometry, DepthTexture, GLSL3, Mesh, NearestFilter, LinearFilter, OrthographicCamera, PerspectiveCamera, Scene, ShaderMaterial, UnsignedIntType, WebGLRenderer, WebGLRenderTarget } from 'three'
import { Valley } from './valley.js'
import { Small } from './small.js'

// Pen and paper over the finished picture.
const inkFrag = /* glsl */`
uniform sampler2D pigment;
uniform highp sampler2D depthMap;
in vec2 at;
out vec4 color;
float depth(vec2 p){return 1.-texture(depthMap,p).r;}
void main(){
 vec2 pixel=1./vec2(textureSize(pigment,0));
 vec4 sampleColor=texture(pigment,at);
 vec3 c=sampleColor.rgb;
 float paper=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
 vec2 stroke=pixel*(1.+paper*.33);
 float z=depth(at);
 // A second difference rejects continuous slopes. Fade ink into the distance.
 float x=depth(at+vec2(stroke.x,0))+depth(at-vec2(stroke.x,0))-2.*z;
 float y=depth(at+vec2(0,stroke.y))+depth(at-vec2(0,stroke.y))-2.*z;
 float edge=smoothstep(.095,.38,max(abs(x),abs(y))/(z+.00018));
 float weight=.265+.32*smoothstep(.00024,.0016,z);
 c=mix(c,vec3(.09,.061,.123),sampleColor.a*weight*edge*(.75+.25*paper));
 color=vec4(c+.027*(paper-.5),1);
}`

export const QUALITY = {
  high: { shadow: 2048, reach: 42, taps: 7, mirror: 768, samples: 4, pixels: 3.6e6, least: 1.25, sharp: 8, blades: 9, grass: 1.25 },
  low: { shadow: 1024, reach: 30, taps: 4, mirror: 480, samples: 2, pixels: 1.1e6, least: 1, sharp: 2, blades: 6.5, grass: 0.95 }
}

export class View {
  constructor(canvas, records, shade, quality, steady) {
    this.canvas = canvas
    this.quality = quality
    this.steady = steady
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance' })
    this.renderer.info.autoReset = false
    this.renderer.setPixelRatio(1)
    this.camera = new PerspectiveCamera(54, 1, 0.035, 360)
    this.camera.rotation.order = 'YXZ'
    this.valley = new Valley(records, shade, quality)
    this.small = new Small(this.valley.scene, this.valley)
    this.target = new WebGLRenderTarget(4, 4, { samples: quality.samples, stencilBuffer: false, generateMipmaps: false, minFilter: LinearFilter, magFilter: LinearFilter, depthTexture: new DepthTexture(4, 4, UnsignedIntType) })
    this.target.depthTexture.minFilter = this.target.depthTexture.magFilter = NearestFilter
    const full = new BufferGeometry()
    full.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
    this.ink = new Scene()
    const page = new Mesh(full, new ShaderMaterial({
      glslVersion: GLSL3, depthTest: false, depthWrite: false, fragmentShader: inkFrag,
      vertexShader: 'out vec2 at;void main(){at=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
      uniforms: { pigment: { value: this.target.texture }, depthMap: { value: this.target.depthTexture } }
    }))
    page.frustumCulled = false
    this.ink.add(page)
    this.flat = new OrthographicCamera()
    this.ease = 1             // lowered when the computer cannot keep up
    this.slow = 0
  }

  resize(w, h) {
    const q = this.quality
    const scale = Math.min(Math.max(devicePixelRatio, q.least), Math.sqrt(q.pixels / (w * h))) * this.ease
    const pw = Math.max(2, Math.round(w * scale)), ph = Math.max(2, Math.round(h * scale))
    if (this.width === pw && this.height === ph) return
    this.width = pw; this.height = ph
    this.renderer.setSize(pw, ph, false)
    this.target.setSize(pw, ph)
    this.valley.uniforms.viewport.value.set(pw, ph)
    // Tall screens see wider.
    this.camera.aspect = w / h
    this.camera.fov = (w < h ? 1.48 : 0.94) * 180 / Math.PI
    this.camera.updateProjectionMatrix()
  }

  // Trade sharpness for smoothness when frames keep arriving late.
  pace(dt) {
    if (this.steady || dt > 0.4) return
    this.slow = dt > 0.026 ? this.slow + 1 : Math.max(0, this.slow - 2)
    if (this.slow > 45 && this.ease > 0.5) { this.ease *= 0.82; this.slow = 0 }
  }

  draw(walker, paws, clock, dt) {
    const { renderer, camera } = this
    this.pace(dt)
    this.resize(innerWidth, innerHeight)
    renderer.info.reset()
    camera.position.set(walker.x, walker.eye, walker.z)
    camera.rotation.set(walker.pitch, -walker.yaw, 0)
    camera.updateMatrixWorld()
    this.small.update(camera, walker, paws, this.width, this.height)
    this.hide(true)
    this.valley.update(renderer, camera, walker, clock, dt)
    this.hide(false)
    renderer.setRenderTarget(this.target)
    renderer.render(this.valley.scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(this.ink, this.flat)
  }
  // Paws and items stay out of the pond's mirror, as before.
  hide(away) {
    const all = [...this.small.pool, ...this.small.hands].flatMap(t => [t.body, t.ink])
    if (away) { this.hidden = all.filter(m => m.visible); for (const m of this.hidden) m.visible = false }
    else for (const m of this.hidden) m.visible = true
  }
}
