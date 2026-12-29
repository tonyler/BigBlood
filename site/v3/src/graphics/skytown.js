import { Group, Mesh } from '../../vendor/three.core.js'
import { Kit } from '../world/kit.js'
import { GROUND } from '../world/course.js'
import { AIRSHIP, FALLS, SAILS } from '../world/skytown.js'
import { SKY } from '../world/lands.js'
import { balloon, loft } from '../world/skyland.js'
import { geometry, painted } from './built.js'

// What moves in the village in the sky: the balloon that is the lift, the rafts of the course, the
// sails of the mill, the airship and the foam of the waterfalls. The plan is world/skytown.js; where
// things are comes from game/course.js.
const { sin, cos, PI, hypot, sqrt, min } = Math
const CREAM = 'fff3df', OAK = 'planks c08a52', DARK = 'planks 7d5233', GOLD = 'metal f2b632', RED = 'f0604a', SUN = 'ffc53a', TEAL = '35b0a4', BLUE = '4a9fe0', CORD = 'grain d8b878'
const NEAR = 150, FAR = 1500
const made = draw => { const k = new Kit(); draw(k); return geometry(k) }

// The basket is a room without a roof: a floor, two sides that stay, and a cloth of many colours.
function basket(k) {
  k.box(0, -0.3, 0, 3.4, 0.14, 3.4, DARK, { bevel: 0.03 }); for (let i = 0; i < 8; i++) k.box(-1.49 + i * 0.425, -0.17, 0, 0.41, 0.17, 3.36, OAK, { bevel: 0.015 })
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) k.box(0, 0.04 + i * 0.24, s * 1.64, 3.36, 0.2, 0.09 + 0.02 * (i % 2), i % 2 ? 'planks d8a468' : OAK, { bevel: 0.03 })
    k.bar([-1.72, 0.8, s * 1.64], [1.72, 0.8, s * 1.64], 0.075, 'cloth ' + RED, 8)
    for (const t of [-1, 1]) {
      k.drum(t * 1.64, -0.3, s * 1.64, 0.11, 1.2, DARK, { sides: 9 }).ball(t * 1.64, 0.96, s * 1.64, 0.13, GOLD, { sides: 9 })
      k.bar([t * 1.64, 0.9, s * 1.64], [t * 0.95, 4.6, s * 0.95], 0.03, CORD, 6)
    }
    k.ball(s * 1.95, -0.1, 1.2, 0.2, 'cloth c98a5a', { sides: 8, tall: 1.3 }).ball(s * 1.95, -0.1, -1.2, 0.2, 'cloth c98a5a', { sides: 8, tall: 1.3 })
  }
  // The burner, high over everybody's ears.
  k.lathe(0, 3.5, 0, [[0, 0], [0.18, 0.02], [0.3, 0.2], [0.24, 0.22], [0.1, 0.12]], GOLD, { sides: 12 }).lathe(0, 3.66, 0, [[0.14, 0], [0.17, 0.2], [0.08, 0.55], [0, 0.8]], 'glow ffd06a', { sides: 9, smooth: true }).lathe(0, 3.68, 0, [[0.08, 0], [0.09, 0.15], [0, 0.45]], 'glow fff6d8', { sides: 7 })
  for (const s of [-1, 1]) k.bar([s * 1.16, 3.5, s * 1.16], [-0, 3.56, 0], 0.03, 'metal 8a6a4a', 6).bar([s * 1.16, 3.5, -s * 1.16], [0, 3.56, 0], 0.03, 'metal 8a6a4a', 6)
  balloon(k, 0, 9.6, 0, 4.4, ['cloth ' + RED, 'cloth ' + CREAM, 'cloth ' + SUN, 'cloth ' + CREAM, 'cloth ' + BLUE, 'cloth ' + CREAM], { gores: 18, fine: 2 })
  k.lathe(0, 4.2, 0, [[0.95, 0], [1.02, 0.16], [0.9, 0.2]], DARK, { sides: 18 }).ball(0, 14.15, 0, 0.3, GOLD, { sides: 10 })
  for (let i = 0; i < 18; i++) { const a = (i + 0.5) / 18 * 2 * PI, r = 4.42; k.within(r * sin(a), 9.4, r * cos(a), a * 180 / PI, k => k.board([[-0.5, 0.5], [0, -0.35], [0.5, 0.5]], -0.02, 0.03, i % 2 ? RED : SUN), { tip: 4 }) }
}
// What stops a dog is higher than what one sees of a gate: 1.5 metres.
const gate = k => { for (let i = 0; i < 3; i++) k.box(0, -1.44 + i * 0.26, 0, 0.08, 0.21, 3.1, i % 2 ? CREAM : SUN, { bevel: 0.03 }); for (const s of [-1, 0, 1]) k.box(0, -1.48, s * 1.45, 0.11, 0.85, 0.12, OAK, { bevel: 0.02 }) }
// The gangway slides out from under the pier.
const gang = ({ size: [l, w] }) => k => {
  for (let i = 0, n = 8; i < n; i++) k.box(-l / 2 + (i + 0.5) * l / n, -0.09, 0, l / n - 0.02, 0.09, w, i % 2 ? 'planks d8a468' : OAK, { bevel: 0.01 })
  for (const s of [-1, 1]) k.box(0, -0.17, s * (w / 2 - 0.2), l, 0.08, 0.16, DARK, { bevel: 0 }).box(l / 2 - 0.06, 0, s * (w / 2 - 0.05), 0.1, 0.09, 0.1, RED, { bevel: 0.02 })
}
const raft = ({ colour }) => k => {
  k.box(0, -0.32, 0, 1.9, 0.2, 1.9, colour, { bevel: 0.08 }); for (let i = 0; i < 5; i++) k.box(-0.8 + i * 0.4, -0.14, 0, 0.38, 0.14, 2, i % 2 ? OAK : 'planks d8a468', { bevel: 0.02 })
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.ball(s * 0.7, -0.5, t * 0.7, 0.34, 'cloth ' + (s * t > 0 ? CREAM : colour), { sides: 9, tall: 0.95 })
}
// Four sails of cloth on ladders, looking along z.
function sails(k) {
  k.lathe(0, 0, -0.1, [[0.36, 0], [0.36, 0.2], [0.2, 0.36], [0, 0.42]], GOLD, { sides: 12, tip: 90 })
  for (let i = 0; i < 4; i++) k.within(0, 0, 0, 0, k => {
    const l = SAILS.long, colour = 'cloth ' + [RED, CREAM, SUN, CREAM][i]
    k.box(0, 0, 0, 0.13, l, 0.1, DARK, { bevel: 0 }); for (const x of [0.45, 0.95]) k.box(x, 1, 0, 0.05, l - 1, 0.05, OAK, { bevel: 0 }); for (let j = 0; j < 6; j++) k.box(0.42, 1 + j * (l - 1.05) / 5, 0, 1.1, 0.05, 0.05, OAK, { bevel: 0 })
    k.box(0.5, 1.12, 0.05, 0.86, l - 1.35, 0.03, colour, { bevel: 0, turn: 6 })
  }, { roll: i * 90 })
}
// The airship looks along x; its cabin hangs below.
function ship(k) {
  const { r } = { r: 2.5 }
  k.within(0, 0, 0, 0, k => balloon(k, 0, 0, 0, r, ['cloth 9a6ad0', 'cloth ' + CREAM, 'cloth ' + TEAL, 'cloth ' + CREAM], { gores: 16, fine: 1, long: 7.2 }), { roll: -90 })
  k.ball(7.3, 0, 0, 0.35, GOLD, { sides: 9 })
  loft(k, [[1.6, 0.4, -3.4], [2.3, 0.75, -3.1], [2.4, 0.8, -2.5], [2.45, 0.85, -2.2]].map(([w, d, y]) => ({ w, d, y, p: 4 })), OAK, 16); loft(k, [{ w: 2.55, d: 0.95, p: 4, y: -2.2 }, { w: 2, d: 0.6, p: 4, y: -1.9 }], RED, 16)
  for (let i = -2; i < 3; i++) for (const s of [-1, 1]) k.box(i * 0.8, -2.85, s * 0.8, 0.46, 0.42, 0.06, 'glass 9fd8f0', { bevel: 0.02 })
  for (const [turn, colour] of [[0, SUN], [90, RED], [180, SUN], [270, RED]]) k.within(-5.6, 0, 0, 0, k => k.within(0, 0, 0, 0, k => k.board([[-1.5, 0.8], [0.6, 1], [-0.4, 2.7], [-1.7, 2.9]], -0.06, 0.06, colour), { tip: turn }))
  k.bar([-2.4, -2.7, 0], [-3.1, -2.7, 0], 0.08, DARK, 7)
}
const blades = k => { k.ball(0, 0, 0, 0.14, GOLD, { sides: 8 }); for (const t of [0, 120, 240]) k.within(0, 0, 0, 0, k => k.box(0, 0.1, 0, 0.05, 0.85, 0.2, CREAM, { bevel: 0.015, turn: 25 }), { tip: t }) }
// Ten puffs that run down one waterfall after the other; where they are is worked out below.
const foam = k => k.ball(0, 0, 0, 0.3, 'plaster ffffff', { sides: 7, tall: 0.8 })

