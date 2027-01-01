import {
  Box3, BufferGeometry, BufferAttribute, DataTexture, DepthTexture, DoubleSide, FloatType, Frustum, GLSL3, Group, InstancedBufferGeometry,
  InstancedInterleavedBuffer, InterleavedBufferAttribute, LessEqualCompare, RGBAFormat, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh,
  NearestFilter, OrthographicCamera, Quaternion, RedFormat, Scene, ShaderMaterial, SphereGeometry, CircleGeometry, BackSide, UnsignedByteType,
  RepeatWrapping, UnsignedIntType, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, SrcAlphaFactor, ZeroFactor, Vector2, Vector3, Vector4, WebGLRenderTarget, DynamicDrawUsage
} from '../../vendor/three.core.js'
import { HALF, PONDS, SIZE, TILE, clamp, ground, heights } from '../world/terrain.js'
import { PLAN } from '../world/plan.js'
import { KIND, SHADE } from '../world/plants.js'
import { TURF, brush, flora, turf } from '../world/flora.js'
import { ask } from '../world/gardener.js'
import { BRUSH } from '../world/thickets.js'
import { bends, flex } from '../game/springs.js'
import { SUN, grain } from './paint.js'
import { Haze } from './haze.js'
import { Globe } from './globe.js'
import { Plainer } from './plainer.js'
import * as glsl from './valley.glsl.js'
import { cactus, fan, flower, palm, puff, puffs, rock, tube, tuft } from './models.js'
import { CROPS, STALKS } from './crops.js'
import { Fields } from './fields.js'
import { GREENS as WILD } from './greenery.js'
import { Lands, made } from './lands.js'
import { under } from './cover.js'
import { leaves, once, surfaces } from './textures.js'
import { BIG, FIRST, SQUARES, Woods, squares } from './woods.js'

const GREENS = { ...WILD, ...CROPS }
const FLOATS = 10                      // base 4, shape 4, bend 2
const CELL = KIND.cell
// Squares around one's own, the nearest first.
const rings = n => { const all = []; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) all.push([i, j]); return all.sort((a, b) => Math.hypot(...a) - Math.hypot(...b)) }
const AROUND = rings(8), NEARBY = rings(5), BESIDE = rings(4)
const sunward = new Vector3(...SUN).normalize()
// Whether a plant stands in the line from the eye to the feet.
const between = (v, at, feet, ex, ez, room) => {
  const x = v[at] - ex, z = v[at + 2] - ez, u = feet.x - ex, w = feet.z - ez, t = clamp(1 + ((x - u) * u + (z - w) * w) / (u * u + w * w + 0.01), 0, 1)
  return Math.hypot(x - u * t, z - w * t) < room
}

// A mesh whose instances are written anew each frame.
class Flock {
  constructor(shape, material, room) {
    this.room = room
    this.data = new Float32Array(room * FLOATS)
    const g = new InstancedBufferGeometry()
    g.index = shape.index
    for (const [name, data] of Object.entries(shape.attributes)) if (!['uv', 'base', 'shape', 'bend'].includes(name)) g.setAttribute(name, data)
    this.buffer = new InstancedInterleavedBuffer(this.data, FLOATS, 1)
    this.buffer.setUsage(DynamicDrawUsage)
    g.setAttribute('base', new InterleavedBufferAttribute(this.buffer, 4, 0))
    g.setAttribute('shape', new InterleavedBufferAttribute(this.buffer, 4, 4))
    g.setAttribute('bend', new InterleavedBufferAttribute(this.buffer, 2, 8))
    this.mesh = new Mesh(g, material)
    this.mesh.frustumCulled = false
    this.n = 0; this.turn = 0             // how far what is added is on its way to its plainer shape, below 1
  }
  clear() { this.n = 0 }
  // `tall`: what is left of its height, after something heavy went over it.
  // `full`: far away it shrinks into the ground instead of vanishing at once; what belongs to a tree
  // (`whole`) gets smaller where it is, inside the tree that woods.js shows there.
  add(v, i, bx, bz, tall = 1, full = 1, whole = false) {
    if (this.n >= this.room) return
    const d = this.data, o = this.n++ * FLOATS
    d[o] = v[i]; d[o + 1] = v[i + 1]; d[o + 2] = v[i + 2]; d[o + 3] = v[i + 3]
    d[o + 4] = v[i + 4]; d[o + 5] = v[i + 5]; d[o + 6] = v[i + 6] + this.turn; d[o + 7] = v[i + 7]
    d[o + 8] = bx; d[o + 9] = bz
    if (tall < 1) { d[o + 4] *= tall; if (v[i + 6] !== KIND.grass) { const g = ground(v[i], v[i + 2]); d[o + 1] = g + (v[i + 1] - g) * tall } }
    if (full !== 1 && whole) { d[o + 3] *= full; d[o + 4] *= full; d[o + 5] *= full } else if (full < 1) { const g = ground(v[i], v[i + 2]); d[o + 1] = g + (v[i + 1] - g) * full; d[o + 3] *= full; d[o + 4] *= full; d[o + 5] *= full }
  }
  send() {
    this.mesh.geometry.instanceCount = this.n
    this.mesh.visible = this.n > 0
    if (!this.n) return
    this.buffer.clearUpdateRanges()
    this.buffer.addUpdateRange(0, this.n * FLOATS)
    this.buffer.needsUpdate = true
  }
}

// Kinds that are parts of a tree or stand as one in woods.js.
const WHOLE = new Set([KIND.crown, KIND.bulk, KIND.limb, KIND.vines, KIND.liana, KIND.palm, KIND.bamboo, KIND.kapok, KIND.fig, KIND.willow])
// From where to where, in metres, each shape of a crown turns into the next one of LEAVES.
export const TURNS = [[8, 18], [22, 42], [45, 70]]
const SWELL = 20            // metres in which a tree takes over from its card
// Up to where, in metres, the corn of the fields is drawn stalk by stalk, like that of the valley, and over how many it goes.
const STALKED = [7, 9.5], GOES = 2
// Up to where, in metres, a tree has its whole crown; over the last WANES of them that turns into a few big
// lobes. Those have another outline, so it happens where a tree is small in the picture, and slowly.
export const CROWNED = plants => Math.min(74, 0.6 * plants), WANES = 0.45

