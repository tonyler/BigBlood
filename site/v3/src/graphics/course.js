import { Group, Mesh } from '../../vendor/three.core.js'
import { Kit } from '../world/kit.js'
import { FISTS, FLAGS, GROUND, SWEEPER, SWINGS } from '../world/course.js'
import { geometry, painted } from './built.js'

// What moves on the Zoomie Run: floats, the sweeping bar, the balls, the fists and the flags.
// Its plan is world/course.js, the game with it game/course.js.
const { sin, cos, PI, hypot, min, exp } = Math
const PINK = 'f2688f', SUN = 'ffc93a', WHITE = 'fff8ea', DARK = '4a4458', FAR = 130
const made = draw => { const k = new Kit(); draw(k); return geometry(k) }

const float = f => k => {
  const [w, d] = f.size
  k.box(0, -f.thick, 0, w - 0.05, f.thick - 0.08, d - 0.05, f.colour, { bevel: 0.08 }).box(0, -0.13, 0, w, 0.13, d, WHITE, { bevel: 0.05 }).box(0, -0.02, 0, w - 0.24, 0.024, d - 0.24, f.colour, { bevel: 0 })
  k.drum(0, -f.thick - 0.1, 0, 0.3, 0.14, DARK, { sides: 14 })
}
function sweeper(k) {
  k.ball(0, 0, 0, 0.3, SUN, { sides: 16 })
  for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) { const a = 0.25 + i * (SWEEPER.long - 0.25) / 5, b = a + (SWEEPER.long - 0.25) / 5; k.bar([s * a, 0, 0], [s * b, 0, 0], 0.125, i % 2 ? WHITE : 'e8483f', 14) } k.ball(s * SWEEPER.long, 0, 0, 0.17, SUN, { sides: 12 }) }
}
function swing(s) {
  return k => {
    k.bar([0, 0, 0], [0, -s.long + s.ball * 0.9, 0], 0.045, WHITE, 10)
    k.ball(0, -s.long, 0, s.ball, 'e8483f', { sides: 20 })
    k.lathe(0, -s.long, 0, [[s.ball * 1.005, -0.07], [s.ball * 1.015, 0], [s.ball * 1.005, 0.07]], WHITE, { sides: 20, smooth: true })
  }
}
// A boxing glove on a pole; it looks along z.
function fist(k) {
  k.bar([0, 0, -3], [0, 0, -0.3], 0.09, WHITE, 12)
  k.within(0, 0, 0, 0, k => { k.lathe(0, -0.62, 0, [[0, 0], [0.24, 0], [0.26, 0.1], [0.24, 0.2]], SUN, { sides: 16, smooth: true }); k.lathe(0, -0.44, 0, [[0.22, 0], [0.36, 0.12], [0.4, 0.28], [0.34, 0.42], [0.16, 0.5], [0, 0.51]], PINK, { sides: 18, smooth: true }) }, { tip: 90 })
  k.ball(0.34, 0.06, -0.2, 0.15, PINK, { sides: 12, tall: 0.9 })
}
const cloth = k => k.board([[0, 0], [0.72, 0.2], [0, 0.4]], -0.012, 0.012, SUN).board([[0.05, 0.12], [0.34, 0.2], [0.05, 0.28]], -0.016, 0.016, PINK)

export class Bouncy {
  constructor(valley, signs, course) {
    this.course = course; this.group = new Group()
    const paint = painted(valley, signs), add = draw => { const m = new Mesh(made(draw), paint); this.group.add(m); return m }
    this.floats = course.floats.filter(f => !f.kind).map(f => add(float(f)))
    this.bar = add(sweeper); this.bar.position.set(SWEEPER.at[0], GROUND + SWEEPER.at[1] + SWEEPER.high, SWEEPER.at[2])
    this.swings = SWINGS.map(s => { const m = add(swing(s)); m.position.set(s.at[0], GROUND + s.at[1], s.at[2]); return m })
    this.fists = FISTS.map(f => { const m = add(fist); m.rotation.y = f.side > 0 ? PI : 0; return m })
    this.flags = FLAGS.map(f => { const m = add(cloth); m.position.set(f.pole[0], GROUND + f.at[1], f.pole[1]); m.up = 0; m.pop = 9; return m })
    valley.scene.add(this.group)
  }
  update(eye, dt) {
    const { course, group } = this, { t } = course
    group.visible = hypot(eye.x - 42, eye.z - 138) < FAR
    if (!group.visible) return
    this.floats.forEach((m, i) => { const f = course.floats[i]; m.position.set(f.at[0] + f.off[0], GROUND + f.at[1] + f.off[1], f.at[2] + f.off[2]) })
    this.bar.rotation.y = SWEEPER.turn(t)
    SWINGS.forEach((s, i) => { this.swings[i].rotation.x = -s.angle(t) })
    FISTS.forEach((f, i) => this.fists[i].position.set(f.x, GROUND + f.high + 0.45, f.z + f.side * (f.from + 0.12 - f.far * f.out(t))))
    // A flag goes up when it is reached, and is down again for the next run.
    this.flags.forEach((m, i) => {
      const goal = (course.running || course.last) && i <= course.flag ? 1 : 0
      if (goal && m.up < 0.1) m.pop = 0
      m.pop += dt; m.up += (goal - m.up) * (1 - exp(-dt * 7))
      m.position.y = GROUND + FLAGS[i].at[1] + 0.35 + 0.72 * m.up
      m.rotation.y = 0.5 + 0.35 * sin(t * 2.1 + i) + m.pop * 9 * exp(-m.pop * 2)
      const s = 1 + 0.5 * exp(-m.pop * 4) * cos(m.pop * 12); m.scale.set(s, s, min(2, s))
    })
    group.updateMatrixWorld(true)
  }
}
