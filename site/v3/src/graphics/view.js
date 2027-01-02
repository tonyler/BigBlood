import { BufferAttribute, BufferGeometry, DepthTexture, Float32BufferAttribute, GLSL3, Group, Matrix3, Mesh, NearestFilter, LinearFilter, OrthographicCamera, PerspectiveCamera, Scene, ShaderMaterial, UnsignedIntType, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget } from '../../vendor/three.module.js'
import { Valley } from './valley.js'
import { Small } from './small.js'
import { Icons } from './icons.js'
import { Discs, Dog } from './dogs.js'
import { Traces } from './traces.js'
import { Built } from './built.js'
import { Works } from './works.js'
import { Folk } from './folk.js'
import { Guests, lie } from './guests.js'
import { Chutes } from './chute.js'
import { Bouncy } from './course.js'
import { Skyward } from './skytown.js'
import { Burrows } from './burrows.js'
import { Doorway } from './heart.js'
import { Gale } from './gale.js'
import { Lures } from './lures.js'
import { Board } from './board.js'
import { Decoys } from './decoys.js'
import { Fish } from './fish.js'
import { Hiding } from './cover.js'
import { Machines } from './machines.js'
import { Arena } from './arena.js'
import { Rally } from './rally.js'
import { smoke } from './karts.js'
import { powder } from './sleds.js'
import { HALF, ground, pool, shore, smooth } from '../world/terrain.js'
import { DOMES } from '../world/air.js'
import { aloft } from '../world/arenas.js'
import { Pace } from './pace.js'
import { Under } from './under.js'
import { cavern, inRealm, onMap } from './cavern.glsl.js'
import { page as sheet } from '../sideways.js'
import { CHOICES, colours } from '../character/looks.js'