// position holds [row, blade, 0]; the shader grows the rest.
// `few`: with half the bends, for a plant further off.
function ribbons(few = false) {
  const p = [], e = []
  for (let blade = 0; blade < 20; blade++) {
    const k = blade * 9
    for (let row = 0; row < 9; row++) p.push(row, blade, 0)
    if (few) { e.push(k, k + 1, k + 4, k + 4, k + 1, k + 5, k + 4, k + 5, k + 8); continue }
    for (let s = 0; s < 6; s += 2) e.push(k + s, k + s + 1, k + s + 2, k + s + 2, k + s + 1, k + s + 3)
    e.push(k + 6, k + 7, k + 8)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
  g.setIndex(e)
  return g
}
// The land comes in squares, so that those out of sight cost nothing.
const PATCH = 50
function blurred(from, n) {
  const row = new Float32Array(n * n), out = new Float32Array(n * n), w = [0.06, 0.24, 0.4, 0.24, 0.06], c = i => clamp(i, 0, n - 1)
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { let s = 0; for (let k = -2; k <= 2; k++) s += w[k + 2] * from[a * n + c(b + k)]; row[a * n + b] = s }
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { let s = 0; for (let k = -2; k <= 2; k++) s += w[k + 2] * row[c(a + k) * n + b]; out[a * n + b] = s }
  return out
}
// The triangles of a square of `n` by `n` metres, one corner a metre, with only every so many corners used
// inside. Its edges keep them all, so squares of any two kinds meet without a gap.
export function woven(n, step) {
  const side = n + 1, e = [], quad = (a, b, c, d) => e.push(a, b, c, c, b, d)
  if (step === 1) { for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) quad(a * side + b, a * side + b + 1, (a + 1) * side + b, (a + 1) * side + b + 1); return e }
  for (let a = step; a < n - step; a += step) for (let b = step; b < n - step; b += step) quad(a * side + b, a * side + b + step, (a + step) * side + b, (a + step) * side + b + step)
  // Between the edge and the wide mesh a strip on each side: `t` runs along it.
  for (const at of [(t, in_) => in_ * side + t, (t, in_) => (n - in_) * side + t, (t, in_) => t * side + in_, (t, in_) => t * side + n - in_]) {
    let i = 0, j = step
    while (i < n || j < n - step) {
      if (i < n && (j >= n - step || i < j + step / 2)) e.push(at(i, 0), at(i + 1, 0), at(j, step)), i++
      else e.push(at(j, step), at(i, 0), at(j + step, step)), j += step
    }
  }
  return e
}
// How wide the mesh of the valley's ground is, and from how many metres on. Triangles smaller than a
// dot cost a graphics chip more than anything else: from high up the whole valley was made of them.
const WEAVE = [1, 2, 5, 10], WIDER = [90, 190, 420]
function terrain() {
  const n = SIZE, h = (a, b) => heights[clamp(a, 0, n - 1) * n + clamp(b, 0, n - 1)], v = new Vector3(), side = PATCH + 1, patches = []
  // Mountains are lit by their shape at large: the light of every single triangle would show as teeth.
  const broad = blurred(heights, n), wide = (a, b) => broad[clamp(a, 0, n - 1) * n + clamp(b, 0, n - 1)]
  const weaves = WEAVE.map(step => new BufferAttribute(new Uint16Array(woven(PATCH, step)), 1))
  for (let u = 0; u < n - 1; u += PATCH) for (let w = 0; w < n - 1; w += PATCH) {
    const p = new Float32Array(side * side * 3), up = new Float32Array(side * side * 3)
    for (let c = 0, i = 0; c < side; c++) for (let d = 0; d < side; d++, i += 3) {
      const a = u + c, b = w + d
      p[i] = a - HALF; p[i + 1] = h(a, b); p[i + 2] = b - HALF
      const x = Math.abs(a - HALF), z = b - HALF, k = clamp((Math.max(x, Math.abs(z)) - 58) / 6, 0, 1) * clamp((Math.max(x - 70, 40 - z, z - 173) + 4) / 6, 0, 1), s = 1 - k
      v.set((h(a - 1, b) - h(a + 1, b)) * s + (wide(a - 1, b) - wide(a + 1, b)) * k, 2, (h(a, b - 1) - h(a, b + 1)) * s + (wide(a, b - 1) - wide(a, b + 1)) * k).normalize().toArray(up, i)
    }
    // What it is made of changes slowly: asked every ten metres.
    const lay = new Uint8Array(side * side * 4), few = PATCH / 10 + 1, some = []
    for (let c = 0; c < few; c++) for (let d = 0; d < few; d++) made(u - HALF + c * 10, w - HALF + d * 10, h(u + c * 10, w + d * 10), some, (c * few + d) * 4)
    for (let c = 0, i = 0; c < side; c++) for (let d = 0; d < side; d++, i += 4) {
      const a = Math.min(few - 2, c / 10 | 0), b = Math.min(few - 2, d / 10 | 0), s = c / 10 - a, t = d / 10 - b, k = (a * few + b) * 4
      for (let e = 0; e < 3; e++) lay[i + e] = (some[k + e] * (1 - t) + some[k + 4 + e] * t) * (1 - s) + (some[k + few * 4 + e] * (1 - t) + some[k + few * 4 + 4 + e] * t) * s
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(p, 3))
    g.setAttribute('normal', new BufferAttribute(up, 3))
    g.setAttribute('lay', new BufferAttribute(lay, 4, true))
    g.setIndex(weaves[0])
    g.computeBoundingSphere()
    // The same corners with fewer triangles. A pool needs its banks as they are.
    const c = PATCH / 2, pool = PONDS.some(q => Math.max(Math.abs(q.x - u + HALF - c), Math.abs(q.z - w + HALF - c)) < c + 9 * (q.k ?? 1))
    g.boundingBox = new Box3().setFromBufferAttribute(g.attributes.position)
    // What of it hides things, see cover.js.
    // Near by every ten metres, further off every twenty-five: there it is a few dots high.
    g.veils = [10, 25].map(wide => under(u - HALF, w - HALF, 1, side, (c, d) => p[(c * side + d) * 3 + 1], wide))
    patches.push(weaves.map((weave, k) => {
      if (!k) return g
      if (pool && k > 1) return null
      const wide = new BufferGeometry()
      for (const name of ['position', 'normal', 'lay']) wide.setAttribute(name, g.attributes[name])
      wide.setIndex(weave); wide.boundingSphere = g.boundingSphere
      return wide
    }))
  }
  return patches
}

