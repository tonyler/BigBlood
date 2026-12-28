import {
  BufferGeometry, BufferAttribute, DataTexture, DepthTexture, DoubleSide, FloatType, GLSL3, Group, InstancedBufferGeometry,
  InstancedInterleavedBuffer, InterleavedBufferAttribute, LessEqualCompare, RGBAFormat, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh,
  NearestFilter, OrthographicCamera, RedFormat, Scene, ShaderMaterial, SphereGeometry, CircleGeometry, BackSide, UnsignedByteType,
  UnsignedIntType, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, SrcAlphaFactor, ZeroFactor, Vector2, Vector3, Vector4, WebGLRenderTarget, DynamicDrawUsage
} from 'three'
import { HALF, PONDS, SIZE, clamp, ground, heights } from '../world/terrain.js'
import { PLAN, chart } from '../world/plan.js'
import { KIND, SHADE } from '../world/plants.js'
import { bends, flex } from '../game/springs.js'
import { SUN } from './paint.js'
import * as glsl from './valley.glsl.js'
import { flower, puff, rock, tube, tuft } from './models.js'
import { leaves, surfaces } from './textures.js'

const FLOATS = 10                      // base 4, shape 4, bend 2
const CELL = KIND.cell
const sunward = new Vector3(...SUN).normalize()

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
    this.n = 0
  }
  clear() { this.n = 0 }
  // `tall`: what is left of its height, after something heavy went over it.
  add(v, i, bx, bz, tall = 1) {
    if (this.n >= this.room) return
    const d = this.data, o = this.n++ * FLOATS
    d[o] = v[i]; d[o + 1] = v[i + 1]; d[o + 2] = v[i + 2]; d[o + 3] = v[i + 3]
    d[o + 4] = v[i + 4]; d[o + 5] = v[i + 5]; d[o + 6] = v[i + 6]; d[o + 7] = v[i + 7]
    d[o + 8] = bx; d[o + 9] = bz
    if (tall < 1) { d[o + 4] *= tall; if (v[i + 6] !== KIND.grass) { const g = ground(v[i], v[i + 2]); d[o + 1] = g + (v[i + 1] - g) * tall } }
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

// position holds [row, blade, 0]; the shader grows the rest.
function ribbons() {
  const p = [], e = []
  for (let blade = 0; blade < 20; blade++) {
    const k = blade * 9
    for (let row = 0; row < 9; row++) p.push(row, blade, 0)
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
function terrain() {
  const n = SIZE, h = (a, b) => heights[clamp(a, 0, n - 1) * n + clamp(b, 0, n - 1)], v = new Vector3(), side = PATCH + 1, patches = []
  const e = new Uint16Array(PATCH * PATCH * 6)
  for (let a = 0, k = 0; a < PATCH; a++) for (let b = 0; b < PATCH; b++) for (const o of [0, 1, side, side, 1, side + 1]) e[k++] = a * side + b + o
  const index = new BufferAttribute(e, 1)
  for (let u = 0; u < n - 1; u += PATCH) for (let w = 0; w < n - 1; w += PATCH) {
    const p = new Float32Array(side * side * 3), up = new Float32Array(side * side * 3)
    for (let c = 0, i = 0; c < side; c++) for (let d = 0; d < side; d++, i += 3) {
      const a = u + c, b = w + d
      p[i] = a - HALF; p[i + 1] = h(a, b); p[i + 2] = b - HALF
      v.set(h(a - 1, b) - h(a + 1, b), 2, h(a, b - 1) - h(a, b + 1)).normalize().toArray(up, i)
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(p, 3))
    g.setAttribute('normal', new BufferAttribute(up, 3))
    g.setIndex(index)
    g.computeBoundingSphere()
    patches.push(g)
  }
  return patches
}

export class Valley {
  constructor(records, shade, quality, dusk = []) {
    this.v = records
    this.quality = quality
    this.springs = new Float32Array(records.length / 2)
    this.flat = new Float32Array(records.length / 8)     // 1 under a car, then it gets up again
    this.heavy = []; this.crushed = []                   // the cars; and what they just drove over
    this.scene = new Scene()
    this.casting = new Scene()
    this.scene.matrixWorldAutoUpdate = this.casting.matrixWorldAutoUpdate = false

    const land = new DataTexture(heights, SIZE, SIZE, RedFormat, FloatType)
    land.minFilter = land.magFilter = NearestFilter
    land.needsUpdate = true
    const soft = new DataTexture(shade, SHADE, SHADE, RedFormat, UnsignedByteType)
    soft.minFilter = LinearMipmapLinearFilter; soft.magFilter = LinearFilter
    soft.generateMipmaps = true
    soft.needsUpdate = true

    const plan = new DataTexture(chart(dusk), PLAN, PLAN, RGBAFormat, UnsignedByteType)
    plan.minFilter = LinearMipmapLinearFilter; plan.magFilter = LinearFilter
    plan.generateMipmaps = true; plan.anisotropy = 4
    plan.needsUpdate = true

    // The sun looks down at the walker's surroundings.
    const size = quality.shadow
    this.sun = new WebGLRenderTarget(size, size, { depthTexture: new DepthTexture(size, size, UnsignedIntType), stencilBuffer: false, generateMipmaps: false })
    Object.assign(this.sun.depthTexture, { compareFunction: LessEqualCompare, minFilter: LinearFilter, magFilter: LinearFilter })
    const r = quality.reach
    this.sunCamera = new OrthographicCamera(-r, r, r, -r, 1, 160)
    this.sunCamera.up.set(0, 1, 0)
    this.sunAt = null

    this.mirror = new WebGLRenderTarget(quality.mirror, quality.mirror * 2 / 3, { stencilBuffer: false, generateMipmaps: false })
    this.uniforms = {
      eye: { value: new Vector3() }, clock: { value: 0 }, cab: { value: new Matrix4() }, cabs: { value: 0 }, mirrored: { value: false }, waterY: { value: 0 }, reflectivity: { value: 0 },
      tracks: { value: Array.from({ length: 6 }, () => new Vector4()) }, viewport: { value: new Vector2(1, 1) },
      land: { value: land }, shade: { value: soft }, plan: { value: plan }, reflection: { value: this.mirror.texture },
      leafMap: { value: leaves(512, quality.sharp) }, surface: { value: surfaces(1024, quality.sharp) },
      sunMap: { value: this.sun.depthTexture }, sunMatrix: { value: new Matrix4() }, sunTexel: { value: 1 / size }
    }
    const paint = (vertexShader, fragmentShader, more = {}) => new ShaderMaterial({
      glslVersion: GLSL3, vertexShader, fragmentShader, uniforms: this.uniforms, side: DoubleSide, ...more,
      defines: { TAPS: quality.taps, NEAR: quality.blades.toFixed(1), ...more.defines }
    })
    const mesh = (g, m, order) => {
      const o = new Mesh(g, m)
      o.frustumCulled = false
      o.renderOrder = order
      this.scene.add(o)
      return o
    }
    const soil = paint(glsl.groundVert, glsl.groundFrag)
    this.land = terrain().map(g => { const o = mesh(g, soil, 2); o.ball = g.boundingSphere; return o })
    this.sky = mesh(new SphereGeometry(1, 24, 16), paint(glsl.skyVert, glsl.skyFrag, { side: BackSide }), 9)
    // The pools and the lake, slightly larger than their banks.
    this.water = new Group()
    for (const p of PONDS) {
      const k = p.k ?? 1, g = new CircleGeometry(1, 64).rotateX(-Math.PI / 2).scale(8.2 * k, 1, 6.45 * k).translate(p.x, p.y + 0.008, p.z)
      const o = new Mesh(g, paint(glsl.groundVert, glsl.waterFrag, { transparent: true, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: ZeroFactor, uniforms: { ...this.uniforms, basin: { value: new Vector3(p.x, p.z, 1 / k) } } }))
      o.frustumCulled = false; o.renderOrder = 3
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
    const crowns = total('crown', 'shrub'), timber = total('trunk', 'limb', 'root', 'log', 'rail', 'post'), rocks = total('rock')
    const puffs = [puff(46, 0.38, [12, 8]), puff(18, 0.56, [10, 6]), puff(9, 0.74, [8, 5])], tubes = [tube(18, 12, true), tube(8, 5, true)]
    const flock = (shape, material, room, order) => {
      const f = new Flock(shape, material, room)
      f.mesh.renderOrder = order
      this.scene.add(f.mesh)
      return f
    }
    this.crowns = [flock(puffs[0], leaf, 1400, 1), flock(puffs[1], leaf, crowns, 1), flock(puffs[2], leaf, crowns, 4)]
    this.timber = [flock(tubes[0], bark, 700, 0), flock(tubes[1], bark, timber, 1)]
    this.rocks = [1, 2, 3].map(seed => flock(rock(seed), stone, rocks, 1))
    this.pebbles = flock(rock(7, 7), stone, rocks, 4)
    this.trinkets = balls.map(b => flock(b, paint(glsl.solidVert, glsl.solidFrag), total('pad', 'petal', 'ear'), 1))
    const blade = paint(glsl.ribbonVert, glsl.ribbonFrag)
    this.corn = flock(strip, blade, total('corn'), 1)
    this.blades = flock(strip, blade, 4000, 1)
    this.tufts = flock(tuft(), paint(glsl.tuftVert, glsl.tuftFrag, edged), 40000, 3)
    this.flowers = flock(flower(), paint(glsl.flowerVert, glsl.flowerFrag), 4000, 1)
    this.flocks = [...this.crowns, ...this.timber, ...this.rocks, this.pebbles, ...this.trinkets, this.corn, this.blades, this.tufts, this.flowers]
    this.lowly = [this.water, this.corn.mesh, this.blades.mesh, this.tufts.mesh, this.flowers.mesh, ...this.trinkets.map(f => f.mesh)]

    const caster = (shape, vert, frag, room) => {
      const f = new Flock(shape, paint(vert, frag, { defines: { CAST: 1 }, colorWrite: false }), room)
      this.casting.add(f.mesh)
      return f
    }
    this.casters = {
      leaf: caster(puff(16, 0.58, [7, 5]), glsl.leafVert, glsl.castLeafFrag, crowns), bark: caster(tubes[1], glsl.barkVert, glsl.castFrag, timber),
      solid: caster(balls[1], glsl.solidVert, glsl.castFrag, total('ear')),
      corn: caster(strip, glsl.ribbonVert, glsl.castFrag, total('corn'))
    }
    // Stones must throw the shadow of their own shape, or they would shade themselves.
    this.boulders = this.rocks.map(f => caster(f.mesh.geometry, glsl.rockVert, glsl.castFrag, rocks))
  }

  // Which flock draws a record, `d` being its squared distance.
  home(kind, d, tint, at) {
    if (kind === KIND.crown || kind === KIND.shrub) return this.crowns[d < 260 ? 0 : d < 2000 ? 1 : 2]
    if (kind === KIND.rock) return d < 1500 ? this.rocks[(at >> 3) % 3] : this.pebbles
    if (kind === KIND.corn) return this.corn
    if (kind === KIND.pad || kind === KIND.petal || kind === KIND.ear) return this.trinkets[d < 50 ? 0 : 1]
    return this.timber[d < 200 ? 0 : 1]
  }

  // Picks what can be seen, bends what is touched and lays the shadows.
  // `feet` is who walks through the grass, when that is not where the eye is.
  // `open` leaves out the grass between the two.
  update(renderer, camera, walker, clock, dt, zoom = 1, feet = walker, open = false) {
    const u = this.uniforms, { v, springs } = this
    const ex = walker.x, ey = walker.eye, ez = walker.z
    u.eye.value.set(ex, ey, ez)
    u.clock.value = clock
    for (let j = 0; j < 6; j++) u.tracks.value[j].fromArray(feet.tracks, j * 4)

    const m = camera.matrixWorld.elements, up = camera.projectionMatrix.elements
    const rx = m[0] * up[0], ry = m[1] * up[0], rz = m[2] * up[0], ux = m[4] * up[5], uy = m[5] * up[5], uz = m[6] * up[5], fx = -m[8], fy = -m[9], fz = -m[10]
    const narrow = Math.min(1, camera.aspect), scale = 2.4 / narrow
    const inView = (x, y, z, pad) => {
      const w = x * fx + y * fy + z * fz + pad, a = x * rx + y * ry + z * rz, b = x * ux + y * uy + z * uz
      return a < w && -a < w && b < w && -b < w
    }
    // The nearest pond in view gets a reflection that fades with distance.
    u.reflectivity.value = 0
    for (const p of PONDS) {
      const k = p.k ?? 1, x = p.x - ex, z = p.z - ez, d = Math.max(0, Math.hypot(x, z) - 7 * (k - 1)) ** 2
      if (d < 729 && ey > p.y && inView(x, p.y - ey, z, 21.6 * k / narrow)) { u.reflectivity.value = clamp((729 - d) / 245, 0, 1); u.waterY.value = p.y }
    }
    const mirrored = u.reflectivity.value > 0, wet = 2 * u.waterY.value - ey, reach = this.quality.grass

    for (const o of this.land) {
      const { center: c, radius } = o.ball
      o.visible = inView(c.x - ex, c.y - ey, c.z - ez, radius * scale) || mirrored && inView(c.x - ex, wet - c.y, c.z - ez, radius * scale)
    }
    for (const f of this.flocks) f.clear()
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
      const end = grass ? v[at + 3] * reach * 1.12 : kind === KIND.limb || (kind >= KIND.pad && kind !== KIND.shrub) ? 44 : 200
      if (d >= end * end) continue
      const pad = (grass ? 1.2 : 4) * scale
      if (!inView(x, v[at + 1] - ey, z, pad) && !(mirrored && !low && inView(x, wet - v[at + 1], z, pad))) continue
      const lean = supple ? clamp(4 - d * 0.25, 0, 1) : 0
      const bx = lean * springs[at / 2], bz = lean * springs[at / 2 + 1], tint = v[at + 7], tall = supple ? 1 - 0.86 * this.flat[at / 8] : 1
      if (!grass) { this.home(kind, d / (zoom * zoom), tint, at).add(v, at, bx, bz, tall); continue }
      this.tufts.add(v, at, bx, bz, tall)
      if (d < this.quality.blades ** 2) this.blades.add(v, at, bx, bz, tall)
      // Blossom along the trail, and a daisy tuft here and there in the meadow.
      if (d < 961 && (tint > 1 || tint * 53 % 1 > 0.955)) this.flowers.add(v, at, bx, bz, tall)
    }
    for (const f of this.flocks) f.send()
    this.castShadows(renderer, ex, ez)
    if (mirrored) {
      u.mirrored.value = true
      const shown = this.lowly.filter(o => o.visible)
      for (const o of shown) o.visible = false
      renderer.setRenderTarget(this.mirror)
      renderer.render(this.scene, camera)
      u.mirrored.value = false
      for (const o of shown) o.visible = true
    }
  }

  // A car presses plants flat and pushes aside what stands next to it. Grass gets up soon, corn hardly.
  press(at, kind, dt) {
    const { v, flat, springs } = this, i = at / 8, woody = kind === KIND.shrub
    let near = false, under = false
    for (const car of this.heavy) {
      const x = v[at] - car.x, z = v[at + 2] - car.z
      if (x * x + z * z > 13 || car.y > ground(v[at], v[at + 2]) + 0.7) continue
      const s = Math.sin(car.yaw), c = Math.cos(car.yaw), side = x * c + z * s, ahead = x * s - z * c, gap = Math.max(Math.abs(side) - 0.92, Math.abs(ahead) - 2.2)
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

  // Trees stand still, so the sun only looks again once the walker has moved on.
  castShadows(renderer, x, z) {
    if (this.sunAt && Math.hypot(x - this.sunAt[0], z - this.sunAt[1]) < 3) return
    this.sunAt = [x, z]
    const { v, sunCamera: cam } = this, texel = 2 * this.quality.reach / this.quality.shadow
    // Move by whole texels, so standing edges do not crawl.
    cam.position.copy(sunward); cam.lookAt(0, 0, 0); cam.updateMatrixWorld()
    const turn = cam.quaternion.clone(), at = new Vector3(x, ground(x, z), z).applyQuaternion(turn.clone().conjugate())
    at.x = Math.round(at.x / texel) * texel; at.y = Math.round(at.y / texel) * texel
    cam.position.copy(at.applyQuaternion(turn)).addScaledVector(sunward, 80)
    cam.quaternion.copy(turn)
    cam.updateMatrixWorld()
    this.uniforms.sunMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse)
    // Only what reaches this patch of light, and small things only close by.
    const e = cam.matrixWorldInverse.elements, box = this.quality.reach + 2.5
    const casters = [...Object.values(this.casters), ...this.boulders]
    for (const f of casters) f.clear()
    for (let i = 0; i < v.length && v[i + 6] !== CELL; i += 8) {
      const k = v[i + 6], dx = v[i] - x, dz = v[i + 2] - z, d = dx * dx + dz * dz
      if (d > 6400 || k === KIND.water || k === KIND.pad || k === KIND.petal || k === KIND.spray || k === KIND.shrubSpray) continue
      const a = e[0] * v[i] + e[4] * v[i + 1] + e[8] * v[i + 2] + e[12], b = e[1] * v[i] + e[5] * v[i + 1] + e[9] * v[i + 2] + e[13]
      if (a > box || -a > box || b > box || -b > box) continue
      const small = k === KIND.ear || k === KIND.root || k === KIND.limb || v[i + 3] < 0.3 && k === KIND.rock
      if (d > (small ? 400 : 6400)) continue
      const c = this.casters
      const caster = k === KIND.crown || k === KIND.shrub ? c.leaf : k === KIND.rock ? this.boulders[(i >> 3) % 3] : k === KIND.corn ? c.corn : k === KIND.ear ? c.solid : c.bark
      caster.add(v, i, 0, 0)
    }
    for (const f of casters) f.send()
    renderer.setRenderTarget(this.sun)
    renderer.render(this.casting, cam)
  }
}
export { sunward }
