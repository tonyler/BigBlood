import { FIELD, FINISH, FISTS, FLAGS, FLOATS, GROUND, START, SWEEPER, SWINGS } from '../world/course.js'
import { MOVERS } from '../world/skytown.js'

// The Zoomie Run as a game: its platforms go to and fro, its bars, balls and fists knock dogs
// over, and it keeps the time. Everything moves by the clock on the wall, so that all players
// see the same. A fall costs time only: back to the last flag with one key.
const { sin, cos, hypot, min, max, abs } = Math
const KEY = 'sunvale-run', THICK = 0.36
const read = () => { try { return +localStorage.getItem(KEY) || 0 } catch { return 0 } }
const write = v => { try { localStorage.setItem(KEY, v) } catch { /* private windows may refuse */ } }
const on = ([a, b, c, d], w, r = 0.15) => w.x > a - r && w.x < c + r && w.z > b - r && w.z < d + r

export class Course {
  constructor(walls) {
    this.t = 0
    // What moves in the village in the sky goes along; it comes after the floats of the run.
    this.floats = [...FLOATS, ...MOVERS].map((f, i) => {
      const [x, y, z] = f.at, [w, d] = f.size, top = y + GROUND, thick = f.thick ?? THICK, b = [x - w / 2, z - d / 2, x + w / 2, z + d / 2, top - thick, top, 0, 0]
      if (f.bounce) b.bounce = f.bounce
      b.went = [0, 0, 0]; b.speed = [0, 0, 0]; b.off = [0, 0, 0]; b.float = i + 1
      walls.blocks.add(b, f.reach)
      return { ...f, b, thick, off: [0, 0, 0] }
    })
    this.running = this.ready = this.fallen = false
    this.flag = 0; this.time = 0
    this.best = read(); this.last = 0      // seconds; `last` is the run that just ended
    this.safe = 0                          // seconds during which nothing hits
    this.events = []                       // [what, x, y, z] for eyes and ears
  }
  // Where a moving platform is at a time, and how fast, whatever it did before.
  static puts(f, t, dt = 1 / 60) {
    const { b, off } = f, now = f.path(t), was = f.path(t - dt), jump = abs(now[0] - was[0]) + abs(now[1] - was[1]) + abs(now[2] - was[2]) > (f.most ?? 1.2)
    const [dx, dy, dz] = now.map((v, i) => v - off[i])
    b[0] += dx; b[2] += dx; b[4] += dy; b[5] += dy; b[1] += dz; b[3] += dz
    f.off = b.off = now
    for (let i = 0; i < 3; i++) { b.went[i] = jump ? 0 : now[i] - was[i]; b.speed[i] = b.went[i] / dt }
  }
  // Before the walker's own update; `t` is the time of day in seconds.
  update(t, walker, dt) {
    this.t = t
    for (const f of this.floats) {
      const { b, off } = f, now = f.path(t)
      // After a pause it is simply somewhere else; it does not fling whoever stands on it. (`most`: the lift never leaves anybody behind in the air.)
      const jump = abs(now[0] - off[0]) + abs(now[1] - off[1]) + abs(now[2] - off[2]) > (f.most ?? 1.2)
      for (let i = 0; i < 3; i++) b.went[i] = jump ? 0 : now[i] - off[i]
      const [dx, dy, dz] = now.map((v, i) => v - off[i])
      b[0] += dx; b[2] += dx; b[4] += dy; b[5] += dy; b[1] += dz; b[3] += dz
      f.off = b.off = now
      const soon = f.path(t + 0.01)
      for (let i = 0; i < 3; i++) b.speed[i] = (soon[i] - now[i]) / 0.01
    }
    this.plays(walker, dt)
  }
  // Flags, the clock and whatever hits: for one dog.
  plays(walker, dt) {
    this.safe = max(0, this.safe - dt)
    if (!on(FIELD, walker, 0)) { this.ends(); return }
    this.referee(walker, dt)
    if (!walker.tumble && !walker.dive && !walker.ride && !this.safe) this.hits(walker)
  }
  ends() { this.running = this.ready = this.fallen = false }
  referee(walker, dt) {
    const high = walker.foot - GROUND, stands = walker.grounded && !walker.ride, first = FLAGS[0]
    if (stands && on(first.on, walker) && abs(high - first.at[1]) < 0.15 && walker.x < START - 0.3) {
      if (this.running) this.ends()
      this.ready = true; this.flag = 0; return
    }
    if (this.ready && !this.running) {
      if (walker.x > START && high > 0.2 && on([START, 126, 47, 132], walker, 0.4)) { this.running = true; this.ready = this.fallen = false; this.time = this.last = 0; this.flag = 0; this.tell('start', walker) }
      else if (stands && high < 0.15) this.ready = false
    }
    if (!this.running) return
    this.time += dt
    if (stands && high < 0.15 || walker.swimming) this.fallen = true
    if (this.fallen || !stands) return
    const next = FLAGS[this.flag + 1]
    if (next && on(next.on, walker) && abs(high - next.at[1]) < 0.2) { this.flag++; this.tell('flag', walker, next) }
    if (!next && on(FINISH.on, walker) && abs(high - FINISH.high) < 0.2) {
      this.last = this.time; this.record = !this.best || this.time < this.best
      if (this.record) write(this.best = Math.round(this.time * 100) / 100)
      this.running = false; this.tell('finish', walker)
    }
  }
  tell(what, { x, foot, z }, flag) { this.events.push([what, x, foot, z, flag ? FLAGS.indexOf(flag) : 0]) }
  // Back to the last flag it reached; the clock runs on.
  back(walker) {
    const { at: [x, y, z], yaw } = FLAGS[this.flag]
    if (walker.tumble || walker.dive || walker.ride || walker.climb) return false
    Object.assign(walker, { x, z, foot: y + GROUND, yaw, pitch: -0.12, rise: 0, grounded: true, leap: 0, vault: null, jerk: 0 })
    walker.go[0] = walker.go[1] = walker.drift[0] = walker.drift[1] = 0
    this.fallen = false; this.safe = 0.6
    if (!this.flag) { this.running = false; this.ready = true }
    this.tell('back', walker)
    return true
  }
  throws(walker, v, hard) {
    walker.thrown(v)
    walker.hits.push(['hit', hard]); this.safe = 1.2
    this.tell('hit', walker)
  }
  hits(walker) {
    const { t } = this, { x, z } = walker, y = walker.foot - GROUND, tall = 0.88 - 0.3 * walker.low
    {
      // The bar on the turntable: over it, or away from it.
      const s = SWEEPER, a = s.turn(t), u = cos(a), w = -sin(a), dx = x - s.at[0], dz = z - s.at[2], far = max(-s.long, min(s.long, dx * u + dz * w)), low = s.at[1] + s.high
      if (hypot(dx - far * u, dz - far * w) < 0.13 + 0.2 && y < low + 0.1 && y + tall > low - 0.12) {
        // Turning this way, each half of the bar moves along (w, -u) times its side.
        const way = Math.sign(far) || 1
        this.throws(walker, [(w * way) * 3.6 + dx * 0.5, 2.6, (-u * way) * 3.6 + dz * 0.5], 0.8); return
      }
    }
    for (const s of SWINGS) {
      const a = s.angle(t), by = s.at[1] - s.long * cos(a), bz = s.at[2] + s.long * sin(a)
      if (hypot(x - s.at[0], y + 0.45 - by, z - bz) < s.ball + 0.3) { const way = Math.sign(s.speed(t)) || 1; this.throws(walker, [(x - s.at[0]) * 2, 2.2, way * (2.5 + abs(s.speed(t)) * 1.3)], 1); return }
    }
    for (const f of FISTS) {
      const p = f.phase(t), front = f.z + f.side * (f.from - f.far * f.out(t))
      if (p < 0.24 && abs(x - f.x) < f.wide + 0.2 && (z - front) * f.side > -0.24 && y > f.high - 0.3 && y < f.high + 0.9) { this.throws(walker, [(x - f.x) * 1.5, 2.6, -f.side * 5.4], 1); return }
    }
  }
}
export const clock = s => Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0')