export class Valley {
  constructor(records, shade, quality, map) {
    this.v = records
    this.quality = quality
    this.haze = new Haze(quality.haze)
    this.light = quality.close < 1                       // a graphics chip that must be spared, see the end of `home`
    this.plainer = new Plainer(this.light)
    this.ahead = 0; this.was = null                       // see `moving`
    this.shades = []                                      // what throws the shadows of what is built, see built.js
    this.mown = []                                        // the plots near by that somebody has built on, see works.js
    this.solids = []                                      // [mesh, its paint, its paint in the mirror], see built.js
    this.springs = new Float32Array(records.length / 2)
    this.flat = new Float32Array(records.length / 8)     // 1 under a car, then it gets up again
    this.heavy = []; this.crushed = []                   // the cars; and what they just drove over
    this.scene = new Scene()
    this.casting = new Scene()
    this.scene.matrixWorldAutoUpdate = this.casting.matrixWorldAutoUpdate = false

    const land = new DataTexture(heights, SIZE, SIZE, RedFormat, FloatType)
    land.minFilter = land.magFilter = NearestFilter
    once(land).needsUpdate = true
    const soft = new DataTexture(shade, SHADE, SHADE, RedFormat, UnsignedByteType)
    soft.minFilter = LinearMipmapLinearFilter; soft.magFilter = LinearFilter
    soft.generateMipmaps = true
    once(soft).needsUpdate = true

    const plan = new DataTexture(map, PLAN, PLAN, RGBAFormat, UnsignedByteType)
    plan.minFilter = LinearMipmapLinearFilter; plan.magFilter = LinearFilter
    plan.generateMipmaps = true; plan.anisotropy = 4
    once(plan).needsUpdate = true

    const dice = new DataTexture(grain(), 256, 256, RGBAFormat, UnsignedByteType)
    dice.minFilter = dice.magFilter = LinearFilter; dice.wrapS = dice.wrapT = RepeatWrapping
    once(dice).needsUpdate = true

    // The sun looks down at the walker's surroundings.
    const size = quality.shadow
    this.sun = new WebGLRenderTarget(size, size, { depthTexture: new DepthTexture(size, size, UnsignedIntType), stencilBuffer: false, generateMipmaps: false })
    Object.assign(this.sun.depthTexture, { compareFunction: LessEqualCompare, minFilter: LinearFilter, magFilter: LinearFilter })
    const r = quality.reach
    this.sunCamera = new OrthographicCamera(-r, r, r, -r, 1, 160)
    this.sunCamera.up.set(0, 1, 0)
    this.sunAt = null

    // How far out plants are drawn one by one; the view moves it, as far as the computer can keep up.
    this.far = quality.plants
    this.grown = new DataTexture(squares(), SQUARES, SQUARES, RedFormat, UnsignedByteType)
    this.grown.minFilter = this.grown.magFilter = NearestFilter
    this.grown.unpackAlignment = 1; this.grown.needsUpdate = true
    this.growth = new Float32Array(SQUARES * SQUARES)    // the same, 0 to 1, for the squares outside
    this.mirror = new WebGLRenderTarget(quality.mirror || 4, quality.mirror * 2 / 3 || 4, { stencilBuffer: false, generateMipmaps: false })
    this.uniforms = {
      eye: { value: new Vector3() }, clock: { value: 0 }, cab: { value: new Matrix4() }, cabs: { value: 0 }, mirrored: { value: false }, waterY: { value: 0 }, reflectivity: { value: 0 }, murk: { value: 0 }, ball: { value: 0 }, roll: { value: new Vector2() },
      tracks: { value: Array.from({ length: 6 }, () => new Vector4()) }, viewport: { value: new Vector2(1, 1) },
      land: { value: land }, shade: { value: soft }, plan: { value: plan }, grain: { value: dice }, reflection: { value: this.mirror.texture },
      leafMap: { value: leaves(512, quality.sharp) }, surface: { value: surfaces(1024, quality.sharp) },
      feet: { value: new Vector4() }, deep: { value: quality.plants * 0.26 },
      grown: { value: this.grown }, hand: { value: new Vector2(quality.plants, quality.woods) },
      sunMap: { value: this.sun.depthTexture }, sunMatrix: { value: new Matrix4() }, sunTexel: { value: 1 / size },
      caves: { value: null }, cavelight: { value: null }, dug: { value: 0 }          // see under.js
    }
    this.globe = new Globe(this.uniforms.ball); this.globe.eye = this.uniforms.eye.value
    this.paints = []                                      // all there are, for `prepare` in view.js
    const paint = (vertexShader, fragmentShader, more = {}) => {
      const m = new ShaderMaterial({
        glslVersion: GLSL3, vertexShader, fragmentShader, uniforms: this.uniforms, side: DoubleSide, ...more,
        defines: { DICED: 1, TAPS: quality.taps, NEAR: quality.blades.toFixed(1), ...more.defines }
      })
      this.paints.push(m)
      return m
    }
    const mesh = (g, m, order) => {
      const o = new Mesh(g, m)
      o.frustumCulled = false
      o.renderOrder = order
      this.scene.add(o)
      return o
    }
    const soil = paint(glsl.groundVert, glsl.groundFrag)
    this.land = terrain().map(kinds => { const o = mesh(kinds[0], soil, 2); o.kinds = kinds.filter(Boolean); o.ball = kinds[0].boundingSphere; o.weave = 0; return o })
    this.lands = new Lands(this.scene, [paint(glsl.landVert, glsl.landFrag), paint(glsl.landVert, glsl.landFrag, { defines: { DUG: 1 } })], paint(glsl.seaVert, glsl.seaFrag, { transparent: true, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: ZeroFactor }), quality.split)
    this.fields = new Fields(this.lands.group, paint(glsl.fieldVert, glsl.fieldFrag))
    this.sky = mesh(new SphereGeometry(1, 24, 16), paint(glsl.skyVert, glsl.skyFrag, { side: BackSide }), 9)
    // The pools and the lake, slightly larger than their banks.
    this.water = new Group()
    for (const p of PONDS) {
      const k = p.k ?? 1, g = new CircleGeometry(1, 64).rotateX(-Math.PI / 2).scale(8.2 * k, 1, 6.45 * k).translate(p.x, p.y + 0.008, p.z)
      const o = new Mesh(g, paint(glsl.groundVert, glsl.waterFrag, { transparent: true, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: ZeroFactor, uniforms: { ...this.uniforms, basin: { value: new Vector3(p.x, p.z, 1 / k) } } }))
      g.computeBoundingSphere(); o.frustumCulled = false; o.renderOrder = 3
      this.water.add(o)
    }
    this.scene.add(this.water)

    const count = {}
    for (let i = 0; i < records.length; i += 8) count[records[i + 6]] = (count[records[i + 6]] ?? 0) + 1
    const total = (...kinds) => kinds.reduce((n, k) => n + (count[KIND[k]] ?? 0), 0)
    // Leaf edges become multisample coverage; the blend only keeps them out of the ink.
    const edged = { alphaToCoverage: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: ZeroFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: ZeroFactor }
    const leaf = paint(glsl.leafVert, glsl.leafFrag, edged), bark = paint(glsl.barkVert, glsl.barkFrag), stone = paint(glsl.rockVert, glsl.rockFrag)
    const strip = ribbons(), balls = [new SphereGeometry(1, 28, 18), new SphereGeometry(1, 12, 8)]
    // Most detail within reach, plainer shapes far away.
    const crowns = total('crown', 'shrub') + 7000, timber = total('trunk', 'limb', 'root', 'log', 'rail', 'post') + 4000, rocks = total('rock') + 900
    const lumps = puffs(), tubes = [tube(18, 12, true), tube(8, 5, true)]
    const flock = (shape, material, room, order) => {
      const f = new Flock(shape, material, room)
      f.mesh.renderOrder = order
      this.scene.add(f.mesh)
      return f
    }
    this.crowns = lumps.map((shape, k) => flock(shape, leaf, k ? crowns : 2000, k < 2 ? 1 : 4))
    this.timber = [flock(tubes[0], bark, 700, 0), flock(tubes[1], bark, timber, 1)]
    this.rocks = [1, 2, 3].map(seed => flock(rock(seed), stone, rocks, 1))
    this.pebbles = flock(rock(7, 7), stone, rocks, 4)
    this.trinkets = balls.map(b => flock(b, paint(glsl.solidVert, glsl.solidFrag), total('pad', 'petal', 'ear') + 800, 1))
    const blade = paint(glsl.ribbonVert, glsl.ribbonFrag)
    this.corn = flock(strip, blade, total('corn') + 1100, 1)
    this.stalks = flock(ribbons(true), blade, total('corn'), 1)
    this.blades = flock(strip, blade, 4000, 1)
    this.tufts = flock(tuft(), paint(glsl.tuftVert, glsl.tuftFrag, edged), 40000, 3)
    this.flowers = flock(flower(), paint(glsl.flowerVert, glsl.flowerFrag), 4000, 1)
    const plant = paint(glsl.plantVert, glsl.plantFrag), crop = paint(glsl.plantVert, glsl.plantFrag, { defines: { CROP: 1 } })
    this.palms = [flock(palm(true), plant, 160, 1), flock(palm(false), plant, 1400, 1)]
    this.cacti = flock(cactus(), plant, 300, 1)
    this.fans = [flock(fan(true), plant, 240, 1), flock(fan(false), plant, 2000, 1)]
    // What only grows in the woods and the jungle, each fine and plain; and trunks for far away.
    this.greens = {}
    for (const [kind, { build, room, crop: yields }] of Object.entries(GREENS)) this.greens[kind] = room.map((n, k) => flock(build(!k), yields ? crop : plant, n, 1))
    this.poles = flock(tube(5, 1, false), bark, 2500, 1)
    this.woods = new Woods(this.scene, this.uniforms, paint, glsl, edged, records)
    this.flocks = [...Object.values(this.greens).flat(), this.poles, ...this.palms, this.cacti, ...this.fans, ...this.crowns, ...this.timber, ...this.rocks, this.pebbles, ...this.trinkets, this.corn, this.stalks, this.blades, this.tufts, this.flowers]
    this.lowly = [this.lands.group, this.lands.waters, this.water, this.corn.mesh, this.stalks.mesh, this.blades.mesh, this.tufts.mesh, this.flowers.mesh, ...this.trinkets.map(f => f.mesh)]

    const caster = (shape, vert, frag, room, more = {}) => {
      const f = new Flock(shape, paint(vert, frag, { defines: { CAST: 1, ...more }, colorWrite: false }), room)
      this.casting.add(f.mesh)
      return f
    }
    this.casters = {
      leaf: caster(puff(16, 0.58, [7, 5]), glsl.leafVert, glsl.castLeafFrag, crowns), bark: caster(tubes[1], glsl.barkVert, glsl.castFrag, timber),
      solid: caster(balls[1], glsl.solidVert, glsl.castFrag, total('ear')),
      corn: caster(strip, glsl.ribbonVert, glsl.castFrag, total('corn')),
      palm: caster(this.palms[0].mesh.geometry, glsl.plantVert, glsl.castFrag, 160), cactus: caster(this.cacti.mesh.geometry, glsl.plantVert, glsl.castFrag, 60), fan: caster(this.fans[1].mesh.geometry, glsl.plantVert, glsl.castFrag, 300)
    }
    for (const [kind, { shade, crop }] of Object.entries(GREENS)) if (shade) this.casters[kind] = caster(this.greens[kind].at(-1).mesh.geometry, glsl.plantVert, glsl.castFrag, crop ? 900 : 200, crop ? { CROP: 1 } : {})
    // Stones must throw the shadow of their own shape, or they would shade themselves.
    this.boulders = this.rocks.map(f => caster(f.mesh.geometry, glsl.rockVert, glsl.castFrag, rocks))
  }

