import {
  BufferGeometry, BufferAttribute, DataTexture, DepthTexture, DoubleSide, FloatType, GLSL3, Group, InstancedBufferGeometry,
  InstancedInterleavedBuffer, InterleavedBufferAttribute, LessEqualCompare, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh,
  NearestFilter, OrthographicCamera, RedFormat, Scene, ShaderMaterial, SphereGeometry, CircleGeometry, BackSide, UnsignedByteType,
  UnsignedIntType, Vector2, Vector3, Vector4, WebGLRenderTarget, DynamicDrawUsage
} from 'three'
import { HALF, POOLS, SIZE, clamp, ground, heights } from '../world/terrain.js'
import { KIND, SHADE } from '../world/plants.js'
import { bends, flex } from '../game/springs.js'
import { SUN } from './paint.js'
import * as glsl from './valley.glsl.js'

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
    g.setAttribute('position', shape.attributes.position)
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
  add(v, i, bx, bz) {
    if (this.n >= this.room) return
    const d = this.data, o = this.n++ * FLOATS
    d[o] = v[i]; d[o + 1] = v[i + 1]; d[o + 2] = v[i + 2]; d[o + 3] = v[i + 3]
    d[o + 4] = v[i + 4]; d[o + 5] = v[i + 5]; d[o + 6] = v[i + 6]; d[o + 7] = v[i + 7]
    d[o + 8] = bx; d[o + 9] = bz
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
function terrain() {
  const n = SIZE, p = new Float32Array(n * n * 3), up = new Float32Array(n * n * 3), e = new Uint32Array((n - 1) * (n - 1) * 6)
  const h = (a, b) => heights[clamp(a, 0, n - 1) * n + clamp(b, 0, n - 1)], v = new Vector3()
  let k = 0
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
    const i = (a * n + b) * 3
    p[i] = a - HALF; p[i + 1] = h(a, b); p[i + 2] = b - HALF
    v.set(h(a - 1, b) - h(a + 1, b), 2, h(a, b - 1) - h(a, b + 1)).normalize().toArray(up, i)
    if (a === n - 1 || b === n - 1) continue
    const j = a * n + b
    for (const o of [0, 1, n, n, 1, n + 1]) e[k++] = j + o
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(p, 3))
  g.setAttribute('normal', new BufferAttribute(up, 3))
  g.setIndex(new BufferAttribute(e, 1))
  return g
}

export class Valley {
  constructor(records, shade, quality) {
    this.v = records
    this.quality = quality
    this.springs = new Float32Array(records.length / 2)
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
      eye: { value: new Vector3() }, clock: { value: 0 }, mirrored: { value: false }, waterY: { value: 0 }, reflectivity: { value: 0 },
      tracks: { value: Array.from({ length: 6 }, () => new Vector4()) }, viewport: { value: new Vector2(1, 1) },
      land: { value: land }, shade: { value: soft }, reflection: { value: this.mirror.texture },
      sunMap: { value: this.sun.depthTexture }, sunMatrix: { value: new Matrix4() }, sunTexel: { value: 1 / size }
    }
    const paint = (vertexShader, fragmentShader, more = {}) => new ShaderMaterial({
      glslVersion: GLSL3, vertexShader, fragmentShader, uniforms: this.uniforms, side: DoubleSide, ...more,
      defines: { TAPS: quality.taps, ...more.defines }
    })
    const mesh = (g, m, order) => {
      const o = new Mesh(g, m)
      o.frustumCulled = false
      o.renderOrder = order
      this.scene.add(o)
      return o
    }
    this.land = mesh(terrain(), paint(glsl.groundVert, glsl.groundFrag), 2)
    this.sky = mesh(new SphereGeometry(1, 24, 16), paint(glsl.skyVert, glsl.skyFrag, { side: BackSide }), 9)
    // Two pools, slightly larger than their banks.
    this.water = new Group()
    for (const p of POOLS) {
      const g = new CircleGeometry(1, 64).rotateX(-Math.PI / 2).scale(8.2, 1, 6.45).translate(p.x, p.y + 0.008, p.z)
      const o = new Mesh(g, paint(glsl.groundVert, glsl.waterFrag))
      o.frustumCulled = false; o.renderOrder = 3
      this.water.add(o)
    }
    this.scene.add(this.water)

    let solids = 0, ribbon = 0
    for (let i = 0; i < records.length; i += 8) {
      const k = records[i + 6]
      if (k === KIND.corn || k === KIND.spray || k === KIND.shrubSpray) ribbon++
      else if (k !== KIND.grass && k !== CELL) solids++
    }
    const solid = paint(glsl.solidVert, glsl.solidFrag), blades = paint(glsl.ribbonVert, glsl.ribbonFrag), strip = ribbons()
    // Rounder up close, plainer far away. Rocks keep the coarser ball: its big faces are their look.
    const balls = [new SphereGeometry(1, 30, 20), new SphereGeometry(1, 16, 11), new SphereGeometry(1, 10, 7)]
    this.near = new Flock(balls[0], solid, 900)
    this.mid = new Flock(balls[1], solid, solids)
    this.far = new Flock(balls[2], solid, solids)
    this.leaves = new Flock(strip, blades, ribbon)
    this.grass = new Flock(strip, blades, quality.tufts)
    this.near.mesh.renderOrder = 0; this.mid.mesh.renderOrder = 1; this.far.mesh.renderOrder = 4
    this.leaves.mesh.renderOrder = 1; this.grass.mesh.renderOrder = 1
    this.flocks = [this.near, this.mid, this.far, this.leaves, this.grass]
    for (const f of this.flocks) this.scene.add(f.mesh)

