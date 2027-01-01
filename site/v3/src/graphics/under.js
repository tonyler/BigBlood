import { BufferAttribute, BufferGeometry, ClampToEdgeWrapping, DataTexture, HalfFloatType, Group, LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, RGBAFormat } from '../../vendor/three.core.js'
import { hew } from '../world/carve.js'
import { D, DOORS, PLACES, W, below, dug, owner, realm } from '../world/under.js'
import { carver } from './carver.js'
import { once } from './textures.js'
import { Stowed } from './stowed.js'

// The picture of the caves: the stone that world/carve.js makes, and how light it is down there. The
// last step of the picture (view.js) looks that up and darkens everything that is in the caves.
const { min, max, hypot, PI } = Math
// So far one sees down there; and so much earlier the stone is called for.
const DEEP = 260, AHEAD = 60
const ENDS = [[-46, -9, 385.5, 17, 11.5, PI / 2], [58, -10, 505, 26, 16, 0.9], [251, -5, 361, 13, 9, 0]]
const solid = ({ position, normal, tint, look, index }) => {
  const g = new BufferGeometry()
  for (const [name, list, size, share] of [['position', position, 3], ['normal', normal, 3, true], ['tint', tint, 4, true], ['look', look, 4]]) g.setAttribute(name, new BufferAttribute(list, size, share))
  g.setIndex(new BufferAttribute(index, 1)); g.computeBoundingSphere()
  return g
}
// `under`: whether the caves can be seen into yet.
export class Under {
  constructor(valley, paint, lamps) {
    Object.assign(this, { valley, paint, lamps, stowed: valley.plainer?.stowed ?? new Stowed(), chunks: [], ready: false, done: false, near: 1e9, deep: false })
    const map = type => { const t = new DataTexture(new Uint16Array(W * D * 4), D, W, RGBAFormat, type); t.minFilter = t.magFilter = LinearFilter; t.wrapS = t.wrapT = ClampToEdgeWrapping; return t }
    this.place = map(HalfFloatType); this.light = map(HalfFloatType)
    this.uniforms = valley.uniforms; this.uniforms.caves.value = this.place; this.uniforms.cavelight.value = this.light
    // Boards across the ways, where daylight ends.
    this.dark = new Group(); this.dark.visible = false
    for (const [x, y, z, wide, high, turn] of ENDS) { const m = new Mesh(new PlaneGeometry(wide, high), new MeshBasicMaterial({ color: 0x08080d })); m.position.set(x, y + high / 2 - 1, z); m.rotation.y = turn; this.dark.add(m) }
    // The scene never works out by itself where things are: without this they would all stand in the middle of the meadow.
    this.dark.updateMatrixWorld(true)
    valley.scene.add(this.dark); valley.lowly.push(this.dark)
    this.work = undefined        // who carves it, once it has begun
  }
  // What the carver has finished.
  take([what, one]) {
    const { place, light, uniforms } = this
    if (what === 'dug' && one) dug(one)
    if (what === 'day') { this.day = one.day; place.image.data = one.place; once(place).needsUpdate = true }
    if (what === 'light') { light.image.data = one; once(light).needsUpdate = true }
    if (what === 'ready') { this.ready = true; uniforms.dug.value = 1 }
    if (what === 'end') { this.work = null; this.done = true }
    if (what !== 'rock') return
    // Pressed together at once like the houses, and unfolded before somebody comes near, see stowed.js.
    const m = new Mesh(this.stowed.keep(solid(one.lists), { off: true }), this.paint)
    m.matrixAutoUpdate = m.visible = false; m.renderOrder = 0
    this.valley.scene.add(m)
    this.chunks.push({ mesh: m, ball: m.geometry.boundingSphere, lit: one.lit })
    this.valley.lowly.push(m)
  }
  // The other thread broke: from the beginning, in this one.
  again(eye) {
    if (this.done) return
    const { scene, lowly } = this.valley
    for (const { mesh } of this.chunks.splice(0)) { scene.remove(mesh); lowly.splice(lowly.indexOf(mesh), 1) }
    this.work = hew(this.lamps, eye)
  }
  // How bright daylight is at a place down there.
  daylit(x, z) { const own = realm(x, z); if (!own) return 0; const i = Math.round(x) - own.x0 + own.col, j = Math.round(z) - own.z0; return this.day && i >= 0 && j >= 0 && i < W && j < D ? this.day[i * D + j] : 0 }
  // `high`: metres above the ground.
  update(eye, ms, high = 0) {
    const gap = min(...PLACES.map(p => hypot(max(0, p.x0 - eye.x, eye.x - p.x1), max(0, p.z0 - eye.z, eye.z - p.z1))))
    this.under = below(eye.x, eye.z, eye.y)
    // Another thread does it. Only where there is none it is made here, in between the pictures: whoever
    // is down there already waits for the stone, nobody else does, and in the air there is enough else to do.
    if (this.work === undefined) this.work = carver(this.lamps, eye, one => this.take(one), () => this.again(eye)) ?? hew(this.lamps, eye)
    if (this.work?.see) this.work.see(eye)
    else if (this.work && !(high > 25)) for (const until = performance.now() + (this.under ? ms * 3 : gap < 150 ? ms : ms * 0.4); performance.now() < until;) { const { done, value } = this.work.next(); if (value) this.take(value); if (done) { this.take(['end']); break } }
    // Far from every mouth nothing of the world above can be seen.
    this.deep = this.under && this.ready && this.daylit(eye.x, eye.z) < 0.01
    // From so high the mouths are no more than dots, and boards that do not bend with the world stand in the sky.
    const low = eye.y < 170
    this.uniforms.dug.value = this.ready && gap < 700 && (low || this.under) ? this.deep ? 2 : 1 : 0
    // Whoever stands at a mouth sees all the way down; from further off the ways end in the dark.
    this.peek = !this.under && low && this.ready && DOORS.some(([a, b, r]) => hypot(eye.x - a, eye.z - b) < r + 40)
    this.dark.visible = this.ready && !this.under && !this.peek && low && gap < 300
    // Called for well before it is seen, the sooner the faster somebody moves: unfolding takes a moment.
    const soon = AHEAD + this.valley.ahead, bright = this.valley.light ? 160 : 420
    const coming = this.under || this.peek || DOORS.some(([a, b, r]) => hypot(eye.x - a, eye.z - b) < r + 40 + soon)
    this.late = 0
    for (const { mesh, ball, lit } of this.chunks) {
      const d = hypot(ball.center.x - eye.x, ball.center.y - eye.y, ball.center.z - eye.z) - ball.radius
      const wanted = this.under ? d < DEEP : lit > 0.02 && d < bright || this.peek && d < 300
      const ready = (wanted || d < soon || lit > 0.02 && d < bright + soon || coming && d < 300 + soon) && this.stowed.ready(mesh.geometry)
      mesh.visible = wanted && ready
      if (wanted && !ready) this.late++
    }
  }
}