  // Which flock draws a record, `d` being its squared distance.
  // THE RULE: nothing green changes its shape at once, for in a dense wood something always would, with
  // every step one takes. Crowns grow into their next shape, see LEAVES in models.js; of other plants the
  // finer shape goes dot by dot while the plainer comes: both are drawn for a while, the second is `also`.
  home(kind, d, tint, at) {
    this.also = null
    if (kind === KIND.crown || kind === KIND.shrub || kind === KIND.bulk) return this.leaves(d, kind === KIND.bulk ? 2 : 0)
    const green = this.greens[kind]
    if (green) return green[1] ? this.either(green, d, GREENS[kind].plain) : green[0]
    if (kind === KIND.rock) return d < 1500 ? this.rocks[(at >> 3) % 3] : this.pebbles
    if (kind === KIND.corn) return this.light && d > 196 ? this.stalks : this.corn
    if (kind === KIND.pad || kind === KIND.petal || kind === KIND.ear) return this.trinkets[d < 50 ? 0 : 1]
    if (kind === KIND.palm) return this.either(this.palms, d, 40)
    if (kind === KIND.cactus) return this.cacti
    if (kind === KIND.leafy) return this.either(this.fans, d, 16)
    return this.light && (kind === KIND.trunk && d > 4900 || kind === KIND.limb && d > 1300) ? this.poles : this.timber[d < 200 ? 0 : 1]
  }

  leaves(d, finest) {
    const r = Math.sqrt(d), last = this.light ? 3 : 2
    let k = finest
    while (k < last && r >= TURNS[k][1]) k++
    const flock = this.crowns[k]
    flock.turn = k < last ? 0.999 * clamp((r - TURNS[k][0]) / (TURNS[k][1] - TURNS[k][0]), 0, 1) : 0
    return flock
  }
  either([fine, plain], d, from) {
    const r = Math.sqrt(d), wide = 1 + 0.16 * from, part = (r - from + wide) / (2 * wide)
    if (part <= 0) { fine.turn = 0; return fine }
    if (part >= 1) { plain.turn = 0; return plain }
    fine.turn = 0.01 + 0.48 * part; plain.turn = 0.51 + 0.48 * part
    this.also = plain
    return fine
  }
  // Has it drawn as `home` says.
  plant(d, v, i, bx, bz, tall, full, whole) {
    this.home(v[i + 6], d, v[i + 7], i).add(v, i, bx, bz, tall, full, whole)
    this.also?.add(v, i, bx, bz, tall, full, whole)
  }

  // How far off a stone is still drawn: on phones a small one goes before a big one.
  pebbled(size, far, zoom) { return this.light ? Math.min(far, (18 + size * 130) * zoom) : far }