export class Skyward {
  constructor(valley, signs, course) {
    this.group = new Group(); this.near = new Group(); this.course = course; this.valley = valley
    const paint = painted(valley, signs), add = (draw, to = this.near) => { const m = new Mesh(made(draw), paint); to.add(m); return m }
    const all = course.floats.filter(f => f.kind)
    this.follow = all.filter(f => !['rim', 'cloth', 'ship'].includes(f.kind)).map(f => [f, add(f.kind === 'lift' ? basket : f.kind === 'gate' ? gate : f.kind === 'gang' ? gang(f) : raft(f), f.kind === 'lift' ? this.group : this.near)])
    this.sails = add(sails, this.group); this.sails.position.set(...SAILS.at); this.sails.rotation.y = SAILS.turn * PI / 180
    this.ship = add(ship, this.group); this.prop = add(blades)
    this.foam = FALLS.map(at => Array.from({ length: 5 }, (_, i) => [at, i / 5, add(foam)])).flat()
    this.group.add(this.near); valley.scene.add(this.group)
  }
  behind(off) { if (this.near.visible) { const [x, z, , y] = SKY; off.bounds(this.near, x - 60, y - 40, z - 70, x + 60, y + 40, z + 70) } }
  update(eye) {
    const { t } = this.course, far = hypot(eye.x - SKY[0], eye.z - SKY[1])
    this.group.visible = far < min(FAR, this.valley.haze.reach(SKY[3])); this.near.visible = far < NEAR
    if (!this.group.visible) return
    for (const [f, m] of this.follow) m.position.set(f.at[0] + f.off[0], GROUND + f.at[1] + f.off[1], f.at[2] + f.off[2])
    this.sails.rotation.z = -(t * 0.55 % (2 * PI))
    const a = AIRSHIP.turn(t), r = AIRSHIP.r, y = SKY[3] + AIRSHIP.y + 0.35 * sin(t * 0.5), x = SKY[0] + r * cos(a), z = SKY[1] + r * sin(a)
    // It goes round from +x to +z: ahead is (-sin a, cos a).
    this.ship.position.set(x, y, z); this.ship.rotation.y = -a - PI / 2
    this.prop.position.set(x + 3.15 * sin(a), y - 2.7, z - 3.15 * cos(a)); this.prop.rotation.set(0, -a - PI / 2, 0); this.prop.rotateX(t * 9 % (2 * PI))
    if (this.near.visible) for (const [[x, y, z, deep], i, m] of this.foam) { const q = (t * 0.55 + i) % 1; m.position.set(x + 0.35 * sin(i * 30), y - 0.3 - deep * q ** 1.6, z + 0.35 * cos(i * 30)); m.scale.setScalar(0.35 + 0.75 * sqrt(q)) }
    this.group.updateMatrixWorld(true)
  }
}