    const cast = { defines: { CAST: 1 }, colorWrite: false }
    this.castSolid = new Flock(balls[2], paint(glsl.solidVert, glsl.castFrag, cast), solids)
    this.castLeaves = new Flock(strip, paint(glsl.ribbonVert, glsl.castFrag, cast), ribbon)
    this.casting.add(this.castSolid.mesh, this.castLeaves.mesh)
  }

  // Picks what can be seen, bends what is touched and lays the shadows.
  update(renderer, camera, walker, clock, dt) {
    const u = this.uniforms, { v, springs } = this
    const ex = walker.x, ey = walker.eye, ez = walker.z
    u.eye.value.set(ex, ey, ez)
    u.clock.value = clock
    for (let j = 0; j < 6; j++) u.tracks.value[j].fromArray(walker.tracks, j * 4)

    const m = camera.matrixWorld.elements, up = camera.projectionMatrix.elements
    const rx = m[0] * up[0], ry = m[1] * up[0], rz = m[2] * up[0], ux = m[4] * up[5], uy = m[5] * up[5], uz = m[6] * up[5], fx = -m[8], fy = -m[9], fz = -m[10]
    const narrow = Math.min(1, camera.aspect), scale = 2.4 / narrow
    const inView = (x, y, z, pad) => {
      const w = x * fx + y * fy + z * fz + pad, a = x * rx + y * ry + z * rz, b = x * ux + y * uy + z * uz
      return a < w && -a < w && b < w && -b < w
    }
    // The nearest pond in view gets a reflection that fades with distance.
    u.reflectivity.value = 0
    for (const p of POOLS) {
      const x = p.x - ex, z = p.z - ez, d = x * x + z * z
      if (d < 729 && inView(x, p.y - ey, z, 21.6 / narrow)) { u.reflectivity.value = clamp((729 - d) / 245, 0, 1); u.waterY.value = p.y }
    }
    const mirrored = u.reflectivity.value > 0, wet = 2 * u.waterY.value - ey, reach = this.quality.grass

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
      if (supple && d < 16) flex(springs, at / 2, kind, x, z, dt, walker.lift)
      if (kind === KIND.water) continue
      const grass = kind === KIND.grass, ribbon = grass || kind === KIND.corn || kind === KIND.spray || kind === KIND.shrubSpray
      const end = grass ? v[at + 3] * reach : kind === KIND.limb || (kind >= KIND.pad && kind !== KIND.shrub) ? 44 : 200
      if (d >= end * end) continue
      const pad = (grass ? 1.2 : 4) * scale
      if (!inView(x, v[at + 1] - ey, z, pad) && !(mirrored && !ribbon && inView(x, wet - v[at + 1], z, pad))) continue
      const lean = supple ? clamp(4 - d * 0.25, 0, 1) : 0
      const flock = grass ? this.grass : ribbon ? this.leaves : d < 196 && kind < KIND.pad && kind !== KIND.rock ? this.near : d < 3000 ? this.mid : this.far
      flock.add(v, at, lean * springs[at / 2], lean * springs[at / 2 + 1])
    }
    for (const f of this.flocks) f.send()
    this.castShadows(renderer, ex, ez)
    if (mirrored) {
      u.mirrored.value = true
      this.water.visible = this.leaves.mesh.visible = this.grass.mesh.visible = false
      renderer.setRenderTarget(this.mirror)
      renderer.render(this.scene, camera)
      u.mirrored.value = false
      this.water.visible = true
      this.leaves.mesh.visible = this.leaves.n > 0
      this.grass.mesh.visible = this.grass.n > 0
    }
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
    this.castSolid.clear(); this.castLeaves.clear()
    for (let i = 0; i < v.length && v[i + 6] !== CELL; i += 8) {
      const k = v[i + 6], dx = v[i] - x, dz = v[i + 2] - z, d = dx * dx + dz * dz
      if (d > 6400 || k === KIND.water || k === KIND.pad || k === KIND.petal) continue
      const a = e[0] * v[i] + e[4] * v[i + 1] + e[8] * v[i + 2] + e[12], b = e[1] * v[i] + e[5] * v[i + 1] + e[9] * v[i + 2] + e[13]
      if (a > box || -a > box || b > box || -b > box) continue
      const spray = k === KIND.spray || k === KIND.shrubSpray, small = k === KIND.ear || k === KIND.root || k === KIND.limb || v[i + 3] < 0.3 && k === KIND.rock
      if (d > (small ? 400 : spray ? 900 : 6400)) continue
      if (spray || k === KIND.corn) this.castLeaves.add(v, i, 0, 0)
      else this.castSolid.add(v, i, 0, 0)
    }
    this.castSolid.send(); this.castLeaves.send()
    renderer.setRenderTarget(this.sun)
    renderer.render(this.casting, cam)
  }
}
export { sunward }