  // A bed of a field, d being its squared distance. It leans with the ground, see `tilt` in thickets.js.
  // Corn close by is the very corn of the valley: stalk by stalk it takes over from the bed.
  bed(v, at, d, full, ex, ey, ez, feet, inView, scale) {
    const kind = v[at + 6], lean = v.tilt, a = at / 4, u = lean[a], w = lean[a + 1], r = Math.sqrt(d), [from, to] = STALKED
    if (kind !== KIND.maize) { this.plant(d, v, at, u, w, 1, full); return }
    const [flock] = this.greens[kind], part = clamp((r - from) / (to - from), 0, 1)
    if (part > 0) { flock.turn = part < 1 ? 0.51 + 0.48 * part : 0; flock.add(v, at, u, w, 1, full) }
    const much = clamp((to + GOES - r) / GOES, 0, 1)
    if (!much) return
    const turn = v[at + 7] * 47 + v[at], s = Math.sin(turn), c = Math.cos(turn), one = this.stalk ??= new Float32Array(8), k = v[at + 3], f = this.uniforms.feet.value
    for (const [p, q, t] of STALKS) {
      const x = v[at] + (c * p + s * q) * k, z = v[at + 2] + (c * q - s * p) * k, y = v[at + 1] + u * (x - v[at]) + w * (z - v[at + 2])
      if (!inView(x - ex, y + 0.8 - ey, z - ez, 1.1 * scale)) continue
      let bx = 0, bz = 0, tall = much, a = x - f.x, b = z - f.y
      // It leans away from whoever pushes through, and lies down between the eye and the dog.
      const near = Math.hypot(a, b), push = clamp(1.15 - near, 0, 1) * clamp(2.4 - (f.z - y), 0, 1)
      if (push) { bx = a / Math.max(0.1, near) * push * 0.9; bz = b / Math.max(0.1, near) * push * 0.9 }
      if (feet) {
        const g = ex - f.x, h = ez - f.y, e = clamp((a * g + b * h) / (g * g + h * h + 0.01), 0, 1)
        if (e > 0) tall *= clamp((Math.hypot(a - e * g, b - e * h) - 0.62) / 0.5, 0.08, 1)
      }
      one[0] = x; one[1] = y; one[2] = z; one[3] = 1; one[4] = (1.36 + 0.5 * t) * v[at + 4] * tall; one[5] = 1; one[6] = KIND.corn; one[7] = t * 7.3 % 1
      ;(this.light && near > 5 ? this.stalks : this.corn).add(one, 0, bx, bz)
      if (t < 0.55 || tall < 0.95) continue
      // A cob, in the leaves halfway up.
      const e = t * 41
      one[0] = x + 0.07 * Math.sin(e) + bx * 0.2; one[1] = y + (0.66 + 0.2 * t) * v[at + 4]; one[2] = z + 0.07 * Math.cos(e) + bz * 0.2; one[3] = 0.069; one[4] = 0.174; one[5] = 0.069; one[6] = KIND.ear
      this.trinkets[near < 7 ? 0 : 1].add(one, 0, 0, 0)
    }
  }

  // Picks what can be seen, bends what is touched and lays the shadows.
  // `feet` is who walks through the grass, when that is not where the eye is.
  // `open` leaves out the grass between the two.
  // How many metres further than usual to get things ready: what comes near within a good second.
  moving(eye, dt) {
    const { was } = this, gone = was && dt > 0 ? Math.hypot(eye.x - was.x, eye.y - was.y, eye.z - was.z) : 0
    // Whoever is put somewhere else has not gone there.
    const far = gone < 90 ? Math.min(300, gone / Math.max(dt, 1 / 60) * 1.2) : 0
    this.ahead = Math.max(far, this.ahead * Math.exp(-dt * 1.5))
    this.was = { x: eye.x, y: eye.y, z: eye.z }
  }
  update(renderer, camera, walker, clock, dt, zoom = 1, feet = walker, open = false) {
    const u = this.uniforms, { v, springs } = this
    const ex = walker.x, ey = walker.eye, ez = walker.z
    u.eye.value.set(ex, ey, ez)
    u.clock.value = clock
    u.feet.value.set(feet.x, feet.z, feet.foot ?? ey, open ? 1 : 0)
    for (let j = 0; j < 6; j++) u.tracks.value[j].fromArray(feet.tracks, j * 4)

    const m = camera.matrixWorld.elements, up = camera.projectionMatrix.elements
    const rx = m[0] * up[0], ry = m[1] * up[0], rz = m[2] * up[0], ux = m[4] * up[5], uy = m[5] * up[5], uz = m[6] * up[5], fx = -m[8], fy = -m[9], fz = -m[10]
    const narrow = Math.min(1, camera.aspect), scale = 2.4 / narrow
    const { globe } = this, ball = globe.k > 0, inView = this.inView = (x, y, z, pad) => {
      if (ball) [x, y, z] = globe.place(x, y, z)
      const w = x * fx + y * fy + z * fz + pad, a = x * rx + y * ry + z * rz, b = x * ux + y * uy + z * uz
      return a < w && -a < w && b < w && -b < w
    }
    // The nearest pond in view gets a reflection that fades with distance. Whoever carries the post is over the roofs: from there it would be the whole village once more.
    u.reflectivity.value = 0
    if (this.quality.mirror && !this.aloft) for (const p of PONDS) {
      const k = p.k ?? 1, x = p.x - ex, z = p.z - ez, d = Math.max(0, Math.hypot(x, z) - 7 * (k - 1)) ** 2
      if (d < 729 && ey > p.y && inView(x, p.y - ey, z, 21.6 * k / narrow)) { u.reflectivity.value = clamp((729 - d) / 245, 0, 1); u.waterY.value = p.y }
    }
    const mirrored = u.reflectivity.value > 0, wet = 2 * u.waterY.value - ey, reach = this.quality.grass

    const { haze } = this, { prep } = this.quality
    u.murk.value = haze.murk
    if (haze.murk) u.hand.value.y = Math.min(this.quality.woods, haze.reach(55))
    const seen = ball => haze.shows(ball, walker) && (!globe.k || Math.hypot(ball.center.x - ex, ball.center.z - ez) - ball.radius < globe.reach(ball.center.y + ball.radius)) && inView(ball.center.x - ex, ball.center.y - ey, ball.center.z - ez, ball.radius * scale)
    if (this.deep) { this.bury(renderer, ex, ey, ez); return }
    if (this.buried) this.sunAt = null
    this.buried = false
    this.lands.update(ex, ey, ez, seen, haze)
    this.fields.update(seen)
    this.lands.make(dt ? this.lands.busy > 10 ? 3 : 3 * prep : 40)   // bare sky below would be worse than a late frame
    const spare = this.light ? this.quality.close : 1.5
    for (const o of this.land) {
      const { center: c, radius } = o.ball
      const near = Math.max(0, Math.hypot(c.x - ex, c.y - ey, c.z - ez) - radius) / zoom
      o.renderOrder = 2 + Math.min(0.9, 0.0004 * near)
      // A little later back than there, so that nothing flickers at the border.
      while (o.weave < WIDER.length && near > WIDER[o.weave] * spare) o.weave++
      while (o.weave && near < WIDER[o.weave - 1] * spare - 8) o.weave--
      o.geometry = o.kinds[Math.min(o.weave, o.kinds.length - 1)]
      o.visible = this.lands.close(c.x, c.z) && (inView(c.x - ex, c.y - ey, c.z - ez, radius * scale) || mirrored && inView(c.x - ex, wet - c.y, c.z - ez, radius * scale))
    }
    for (const o of this.water.children) o.visible = seen(o.geometry.boundingSphere)
    for (const f of this.flocks) f.clear()
    // High in the air the plants below are far away as well: they are cards sooner, so a plane has time for
    // what it flies up to. It follows slowly, for a cliff's edge comes at once.
    const above = this.light ? Math.max(0, ey - ground(ex, ez) - 18) : 0
    this.above = dt && this.above !== undefined ? this.above + clamp(above - this.above, -40 * dt, 40 * dt) : above
    const far = this.above ? Math.sqrt(Math.max(1, this.far ** 2 - (1.4 * this.above) ** 2)) : this.far
    const whole = d => d < Math.max(0, far - SWELL) ** 2 ? 1 : clamp((far - Math.sqrt(d)) / SWELL, 0.05, 1), sunk = (d, end) => d < end * end * 0.5 ? 1 : clamp((end - Math.sqrt(d)) / (end * 0.29), 0.05, 1)
    u.hand.value.x = far
    this.woods.update(ex, ez, seen, dt ? 2 * prep : 400)
    for (let i = 0; i < v.length;) {
      const x = v[i] - ex, z = v[i + 2] - ez, d = x * x + z * z, kind = v[i + 6]
      if (kind === CELL) {
        i = d > 1369 || !inView(x, ground(v[i], v[i + 2]) - ey, z, 7 * scale) && d > 90 ? v[i + 3] : i + 8
        continue
      }
      const at = i
      i += 8
      const supple = bends(kind)
      if (supple) {
        const a = v[at] - feet.x, b = v[at + 2] - feet.z
        if (open) {
          const t = clamp((a * (ex - feet.x) + b * (ez - feet.z)) / ((ex - feet.x) ** 2 + (ez - feet.z) ** 2 + 0.01), 0, 1)
          if (Math.hypot(a - t * (ex - feet.x), b - t * (ez - feet.z)) < 0.95) continue
        }
        if (!this.press(at, kind, dt) && a * a + b * b < 16) flex(springs, at / 2, kind, a, b, dt, feet.lift)
      }
      if (kind === KIND.water || kind === KIND.spray || kind === KIND.shrubSpray) continue
      const grass = kind === KIND.grass, low = grass || kind === KIND.corn
      const end = grass ? v[at + 3] * reach * 1.12 : kind === KIND.limb || (kind >= KIND.pad && kind !== KIND.shrub) ? 44 : kind === KIND.rock ? this.pebbled(v[at + 3], far, zoom) : far
      if (d >= end * end) continue
      if (supple && this.mown.length && this.floored(v[at], v[at + 2])) continue
      const pad = (grass ? 1.2 : 4) * scale
      if (!inView(x, v[at + 1] - ey, z, pad) && !(mirrored && !low && inView(x, wet - v[at + 1], z, pad))) continue
      const lean = supple ? clamp(4 - d * 0.25, 0, 1) : 0
      const bx = lean * springs[at / 2], bz = lean * springs[at / 2 + 1], tint = v[at + 7], tall = supple ? 1 - 0.86 * this.flat[at / 8] : 1
      if (!grass) {
        const tree = kind === KIND.trunk || v[at + 3] >= BIG && (kind === KIND.crown || kind === KIND.shrub)
        let full = tree ? whole(d) : end === far || kind === KIND.rock ? sunk(d, end) : 1
        // The leaves of a tree far away: every other lump goes and the rest grow into its place.
        if (this.light && kind === KIND.crown) { const k = clamp((Math.sqrt(d) / zoom - 52) / 22, 0, 1); full *= at & 8 ? 1 - k : 1 + 0.24 * k; if (full <= 0) continue }
        this.plant(d / (zoom * zoom), v, at, bx, bz, tall, full, tree || this.light && kind === KIND.crown)
        continue
      }
      this.tufts.add(v, at, bx, bz, tall)
      if (d < this.quality.blades ** 2) this.blades.add(v, at, bx, bz, tall)
      // Blossom along the trail, and a daisy tuft here and there in the meadow.
      if (d < 961 && (tint > 1 || tint * 53 % 1 > 0.955)) this.flowers.add(v, at, bx, bz, tall)
    }
    this.outside(ex, ey, ez, dt, far, inView, scale, zoom, whole, sunk, open ? feet : null)
    for (const f of this.flocks) f.send()
    // From up there nobody can make out a shadow on the ground.
    if (this.above > 40 && this.shaded) this.sunAt = null; else { this.castShadows(renderer, ex, ez); this.shaded = true }
    if (mirrored) {
      u.mirrored.value = true
      const shown = [...this.lowly, ...this.woods.shown].filter(o => o.visible)
      for (const o of shown) o.visible = false
      for (const [o, , both] of this.solids) o.material = both
      renderer.setRenderTarget(this.mirror)
      renderer.render(this.scene, camera)
      for (const [o, one] of this.solids) o.material = one
      u.mirrored.value = false
      for (const o of shown) o.visible = true
    }
  }