// Pen and paper over the finished picture.
const inkFrag = /* glsl */`
uniform sampler2D pigment;
uniform highp sampler2D depthMap;
uniform vec4 lamp;
uniform vec3 lampColour,sight;
uniform vec2 near;
uniform float glass,reach,deep,clock,dim,sunk,salt;
uniform vec3 eye;
uniform mat3 turn;
uniform vec4 dome;
${cavern}
in vec2 at;
out vec4 color;
float depth(vec2 p){return 1.-texture(depthMap,p).r;}
// Where the painted point is, seen from the eye. What the paws hold is squeezed to the
// front of the depth range and has a lens of its own.
vec3 spot(float d){
 bool held=d<.02;
 vec2 range=held?vec2(.02,4.):near;
 float z=range.x*range.y/(range.y-(held?d*50.:d)*(range.y-range.x));
 return vec3((at*2.-1.)*(held?sight.yz:vec2(sight.x*sight.y/sight.z,sight.x))*z,-z);
}
void main(){
 vec2 pixel=1./vec2(textureSize(pigment,0));
 vec2 at=at;
 if(deep>0.)at+=deep*.0035*vec2(sin(at.y*23.+clock*1.7),cos(at.x*19.+clock*1.3));
 vec4 sampleColor=texture(pigment,at);
 vec3 c=sampleColor.rgb;
 float paper=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
 vec2 stroke=pixel*(1.+paper*.33);
 float z=depth(at);
 // A second difference rejects continuous slopes. Fade ink into the distance.
 float x=depth(at+vec2(stroke.x,0))+depth(at-vec2(stroke.x,0))-2.*z;
 float y=depth(at+vec2(0,stroke.y))+depth(at-vec2(0,stroke.y))-2.*z;
 float edge=smoothstep(.095,.38,max(abs(x),abs(y))/(z+.00018));
 float weight=.265+.32*smoothstep(.00024,.0016,z),pen=sampleColor.a;
 // In the caves it is as light as what shines there.
 vec3 lit=vec3(1);
 bool dark=false;
 if(dug>1.5&&1.-z>=1.)lit=vec3(.03,.034,.058);
 if(dug>0.&&1.-z<1.){
  vec3 v=spot(1.-z),p=eye+turn*v;
  if(${inRealm('p.xz')}){
   vec4 t=texture(caves,${onMap('p.xz')});
   if(p.y<t.b){
    dark=true;lit=cavern(p,v,t);
    if(pen>.93){lit=mix(lit,vec3(1),.92);pen=.25;}
   }
  }
 }
 if(lamp.w>0.&&1.-z<1.&&!dark){
  // Light carried in the paw: strongest where the eye looks, gone after a few steps.
  vec3 p=spot(1.-z),d=p-lamp.xyz;
  float far=length(d),aim=smoothstep(.55,.97,-normalize(p).z);
  float glow=lamp.w*(.35+.65*aim)*pow(clamp(1.-far/reach,0.,1.),2.)/(.55+far*.9);
  // Daylight drowns a small flame; shade and, one day, the night let it shine.
  float dim=mix(1.,.1,smoothstep(.12,.62,dot(c,vec3(.3,.55,.15))));
  // The paw right beside the flame only warms up, so its lines and colours stay.
  if(1.-z<.02)glow*=.2;
  c+=(c*lampColour*1.5+lampColour*.05)*glow*dim;
  c=min(c,mix(c,vec3(1.,.95,.82),.5));
 }
 c=mix(c,vec3(.09,.061,.123),pen*weight*edge*(.75+.25*paper));
 c*=lit;
 if(sunk>0.){
  // Under water: far things drown in green, light plays from above. The sea is clearer than the
  // lake, and in it stand great bubbles of air, where nothing drowns.
  vec3 p=turn*spot(1.-z),h=eye+p;
  float far=length(p),dry=0.,skin=0.,thick=mix(.13,.048,salt);
  p/=far;
  if(dome.w>0.){
   vec3 o=eye-dome.xyz;
   float b=dot(o,p),d=b*b-dot(o,o)+dome.w*dome.w;
   if(d>0.){
    d=sqrt(d);
    vec2 t=vec2(-b-d,d-b);
    dry=max(0.,min(far,t.y)-max(0.,t.x));
    // Its skin shimmers, most where one looks along it.
    for(int i=0;i<2;i++)if(t[i]>0.&&t[i]<far){
     vec3 q=eye+p*t[i],n=(q-dome.xyz)/dome.w;
     float run=sin(q.y*1.9+sin(q.x*1.1+clock*.9)*1.4+sin(q.z*1.3-clock*.7)*1.4-clock*1.1);
     skin+=(.05+.85*pow(1.-abs(dot(n,p)),3.)+.16*smoothstep(.80,1.,run))*exp(-max(0.,t.x)*thick);
    }
   }
  }
  float wet=max(0.,far-dry),ray=pow(.5+.5*sin(at.x*14.+at.y*6.+clock*.6+2.*sin(at.x*5.-clock*.4)),5.)*smoothstep(.1,1.,at.y);
  vec3 sea=mix(mix(vec3(.035,.20,.25),vec3(.03,.22,.36),salt),mix(vec3(.16,.50,.52),vec3(.24,.68,.70),salt),clamp(.56+p.y*.75-dim*.12,0.,1.));
  // Light runs over the ground in nets.
  vec2 q=h.xz*1.15+h.y*.35;
  float net=pow(1.-.5*abs(sin(q.x+1.3*sin(q.y*.8+clock*.8))+sin(q.y+1.3*sin(q.x*.7-clock*.7))),7.);
  c+=c*net*.55*salt*exp(-far*.05)*step(h.y,-.4);
  c=mix(c,mix(c*vec3(.68,.84,.90)+vec3(0.,.02,.04),sea,1.-exp(-wet*thick)),max(deep,1.-exp(-wet*.5)))+deep*.07*ray*vec3(.6,1.,.95);
  c=mix(c,vec3(.78,.98,1.),min(.9,skin));
 }
 if(glass>0.){
  // Two round eyepieces that widen as they reach the eyes.
  vec2 v=(at*2.-1.)*vec2(sight.y/sight.z,1.);
  float side=.42*min(1.,sight.y/sight.z*.62),r=length(vec2(abs(v.x)-side,v.y))-.88;
  float rim=smoothstep(-.02,.0,r+.02*(paper-.5));
  c*=1.-.35*smoothstep(-.30,0.,r)*glass;
  c=mix(c,mix(vec3(.16,.12,.17),vec3(.055,.04,.065),smoothstep(0.,.05,r)),rim*smoothstep(0.,.45,glass));
  c*=smoothstep(0.,.5,abs(glass-.32)+.16);
 }
 color=vec4(c+.027*(paper-.5),1);
}`

