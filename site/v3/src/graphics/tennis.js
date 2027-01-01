import { Quaternion, Vector3 } from '../../vendor/three.core.js'
import { Kit } from '../world/kit.js'
import { geometry } from './built.js'
import { TEAMS } from '../game/match.js'

// What moves on a pitch of the Fetch Club: the one big tennis ball, a ring on the ground below it, which grows the
// higher it flies, and a ring in the colour of the team around every dog that runs there. See game/fetch.js.
const { PI, cos, sin, min, max, sqrt } = Math
const MOST = 6                                                // dogs on paws in one match
const flat = new Quaternion(), at = new Vector3(), size = new Vector3()
const made = draw => { const k = new Kit(); draw(k); return geometry(k) }
const ring = (colour, wide, thick) => made(k => k.lathe(0, 0, 0, [[wide + thick, 0], [wide + thick, 0.012], [wide, 0.012], [wide, 0]], `glow ${colour}`, { sides: 30 }))
// The seam that every tennis ball has: one line that winds once around it.
const seam = t => { const a = 0.75, b = 0.25, k = 1.008; return [k * (a * cos(t) + b * cos(3 * t)), k * (a * sin(t) - b * sin(3 * t)), k * 2 * sqrt(a * b) * sin(2 * t)] }

export class Tennis {
  constructor(add) {
    this.ball = add(made(k => {
      k.ball(0, 0, 0, 1, 'cloth d4ee3a', { sides: 34 })
      for (let i = 0; i < 64; i++) k.bar(seam(i / 64 * 2 * PI), seam((i + 1) / 64 * 2 * PI), 0.035, 'fffbe8', 5)
    }))
    this.spot = add(ring('f4ff9a', 0.9, 0.12), false)
    this.rings = TEAMS.map(({ coat }) => { const shape = ring(coat, 0.44, 0.07); return Array.from({ length: MOST }, () => add(shape, false)) })
  }
  update(game) {
    const { ball: b, match, map, walker, kart } = game
    if (!match || !map) return
    const low = map.at[1], up = max(0, b.y - low - b.r)
    this.ball.matrix.compose(at.set(b.x, b.y, b.z), b.turn, size.setScalar(b.r))
    const s = b.r * (1 + min(2, up * 0.18))
    this.spot.visible = up > 0.25
    this.spot.matrix.compose(at.set(b.x, low + 0.02, b.z), flat, size.set(s, 1, s))
    const used = [0, 0]
    if (!kart) for (const o of match.fighters) {
      const who = o === game.me ? walker : o.bot ?? game.company?.get(o.id), mesh = this.rings[o.team][used[o.team]]
      if (!who || !mesh) continue
      used[o.team]++; mesh.matrix.makeTranslation(who.x, low + 0.014, who.z)
    }
    for (const t of [0, 1]) for (let i = 0; i < MOST; i++) this.rings[t][i].visible = i < used[t]
  }
}