  veil(cover) {
    this.lands.veil(cover)
    for (const { visible, ball: { center: c, radius }, kinds: [g] } of this.land) if (visible && g.boundingBox.max.y - g.boundingBox.min.y > 2 && cover.sees(c.x, c.y, c.z, radius) && !cover.within(g.boundingBox)) cover.veil(g.veils[Math.hypot(c.x - cover.ex, c.z - cover.ez) - radius > 60 ? 1 : 0], 1)
  }
  behind(off) {
    this.lands.behind(off); this.woods.behind(off)
    for (const o of this.land) if (o.visible) off.box(o, o.kinds[0].boundingBox)
  }
  settle() { this.woods.settle() }
  // Deep in the caves nothing of the land above is drawn, and nothing of it throws a shadow.
  bury(renderer, ex, ey, ez) {
    const none = () => false
    this.lands.update(ex, ey, ez, none); this.fields.update(none); this.lands.make(1); this.woods.update(ex, ez, none, 1)
    for (const o of [...this.land, ...this.water.children]) o.visible = false
    for (const f of this.flocks) { f.clear(); f.send() }
    if (this.buried) return
    this.buried = true; this.casting.visible = false
    renderer.setRenderTarget(this.sun); renderer.render(this.casting, this.sunCamera)
    this.casting.visible = true
  }