// The usual lens, to tell how much larger binoculars show things.
const LENS = 1 / Math.tan(0.47)
// NOTHING stands in for a shape when only its paint is wanted, which is made for shapes with these two.
const NOBODY = [], NOTHING = new BufferGeometry()
for (const name of ['position', 'normal']) NOTHING.setAttribute(name, new Float32BufferAttribute([0, 0, 0], 3))

const ABOVE = new Vector3()
export class View {
  constructor(canvas, records, shade, quality, steady, map, village, rides, course, stowing, writer) {
    this.canvas = canvas
    this.quality = quality
    this.steady = steady
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance' })
    this.renderer.info.autoReset = false
    this.renderer.setPixelRatio(1)
    this.camera = new PerspectiveCamera(54, 1, 0.035, 1600)
    this.camera.rotation.order = 'YXZ'
    // Made one after the other, so that the page can show something in between: call each in turn.
    this.parts = [
      () => { this.valley = new Valley(records, shade, quality, map); this.valley.lands.open(this.renderer.getContext()) },
      () => {
        // Whoever plays goes along to where a mini game is: the dogs, what they hold and what they stir up.
        this.live = new Group(); this.valley.scene.add(this.live)
        this.small = new Small(this.live, this.valley)
        this.me = new Dog(this.live, this.valley)
        this.traces = new Traces(this.valley, this.live)
        this.arena = new Arena(this.valley, this.live)
      },
      () => { this.built = village && new Built(this.valley, village, stowing, writer); this.works = village && new Works(this.valley, this.built) },
      () => {
        this.under = village && new Under(this.valley, this.built.paint, village.glows ?? [])
        this.folk = village && new Folk(this.valley.scene, this.valley, village, quality.folk)
        this.guests = new Guests(this.live, this.valley)
        this.rivals = new Guests(this.live, this.valley, [1, 8])      // who drives against the player, see game/race.js: a whole field close ahead, seen for a moment
      },
      () => { this.machines = rides && new Machines(this.valley, this.built.signs, rides); this.rally = this.built && new Rally(this.valley, this.built) },
      () => {
        this.chutes = this.built && new Chutes(this.valley, this.built.signs, this.live)
        this.bouncy = course && new Bouncy(this.valley, this.built.signs, course)
        this.skyward = course && new Skyward(this.valley, this.built.signs, course)
        this.lures = village?.uses && new Lures(this.valley, this.built.signs, village.uses)
        this.decoys = village && new Decoys(this.valley, this.built.signs, this.built.houses)
        this.fish = village && new Fish(this.valley, this.built.signs)
        this.board = village && new Board(this.valley, this.built.houses)
        this.burrows = village && new Burrows(this.valley, this.built.signs)
        this.gale = village && new Gale(this.valley)
        this.doorway = village && new Doorway(this.valley, this.built.signs)
        this.icons = new Icons(this.renderer, this.small)
        this.lens()
      }
    ]
  }
  // What the finished picture is drawn with.
  lens() {
    const { quality } = this
    this.target = new WebGLRenderTarget(4, 4, { samples: quality.samples, stencilBuffer: false, generateMipmaps: false, minFilter: LinearFilter, magFilter: LinearFilter, depthTexture: new DepthTexture(4, 4, UnsignedIntType) })
    this.target.depthTexture.minFilter = this.target.depthTexture.magFilter = NearestFilter
    this.paper = {
      pigment: { value: this.target.texture }, depthMap: { value: this.target.depthTexture }, lamp: { value: new Vector4() }, lampColour: { value: new Vector3() },
      reach: { value: 1 }, sight: { value: new Vector3() }, near: { value: new Vector2(0.035, 1600) }, glass: { value: 0 }, deep: { value: 0 }, clock: { value: 0 }, dim: { value: 0 },
      sunk: { value: 0 }, salt: { value: 0 }, eye: { value: this.camera.position }, turn: { value: new Matrix3() }, dome: { value: new Vector4() },
      caves: this.valley.uniforms.caves, cavelight: this.valley.uniforms.cavelight, dug: this.valley.uniforms.dug, flame: { value: 0 }, beam: { value: new Vector4() }, beamway: { value: new Vector4() }, torches: { value: [0, 1, 2, 3].map(() => new Vector4()) }
    }
    const full = new BufferGeometry()
    full.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
    this.ink = new Scene()
    const page = new Mesh(full, new ShaderMaterial({
      glslVersion: GLSL3, depthTest: false, depthWrite: false, fragmentShader: inkFrag,
      vertexShader: 'out vec2 at;void main(){at=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
      uniforms: this.paper
    }))
    page.frustumCulled = false
    this.ink.add(page)
    this.flat = new OrthographicCamera()
    this.hiding = new Hiding()
    this.ease = 1             // lowered when the computer cannot keep up
    this.pace = this.steady ? null : new Pace(quality.haze ? { step: 1, late: 0.0195 } : {})
    this.valley.woods.load(new URL('../world/woods.bin', import.meta.url)).catch(() => {})     // without them there is only haze
  }

