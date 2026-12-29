import { Euler, Matrix4, Quaternion, Vector3 } from '../../vendor/three.core.js'
import { Kit } from '../world/kit.js'
import { SIZE } from '../game/dodgeball.js'
import { geometry } from './built.js'

// The red balls of the dodgeball hall, wherever they lie, roll or fly: see game/dodgeball.js.
// One that somebody holds is drawn in the paw instead.
const { hypot, PI, max } = Math
const draw = k => {
  k.ball(0, 0, 0, SIZE, 'matt e2483f', { sides: 26 }).ball(SIZE * 0.3, SIZE * 0.55, SIZE * 0.735, SIZE * 0.13, 'ffd9cc', { sides: 10 }).ball(0, 0, SIZE * 0.96, SIZE * 0.1, '3a2224', { sides: 8 })
  for (const tip of [0, 90]) k.within(0, 0, 0, tip / 2, k => k.lathe(0, -0.004, 0, [[SIZE * 1.004, 0], [SIZE * 1.018, 0.004], [SIZE * 1.004, 0.008]], '9a2a24', { sides: 30 }), { tip })
}
const axis = new Vector3(), step = new Quaternion(), wide = new Vector3(1, 1, 1), turned = new Matrix4()
export class Balls {
  constructor(add, homes) {
    const k = new Kit(); draw(k)
    const shape = geometry(k)
    this.list = homes.map((h, i) => { const mesh = add(shape); mesh.rolls = new Quaternion().setFromEuler(new Euler(i * 1.3, i * 2.1, 0)); mesh.was = null; return mesh })
  }
  update(game) {
    this.list.forEach((mesh, i) => {
      const b = game.balls?.[i]
      mesh.visible = !!b && !b.by
      if (mesh.shade) mesh.shade.visible = mesh.visible
      if (!mesh.visible) { mesh.was = null; return }
      // It rolls as far as it moves.
      const { was } = mesh, dx = was ? b.x - was[0] : 0, dz = was ? b.z - was[1] : 0, far = hypot(dx, dz)
      if (far > 1e-5 && far < 3) mesh.rolls.premultiply(step.setFromAxisAngle(axis.set(dz / far, 0, -dx / far), far / SIZE % (2 * PI))).normalize()
      mesh.was = [b.x, b.z]
      // Fast ones stretch a little along their way.
      const fast = hypot(b.vx, b.vy, b.vz), s = 1 + max(0, fast - 8) * 0.012
      mesh.matrix.compose(axis.set(b.x, b.y, b.z), mesh.rolls, wide)
      if (s > 1.001) { const n = [b.vx / fast, b.vy / fast, b.vz / fast], q = (a, c) => (a === c ? 1 / Math.sqrt(s) : 0) + (s - 1 / Math.sqrt(s)) * n[a] * n[c]; turned.set(q(0, 0), q(0, 1), q(0, 2), 0, q(1, 0), q(1, 1), q(1, 2), 0, q(2, 0), q(2, 1), q(2, 2), 0, 0, 0, 0, 1); mesh.matrix.setPosition(0, 0, 0).premultiply(turned).setPosition(b.x, b.y, b.z) }
    })
  }
}