  // What grows in the lands around, square by square. Until a square is planted its trees are the cards of woods.js.
  outside(ex, ey, ez, dt, far, inView, scale, zoom, whole, sunk, feet) {
    const { growth } = this, { floor, max, min, abs, hypot, sqrt } = Math, middle = TILE / 2, split = CROWNED(this.quality.plants) * zoom, half = split * WANES / 2
    if (far < 25 || max(abs(ex), abs(ez)) + far < HALF - 30) return
    const later = []
    let changed = false
    for (const [a, b] of AROUND) {
      const i = floor(ex / TILE) + a, j = floor(ez / TILE) + b
      const x = i * TILE + middle - ex, z = j * TILE + middle - ez, gap = hypot(x, z)
      if (gap > far + 36 || max(abs(x + ex), abs(z + ez)) < HALF - 50) continue
      const spot = (j + FIRST) * SQUARES + i + FIRST, real = i >= -FIRST && j >= -FIRST && i < FIRST && j < FIRST
      const grow = to => { if (real && growth[spot] !== to) { growth[spot] = to; this.grown.image.data[spot] = 255 * clamp(2 * to - 1, 0, 1); changed = true } }
      if (!flora.has(i, j)) {
        grow(0)
        // Someone else plants it, those in view first. Only without such help it has to be done here.
        if (gap > 90 && !inView(x, -ey, z, 60 * scale)) { later.push([i, j]); continue }
        if (ask(i, j)) continue
        if (dt && gap > 60 && performance.now() > (this.until ??= performance.now() + 3 * this.quality.prep)) continue
      }
      const plot = flora(i, j), { v } = plot
      if (growth[spot] < 1 && real) { if (gap < 90) this.sunAt = null; grow(dt ? min(1, growth[spot] + dt / 0.6) : 1) }
      if (gap > 60 && !inView(x, plot.y - ey, z, 52 * scale)) continue
      const young = real ? min(1, 2 * growth[spot]) : 1
      // From above everything is further away than it looks on the map.
      const lift = (y => y * y)(max(0, ey - plot.y - 15))
      for (let at = 0; at < v.length; at += 8) {
        const kind = v[at + 6], x = v[at] - ex, z = v[at + 2] - ez, d = x * x + z * z, deep = d + lift
        if (kind === KIND.tree) {
          const crown = at + 16 + v[at + 4] * 8, next = crown + v[at + 5] * 8, first = at + 8
          at = next - 8
          if (d > far * far || !inView(x, v[first - 7] - ey, z, v[first - 5] * scale)) continue
          // Either its few big lobes or its whole crown; in between the ones grow into the others.
          const size = whole(d) * young, r = sqrt(deep), near = min(1, (split - r) / half), plain = min(1, (r - split) / half + 2)
          if (near <= 0 && v[first + 6] === KIND.trunk) this.poles.add(v, first, 0, 0, 1, size)
          else this.plant(deep / (zoom * zoom), v, first, 0, 0, 1, size, true)
          if (plain > 0) for (let k = first + 8; k < crown; k += 8) this.plant(deep / (zoom * zoom), v, k, 0, 0, 1, size * plain, true)
          if (near > 0) for (let k = crown; k < next; k += 8) {
            const kind = v[k + 6], x = v[k] - ex, z = v[k + 2] - ez, d = x * x + z * z + lift, end = kind === KIND.crown || kind === KIND.willow ? 1e4 : kind === KIND.vines ? 70 : 60
            if (d < end * end && inView(x, v[k + 1] - ey, z, 4.5 * scale)) this.plant(d / (zoom * zoom), v, k, 0, 0, 1, size * near * (end > 1e3 ? 1 : sunk(d, end)), true)
          }
          continue
        }
        const own = WHOLE.has(kind) || kind === KIND.cactus || kind === KIND.trunk && v[at + 4] >= 0.6
        const end = min(far, kind === KIND.limb || kind === KIND.root ? 60 : kind === KIND.log || kind === KIND.trunk && !own ? 90 : kind === KIND.leafy ? 110 : kind === KIND.rock ? this.pebbled(v[at + 3], far, zoom) : GREENS[kind]?.end ?? far)
        if (deep < end * end && inView(x, v[at + 1] - ey, z, 4.5 * scale)) this.plant(deep / (zoom * zoom), v, at, 0, 0, 1, young * (own && end === far ? whole(d) : sunk(deep, end)), own)
      }
    }
    this.until = undefined
    for (const [i, j] of later) ask(i, j)
    if (changed) this.grown.needsUpdate = true
    // The low green: closer still, and only every other plant for small screens.
    const deep = this.quality.plants * 0.26, thin = this.quality.plants < 200, over = performance.now() + 2 * this.quality.prep
    if (ey - max(0, ground(ex, ez)) < deep + 25) for (const [a, b] of BESIDE) {
      const i = floor(ex / BRUSH) + a, j = floor(ez / BRUSH) + b, x = (i + 0.5) * BRUSH - ex, z = (j + 0.5) * BRUSH - ez, gap = hypot(x, z)
      if (gap > deep + 15 || !brush.has(i, j) && gap > 20 && performance.now() > over) continue
      const v = brush(i, j)
      if (!v.length || gap > 20 && !inView(x, v[1] - ey, z, 20 * scale)) continue
      for (let at = 0; at < v.length; at += 8) {
        const kind = v[at + 6], tilled = CROPS[kind]?.crop, x = v[at] - ex, z = v[at + 2] - ez, h = max(0, ey - v[at + 1] - 5) * (tilled ? 2.2 : 1), d = x * x + z * z + h * h, end = min(deep, GREENS[kind]?.end ?? deep)
        if (d >= end * end || !tilled && thin && d > 400 && (at >> 3) % 3 === 0 || !inView(x, v[at + 1] - ey, z, 2 * scale)) continue
        // Every bed of a field counts, or it would have holes; its plants give way one by one.
        if (tilled) { this.bed(v, at, d / (zoom * zoom), clamp((end - sqrt(d)) / 9, 0.05, 1), ex, ey, ez, feet, inView, scale); continue }
        if (feet && between(v, at, feet, ex, ez, 0.75 * v[at + 3]) || this.mown.length && this.floored(v[at], v[at + 2])) continue
        this.plant(d / (zoom * zoom), v, at, 0, 0, 1, clamp((end - Math.sqrt(d)) / 9, 0.05, 1))
      }
    }
    const near = 36, soon = performance.now() + 2.5 * this.quality.prep
    if (ey - max(0, ground(ex, ez)) > 70) return
    for (const [a, b] of NEARBY) {
      const i = floor(ex / TURF) + a, j = floor(ez / TURF) + b
      const x = (i + 0.5) * TURF, z = (j + 0.5) * TURF
      if (max(abs(x), abs(z)) < HALF - 40 || hypot(x - ex, z - ez) > near || !turf.has(i, j) && performance.now() > soon) continue
      const v = turf(i, j)
      if (!v.length || hypot(x - ex, z - ez) > 9 && !inView(x - ex, v[1] - ey, z - ez, 8 * scale)) continue
      for (let at = 0; at < v.length; at += 8) {
        const x = v[at] - ex, z = v[at + 2] - ez, d = x * x + z * z, end = v[at + 3] * this.quality.grass * 1.12, tint = v[at + 7]
        if (d >= end * end || !inView(x, v[at + 1] - ey, z, 1.2 * scale)) continue
        // Seen from behind the dog, nothing stands between.
        if (feet && between(v, at, feet, ex, ez, 0.95) || this.mown.length && this.floored(v[at], v[at + 2])) continue
        this.tufts.add(v, at, 0, 0)
        if (d < this.quality.blades ** 2) this.blades.add(v, at, 0, 0)
        if (d < 961 && tint * 53 % 1 > 0.965) this.flowers.add(v, at, 0, 0)
      }
    }
  }

  // Whether a player's floor lies there: nothing low grows through it.
  floored(x, z) { for (const h of this.mown) if (h.on(x, z)) return true; return false }

