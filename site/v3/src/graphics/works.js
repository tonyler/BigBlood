import { Box3, Mesh, Sphere, Vector3 } from '../../vendor/three.core.js'
import { Kit } from '../world/kit.js'
import { HALVES } from '../world/masonry.js'
import { HIDES, shaped } from './built.js'
import { Plainer } from './plainer.js'

// What players have built on their plots: a shape for each plot, in the paints of the village, laid by mason.js.
// Close by it is drawn as it was built, further away with fewer triangles, like the village itself (plainer.js). There
// may be many of them, so computers do the same, only three times as far off. Something tall is as near as its nearest wall:
// whoever stands at the foot of a tower is not as far away as its middle.
const LATER = 3
const TALL = 20            // metres
const MOWN = 90             // metres up to which the grass knows where there is a floor
const { abs, hypot, min } = Math
export class Works {
  constructor(valley, built) { this.valley = valley; this.built = built; this.all = new Map(); this.later = valley.plainer.on ? 1 : LATER; this.late = Infinity }
  get plainer() {
    if (this.own) return this.own
    if (this.valley.plainer.on) return this.own = this.valley.plainer
    this.own = new Plainer(true); this.own.stowed = this.built.stowed
    return this.own
  }
  // `made`: see `lays` in masonry.js; `at`: the four sides of the plot.
  // `brief`: it is only a plan and soon looks different again.
  puts(id, at, { lists, about: [[x, y, z, r], [a, b, c, d, e, f]], veils, bare }, brief) {
    this.clears(id)
    const { valley, built } = this, g = shaped(lists, [new Sphere(new Vector3(x, y, z), r), new Box3(new Vector3(a, b, c), new Vector3(d, e, f))])
    if (!brief) built.stowed.keep(g)
    const mesh = new Mesh(g, built.solid), shade = new Mesh(g, built.cast)
    mesh.matrixAutoUpdate = shade.matrixAutoUpdate = false
    valley.scene.add(mesh); valley.casting.add(shade); valley.shades.push(shade)
    const solid = [mesh, built.solid, built.paint]
    valley.solids.push(solid); valley.sunAt = null
    // Whether something lies on the ground there, so that no grass grows through it.
    const [x0, z0, x1, z1] = at, wide = (x1 - x0) * HALVES, on = (x, z) => x >= x0 && x < x1 && z >= z0 && z < z1 && bare[((z - z0) * HALVES | 0) * wide + ((x - x0) * HALVES | 0)] > 0
    this.all.set(id, { mesh, shade, solid, veils, on, ball: g.boundingSphere, box: g.boundingBox, tall: e - b > TALL, far: 0 })
  }
  clears(id) {
    const h = this.all.get(id)
    if (!h) return
    const { valley } = this, { mesh, shade, solid } = h, off = (list, o) => { const i = list.indexOf(o); if (i >= 0) list.splice(i, 1) }
    valley.scene.remove(mesh); valley.casting.remove(shade); off(valley.shades, shade); off(valley.solids, solid); valley.sunAt = null
    const g = this.plainer.forget(mesh); this.plainer.forget(shade)
    this.built.stowed.forget(g)
    this.all.delete(id)
  }
  // The measures of a plan (studio.js), as a frame of slats on the land, its arrow on the side that is the front; red where
  // it does not fit. `whole`: up to its top. null: none.
  frame(f) {
    const { scene } = this.valley, word = f && [f.size, f.good, f.whole].join()
    if (this.slats && word !== this.slats.word) { scene.remove(this.slats); this.slats.geometry.dispose(); this.slats = null }
    if (!f) return
    if (!this.slats) {
      const k = new Kit(), [w, h, d] = f.size, colour = f.good ? 'glow ffc93a' : 'glow e0503a', t = 0.1, up = f.whole ? h : min(h, 0.7), flat = { bevel: 0 }
      for (const y of f.whole ? [0, h - t] : [0]) for (const s of [-1, 1]) { k.box(0, y, s * d / 2, w + t, t, t, colour, flat); k.box(s * w / 2, y, 0, t, t, d - t, colour, flat) }
      for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(x * w / 2, t, z * d / 2, t, up - (f.whole ? 2 : 1) * t, t, colour, flat)
      const a = min(0.7, w / 4)
      k.within(0, 0.03, d / 2 + 0.25, 0, () => k.board([[-a, 0], [a, 0], [0, -a * 1.1]], 0, 0.06, colour), { tip: -90 })
      const g = shaped(k.take())
      this.slats = new Mesh(g, this.built.solid); this.slats.word = word; this.slats.matrixAutoUpdate = false; scene.add(this.slats)
    }
    this.slats.position.set(f.x, f.y + 0.02, f.z); this.slats.rotation.y = f.quarter * Math.PI / 2; this.slats.updateMatrix(); this.slats.updateMatrixWorld(true)
  }
  update(eye, deep) {
    const { valley, later } = this, { haze } = valley, { stowed } = this.built
    this.late = Infinity
    valley.mown.length = 0
    for (const h of this.all.values()) {
      const { mesh, shade, ball: { center: c, radius: r } } = h, { plainer } = this
      h.far = h.tall ? h.box.distanceToPoint(eye) : hypot(eye.x - c.x, eye.y - c.y, eye.z - c.z) - r * 0.7
      mesh.visible = shade.visible = false
      if (deep || !haze.shows(h.ball, eye)) continue
      if (h.far < MOWN) valley.mown.push(h)
      // As in built.js: where a plainer shape is on its way, the full one is not waited for.
      const far = h.far / later
      plainer.suit(mesh, far)
      mesh.visible = far > 24 + valley.ahead / later && !stowed.here(mesh.geometry) ? false : stowed.ready(mesh.geometry)
      if (!mesh.visible) this.late = min(this.late, h.far)
      if (h.far > 120) { shade.late = false; continue }
      plainer.cast(shade)
      shade.visible = stowed.ready(shade.geometry)
      if (shade.visible && shade.late) valley.sunAt = null
      shade.late = !shade.visible
    }
  }
  // See cover.js.
  veil(cover) {
    for (const { mesh, veils, far, ball: { center: c, radius } } of this.all.values()) {
      if (!mesh.visible || far > HIDES || !cover.sees(c.x, c.y, c.z, radius) || cover.within(mesh.geometry.boundingBox)) continue
      cover.veil(veils, ++cover.last)
    }
  }
  behind(off) {
    for (const { mesh, far } of this.all.values()) if (mesh.visible) { mesh.renderOrder = 0.0005 * min(1500, abs(far)); off.box(mesh, mesh.geometry.boundingBox) }
  }
}