  // Has the graphics chip get every paint ready without anybody waiting for it: the first pictures
  // would otherwise stand still for seconds. `tell` hears how far it is, 0 to 1.
  async prepare(tell, patience = 45000) {
    const { renderer, valley, camera, ink, flat } = this, begun = performance.now(), left = new Set(), seen = new Set(), todo = []
    const parallel = renderer.getContext().getSupportedExtensions()?.includes('KHR_parallel_shader_compile')
    // A paint is made for where it goes: the picture, the sun's, or the page.
    const add = (o, ...to) => { if (o.material && !seen.has(o.material)) { seen.add(o.material); todo.push([o, ...to]) } }
    for (const [scene, lens, target] of [[valley.scene, camera, this.target], [valley.casting, valley.sunCamera, valley.sun], [ink, flat, null], [this.arena.scene, camera, this.target], ...this.burrows ? [[this.burrows.scene, camera, this.target]] : []]) scene.traverse(o => add(o, scene, lens, target))
    // Some of the valley's are only put on once something is in sight.
    // Those of the mini games follow while one already plays, see `later`. Where the chip makes one at a
    // time, that would stop the picture: then they are made here.
    const { paints } = this.arena
    if (parallel) this.rest = [...paints]; else for (const o of paints) add(o, this.arena.scene, camera, this.target)
    for (const paint of valley.paints) add(new Mesh(NOTHING, paint), valley.scene, camera, this.target)
    // Some chips work on many at once, by themselves: they are asked for all and looked in on. With the
    // others one waits for each, so it goes one by one and the page can move in between.
    const take = p => { p.getUniforms(); left.delete(p) }
    let known = 0, rest = performance.now()
    for (const [n, [o, scene, lens, target]] of todo.entries()) {
      renderer.setRenderTarget(target); renderer.compile(o, lens, scene); renderer.setRenderTarget(null)
      for (const p of renderer.info.programs.slice(known)) parallel ? left.add(p) : take(p)
      known = renderer.info.programs.length
      if (performance.now() - rest > 30) { await tell((parallel ? 0.1 : 0.5) * n / todo.length); rest = performance.now() }
    }
    for (const all = left.size; left.size;) {
      const start = performance.now()
      for (const p of left) if (p.isReady() || start - begun > patience) { take(p); if (performance.now() - start > 30) break }
      await tell(0.5 - 0.4 * left.size / all)
    }
    // The chip itself only gets ready for a paint when something is first drawn with it, and then the
    // whole page stands still. So one thing of each is drawn here, unseen, and the page moves in between.
    const gl = renderer.getContext(), auto = renderer.autoClear
    renderer.autoClear = false
    for (const [n, [o, , lens, target]] of todo.entries()) {
      if (o.geometry === NOTHING || this.built && !this.built.stowed.here(o.geometry)) continue
      const { visible, frustumCulled, count, geometry } = o, some = geometry.instanceCount
      Object.assign(o, { visible: true, frustumCulled: false }); if (count === 0) o.count = 1; if (some === 0) geometry.instanceCount = 1
      renderer.setRenderTarget(target); renderer.render(o, lens); renderer.setRenderTarget(null)
      Object.assign(o, { visible, frustumCulled }); if (count === 0) o.count = 0; if (some === 0) geometry.instanceCount = 0
      const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      gl.flush()
      do await tell(0.5 + 0.5 * n / todo.length); while (gl.getSyncParameter(done, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - begun < patience && !gl.isContextLost())
      gl.deleteSync(done)
    }
    renderer.autoClear = auto
  }

  // Gets one more paint ready in the background, a little of it with each picture: first the chip makes
  // it on the side, then something unseen is drawn with it.
  later() {
    const { rest, renderer, camera, target, arena } = this, o = rest[0]
    if (!this.making) {
      const { programs } = renderer.info, known = programs.length
      renderer.setRenderTarget(target); renderer.compile(o, camera, arena.scene); renderer.setRenderTarget(null)
      this.making = { made: programs.slice(known), since: 0 }
      return
    }
    if (this.making.made.some(p => !p.isReady()) || ++this.making.since < 3) return
    for (const p of this.making.made) p.getUniforms()
    const { autoClear } = renderer
    renderer.autoClear = false
    renderer.setRenderTarget(target); renderer.render(o, camera); renderer.setRenderTarget(null)
    renderer.autoClear = autoClear
    this.making = null; rest.shift()
  }

  // Put a look, and perhaps the backpack, on the walker's Huahua, and its coat on the paws the walker sees.
  dress(look, pack = false) {
    this.me.wear(look, pack)
    this.small.wear(colours(this.me.look), CHOICES.marks.options[this.me.look.marks][1].socks, ['hoodie', 'jumper'].includes(this.me.look.top))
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
    this.camera.aspect = w / h
  }

  // `watch` says where the picture is taken from, `doing` how the walker's Huahua moves.
  // `game`: what is played high above the lands, if anything is.
  draw(walker, paws, clock, dt, watch, doing, game = null) {
    const { renderer, camera } = this
    // Some races run through the lands themselves: then the valley stays, with everything of the race in it.
    const wild = !!game?.stage?.way?.wild
    if (game?.stage && !wild) this.arena.enter(game.map, game.stage); else this.arena.leave()
    if (wild) this.rally.enter(game.map, game.stage); else this.rally?.leave()
    const away = !!this.arena.stage
    if (this.rest?.length && dt) this.later()
    if (this.pace) { this.pace.frame(dt); this.ease = this.pace.ease; this.valley.far = this.quality.plants * this.pace.far }
    this.valley.haze.from(watch.eye, this.pace?.clear ?? 1, watch.x, watch.z); this.valley.globe.from(away ? 0 : watch.eye)
    this.resize(sheet.wide, sheet.high)
    // Binoculars bring the view closer; the paws keep their own lens.
    // Tall screens see wider.
    const wide = Math.tan(sheet.wide < sheet.high ? 0.74 : 0.47) / paws.zoom
    camera.fov = Math.atan(wide) * 360 / Math.PI
    camera.updateProjectionMatrix()
    const { lamp, lens, glass } = paws, p = this.paper
    p.lamp.value.set(lamp.at.x, lamp.at.y, lamp.at.z, lamp.strength)
    p.lampColour.value.copy(lamp.colour); p.reach.value = lamp.reach; p.glass.value = glass
    p.sight.value.set(wide, lens.half * lens.aspect, lens.half)
    renderer.info.reset()
    camera.position.set(watch.x, watch.eye, watch.z)
    camera.rotation.set(watch.pitch, -watch.yaw, watch.roll)
    camera.updateMatrixWorld()
    // In the air at the bottom of the sea the eye is dry, but what lies beyond is not.
    const wet = !aloft(watch.eye) && shore(watch.x, watch.z, watch.eye) < 1.25, level = pool(watch.x, watch.z, watch.eye), down = wet ? level - watch.eye : 0, salt = Math.max(Math.abs(watch.x), Math.abs(watch.z)) > HALF && !this.under?.under
    p.deep.value = smooth(down / 0.05); p.clock.value = clock % 1000
    p.sunk.value = wet && level < -50 ? 1 : p.deep.value; p.salt.value = salt ? 1 : 0
    p.dim.value = Math.max(0, salt ? Math.min(0, watch.eye) * -0.16 : down)
    p.turn.value.setFromMatrix4(camera.matrixWorld)
    const dome = DOMES.find(([x, y, z, r]) => Math.hypot(watch.x - x, watch.eye - y, watch.z - z) < r + 90)
    if (dome) p.dome.value.set(...dome); else p.dome.value.w = 0
    // The Huahua first: seen from outside, it holds the things, the rope and the light.
    // Unless it is a chair just now, see decoys.js.
    const { me } = this, seen = watch.shown && !this.sniff?.hides
    if (watch.shown && paws.gone.item && !paws.gone.clock) me.leave(paws)
    const pen = Math.max(1.1, Math.min(this.width, this.height) / 560), { ride } = walker
    if (walker.tumble || walker.dive) lie(me, walker)
    else me.stand(walker.x, walker.foot, walker.z, (ride ? ride.yaw : walker.yaw) + watch.swivel, walker.foot - walker.lift, ride?.lean, walker.borne)
    me.update(dt, doing, pen, camera.position)
    if (!away) this.folk?.update(dt, camera, walker, pen, camera.projectionMatrix.elements[5] / LENS)
    this.guests.update(dt, pen, camera.position, this.traces, camera.projectionMatrix.elements[5] / LENS)
    this.rivals.keep(game?.racers ?? NOBODY); this.rivals.update(dt, pen, camera.position, this.traces, camera.projectionMatrix.elements[5] / LENS)
    if ((away || wild) && game.karts) smoke(this.traces, [...game.karts()], camera.position, dt)
    if (away && game.snow !== undefined) powder(this.traces, game, camera.position, dt)
    this.chutes?.update([walker, ...this.guests.list.keys()], dt, watch.shown ? 0 : 1)
    const others = [...!away && this.folk?.busy || [], ...this.guests.busy, ...this.rivals.busy]
    if (watch.shown) {
      const at = me.flame.clone().applyMatrix4(camera.matrixWorldInverse)
      // Weaker than in one's own eyes: the dog stands right beside it, in the middle of the picture.
      p.lamp.value.set(at.x, at.y, at.z, me.things.includes(me.fire) ? lamp.strength * 0.3 : 0)
    }
    p.flame.value = lamp.strength
    this.shine(walker, others, away)
    this.traces.dog('me', walker, dt); if (wild) { this.machines?.hides(this.traces); this.rally.update(game, camera, clock, dt, this.traces) } else if (!away) this.machines?.update(dt, this.traces, clock); this.traces.update(dt)
    // Who has become a chair has no paws in the picture.
    if (this.sniff?.hides) paws.things = paws.things.filter(t => !t.held)
    this.small.update(camera, watch, paws, this.width, this.height, watch.shown ? me : null, others)
    if (away) {
      me.show(seen)
      // Who was called away from deep in the caves has a sky again.
      this.valley.uniforms.dug.value = 0
      this.arena.update(renderer, camera.position, walker, game, clock, dt)
      this.print(this.arena.scene)
      return
    }
    this.valley.moving(camera.position, dt)
    // In a burrow there is only the burrow, while the land and the houses at its other end get ready.
    if (walker.slip) { this.built?.update(ABOVE.copy(camera.position).setY(camera.position.y + 7), clock); this.under?.update(camera.position, 4 * this.quality.prep); p.sunk.value = p.deep.value = p.dim.value = 0; this.burrows.update(camera.position, dt); this.print(this.burrows.slide(walker.slip, camera.aspect), this.burrows.lens); return }
    this.burrows?.update(camera.position, dt); this.gale?.update(camera.position, dt, walker.now); this.doorway?.update(camera.position, dt, this.heart, this.ages)
    this.under?.update(camera.position, dt ? 4 * this.quality.prep : 60, dt && this.quality.haze ? camera.position.y - ground(camera.position.x, camera.position.z) : 0); this.valley.deep = !!this.under?.deep
    this.built?.update(camera.position, clock, this.under?.under, this.valley.deep, this.under?.peek); this.bouncy?.update(camera.position, dt); this.skyward?.update(camera.position); this.lures?.update(camera.position, dt); this.decoys?.update(this.sniff, this.pie, walker, camera, watch.shown); this.fish?.update(this.fishing, id => this.guests.of(id)?.things[0], watch.shown ? me.things[0] : paws.things.find(t => t.held), watch.shown ? null : paws, camera); this.board?.update(this.quiz, this.night); this.works?.update(camera.position, this.valley.deep)
    this.built?.closer.update(renderer, camera, this.height, dt)
    // The pond shows the walker, whoever's eyes the picture is taken from.
    this.hide(true)
    me.show(!this.sniff?.hides); me.disc.visible = false
    this.folk?.hide(true); this.guests.hide(true)
    this.small.echo(me.things, this.valley.uniforms.waterY.value); this.discs()
    this.valley.update(renderer, camera, watch, clock, dt, paws.zoom, walker, watch.front > 0.5)
    this.hide(false)
    this.folk?.hide(false); this.guests.hide(false)
    this.small.echo([])
    me.show(seen)
    const { globe } = this.valley
    if (globe.k) this.valley.settle()
    const back = globe.k ? globe.look(this.valley.scene, this.valley.inView, 2.4 / Math.min(1, camera.aspect)) : this.hiding.look(camera, this.valley, this.built, this.works, this.machines, this.folk, this.guests, this.skyward)
    this.print(this.valley.scene)
    back()
  }
  // What else shines down there: the lamps of what the walker drives, and the flames others carry.
  shine(walker, others, away) {
    const { beam, beamway, torches } = this.paper, ride = walker.ride?.car, view = this.camera.matrixWorldInverse, v = new Vector3()
    beam.value.w = 0
    if (away || !this.under?.ready) { for (const t of torches.value) t.w = 0; return }
    if (ride) {
      const s = Math.sin(ride.yaw), c = -Math.cos(ride.yaw), nose = (ride.long ?? 1.6) * 0.9, tip = ride.pitch ?? 0
      v.set(ride.x + s * nose, ride.y + 0.9, ride.z + c * nose).applyMatrix4(view); beam.value.set(v.x, v.y, v.z, 1)
      v.set(s * Math.cos(tip), Math.sin(tip) - 0.04, c * Math.cos(tip)).normalize().transformDirection(view); beamway.value.set(v.x, v.y, v.z, 0)
    }
    const near = others.filter(d => d.fire?.visible !== false && d.fire && d.things?.includes(d.fire)).slice(0, 4)
    torches.value.forEach((t, i) => { const d = near[i]; if (d) { v.copy(d.flame).applyMatrix4(view); t.set(v.x, v.y, v.z, 1) } else t.w = 0 })
  }
  // The shadows under the dogs, of those who are in the picture about to be made.
  discs() { for (const o of [this.valley.scene, this.live]) Discs.of(o).fill() }
  print(scene, lens = this.camera) {
    const { renderer } = this
    this.discs()
    renderer.setRenderTarget(this.target)
    renderer.render(scene, lens)
    renderer.setRenderTarget(null)
    renderer.render(this.ink, this.flat)
  }
  // Paws and items stay out of the pond's mirror, as before.
  hide(away) {
    const all = [...this.small.pool, ...this.small.hands, ...this.small.ropes, ...this.small.still.values()].flatMap(t => [t.body, t.ink])
    if (away) { this.hidden = all.filter(m => m.visible); for (const m of this.hidden) m.visible = false }
    else for (const m of this.hidden) m.visible = true
  }
}