  // A car presses plants flat and pushes aside what stands next to it. Grass gets up soon, corn hardly.
  press(at, kind, dt) {
    const { v, flat, springs } = this, i = at / 8, woody = kind === KIND.shrub
    let near = false, under = false
    for (const car of this.heavy) {
      const x = v[at] - car.x, z = v[at + 2] - car.z
      if (x * x + z * z > 13 || car.y > ground(v[at], v[at + 2]) + 0.7) continue
      const s = Math.sin(car.yaw), c = Math.cos(car.yaw), side = x * c + z * s, ahead = x * s - z * c, gap = Math.max(Math.abs(side) - car.half, Math.abs(ahead) - car.long)
      const wide = woody ? 0.75 * v[at + 3] : 0.24, out = Math.max(0.05, gap - wide + 0.12) * (side < 0 ? -1 : 1)
      if (gap < wide) under = true
      else if (gap < wide + 0.7) { near = true; flex(springs, at / 2, kind, c * out, s * out, dt, 0) }
    }
    if (under) {
      if (flat[i] < 0.1 && kind !== KIND.grass && kind !== KIND.ear && this.crushed.length < 6) this.crushed.push([v[at], ground(v[at], v[at + 2]), v[at + 2]])
      flat[i] += (1 - flat[i]) * (1 - Math.exp(-dt * 22))
    } else if (flat[i]) flat[i] = Math.max(0, flat[i] - dt * (woody ? 1.4 : kind === KIND.grass ? 0.35 : 0.03))
    return near || under
  }

  // The sun looks down at a place.
  // `reach`: how far it sees each way.
  // Where the sun has to look to see all of a box, given by two corners.
  sunSees(low, high) {
    const turn = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(sunward, new Vector3(), this.sunCamera.up)), back = turn.clone().conjugate(), box = new Box3()
    for (let i = 0; i < 8; i++) box.expandByPoint(new Vector3(...low.map((v, q) => i >> q & 1 ? high[q] : v)).applyQuaternion(back))
    const { x, y, z } = box.getCenter(new Vector3()).applyQuaternion(turn), size = box.getSize(new Vector3())
    // Its picture fades out towards the edge, see `beyond` in paint.js.
    return { x, y, z, reach: Math.max(size.x, size.y) / 2 / 0.86 }
  }
  sunLooks({ x, y, z, reach = this.quality.reach }) {
    const { sunCamera: cam } = this, texel = 2 * reach / this.quality.shadow
    if (cam.top !== reach) { cam.left = cam.bottom = -reach; cam.right = cam.top = reach; cam.updateProjectionMatrix() }
    // Move by whole texels, so standing edges do not crawl.
    cam.position.copy(sunward); cam.lookAt(0, 0, 0); cam.updateMatrixWorld()
    const turn = cam.quaternion.clone(), at = new Vector3(x, y, z).applyQuaternion(turn.clone().conjugate())
    at.x = Math.round(at.x / texel) * texel; at.y = Math.round(at.y / texel) * texel
    cam.position.copy(at.applyQuaternion(turn)).addScaledVector(sunward, 80)
    cam.quaternion.copy(turn)
    cam.updateMatrixWorld()
    this.uniforms.sunMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse)
  }

  // Trees stand still, so the sun only looks again once the walker has moved on.
  castShadows(renderer, x, z) {
    if (this.sunAt && Math.hypot(x - this.sunAt[0], z - this.sunAt[1]) < (this.light ? 4.5 : 3)) return
    this.sunAt = [x, z]
    const { v, sunCamera: cam } = this
    this.sunLooks({ x, y: ground(x, z), z })
    // Only what reaches this patch of light, and small things only close by.
    const e = cam.matrixWorldInverse.elements, box = this.quality.reach + 2.5
    const casters = [...Object.values(this.casters), ...this.boulders]
    for (const f of casters) f.clear()
    const c = this.casters
    const cast = (v, i, u = 0, w = 0) => {
      const k = v[i + 6], dx = v[i] - x, dz = v[i + 2] - z, d = dx * dx + dz * dz
      if (d > 6400 || k === KIND.water || k === KIND.pad || k === KIND.petal || k === KIND.spray || k === KIND.shrubSpray || k === KIND.tree || GREENS[k] && !GREENS[k].shade) return
      const a = e[0] * v[i] + e[4] * v[i + 1] + e[8] * v[i + 2] + e[12], b = e[1] * v[i] + e[5] * v[i + 1] + e[9] * v[i + 2] + e[13]
      if (a > box || -a > box || b > box || -b > box) return
      const small = k === KIND.ear || k === KIND.root || k === KIND.limb || v[i + 3] < 0.3 && k === KIND.rock
      if (d > (small ? 400 : 6400)) return
      const caster = c[k] ?? (k === KIND.crown || k === KIND.shrub || k === KIND.bulk ? c.leaf : k === KIND.rock ? this.boulders[(i >> 3) % 3] : k === KIND.corn ? c.corn : k === KIND.ear ? c.solid : k === KIND.palm ? c.palm : k === KIND.cactus ? c.cactus : k === KIND.leafy ? c.fan : c.bark)
      caster.add(v, i, u, w)
    }
    for (let i = 0; i < v.length && v[i + 6] !== CELL; i += 8) cast(v, i)
    if (Math.max(Math.abs(x), Math.abs(z)) > HALF - 80) for (let i = Math.floor((x - 60) / TILE); i <= Math.floor((x + 60) / TILE); i++) for (let j = Math.floor((z - 60) / TILE); j <= Math.floor((z + 60) / TILE); j++) {
      if (!flora.has(i, j) && ask(i, j)) continue            // looked at again when it has been planted
      const plants = flora(i, j).v
      // The few big lobes of a tree do for its shadow, a little smaller than its crown.
      for (let at = 0, skip = 0, over = 0; at < plants.length; at += 8) {
        if (at === skip) { at = over; if (at >= plants.length) break }
        if (plants[at + 6] === KIND.tree) { skip = at + 16 + plants[at + 4] * 8; over = skip + plants[at + 5] * 8 } else cast(plants, at)
      }
    }
    // Of the fields only what is tall.
    if (Math.max(Math.abs(x), Math.abs(z)) > HALF - 40) for (let i = Math.floor((x - box) / BRUSH); i <= Math.floor((x + box) / BRUSH); i++) for (let j = Math.floor((z - box) / BRUSH); j <= Math.floor((z + box) / BRUSH); j++) {
      if (!brush.has(i, j)) continue
      const v = brush(i, j), lean = v.tilt
      if (lean) for (let at = 0; at < v.length && at / 4 < lean.length; at += 8) if (CROPS[v[at + 6]]?.shade) cast(v, at, lean[at / 4], lean[at / 4 + 1])
    }
    for (const f of casters) f.send()
    // Of what is built only that whose box reaches it: the street of the village is one shape, and the ball
    // around it covers half of the lands.
    const light = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), off = this.shades.filter(m => m.visible && !light.intersectsBox(m.geometry.boundingBox))
    for (const m of off) m.visible = false
    renderer.setRenderTarget(this.sun)
    renderer.render(this.casting, cam)
    for (const m of off) m.visible = true
  }
}
export { sunward }
