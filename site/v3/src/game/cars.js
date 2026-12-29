import { Matrix4, Quaternion, Vector3 } from '../../vendor/three.core.js'
import { clamp, ground, keep, pool, shore, slope, smooth } from '../world/terrain.js'
import { terra } from '../world/plan.js'
import { DRAG, GRIP, Ride, SOFT } from './ride.js'

// Cars: a stiff body on four long, soft springs. It slides wide, jumps far, may roll over, and
// comes back onto its wheels by itself. All of that is one `Car`; a new vehicle is a new `MAKE`.
const { sin, cos, tanh, atan, abs, min, max, hypot, atan2, asin, sign, sqrt } = Math
export const TYRE = 0.4
export const MAKE = {
  wheels: [[-0.8, -1.38], [0.8, -1.38], [-0.8, 1.38], [0.8, 1.38]], // front two, rear two
  middle: 0.56,          // how high its weight sits
  turns: [1.9, 1.6, 0.95], // how hard it is to turn: nose up, round, over its side
  gravity: 8.3,          // a little less than real: jumps float
  droop: 0.28, bump: 0.26, // how far the wheels hang down, and how far they may go up
  damp: 1.0,            // small: it bounces on
  top: 21, reverse: 9, pull: 10.5, brakes: 12,
  grip: 1.22,            // times what the ground holds
  climbs: [44, 54],      // up to this steep, in degrees, it pulls up; from the second on not at all
  bite: 1.9,             // what its tyres hold on a hill
  steer: 0.62, rear: 0.35, // the rear wheels turn the other way, so it comes round quickly
  hull: [[-0.9, 0.34, -2.1], [0.9, 0.34, -2.1], [-0.9, 0.34, 2.1], [0.9, 0.34, 2.1], [-0.9, 0.95, -1.9], [0.9, 0.95, -1.9], [-0.9, 1, 2.1], [0.9, 1, 2.1], [-0.55, 1.5, 0.1], [0.55, 1.5, 0.1], [-0.93, 0.6, 0], [0.93, 0.6, 0]]
}
const q = new Quaternion(), m = new Matrix4(), t = new Vector3()

// The line of its roof, seen from the side: the peak and where it is, how it falls to the nose and
// to the tail. Lengths run to the back. The drawing, the seats and what may grow inside use it.
export const ROOF = { peak: 1.66, at: -0.15, fall: 0.372, rise: 0.168 }

export class Car extends Ride {
  constructor(kind, name, walls, home, seats, make = {}) {
    super(kind, name, walls, home, seats)
    this.make = { ...MAKE, ...make }; this.family = 'car'
    this.reset()
  }
  reset() {
    Object.assign(this, { wheel: 0, wish: 0, aft: 0, gas: 0, mud: 0, slip: 0, whirl: 0, lit: 0, on: 4, drift: 0, over: 0, afloat: 0, w: [0, 0, 0], rolled: [0, 0], sag: [0, 0, 0, 0], floor: ['road', 'road', 'road', 'road'] })
    super.reset()
  }
  // Lying on its side or its roof.
  get tipped() { return cos(this.pitch) * cos(this.roll) < 0.35 }
  tick(h, { gas = 0, steer = 0, brake = 0, aim = null } = {}) {
    const k = this.make, w = this.w
    if (gas || hypot(this.vx, this.vy, this.vz) + hypot(...w) > 0.03 || this.tipped) this.calm = 0
    else if ((this.calm += h) > 1) { this.steers(h, 0, steer, aim, 0); return }
    this.look(this.x, this.z)
    this.pose()
    // Its own three directions: to the right, up, and back.
    m.makeRotationFromQuaternion(this.turn)
    const e = m.elements, rx = e[0], ry = e[1], rz = e[2], ux = e[4], uy = e[5], uz = e[6], bx = e[8], by = e[9], bz = e[10]
    let mx = this.x + ux * k.middle, my = this.y + uy * k.middle, mz = this.z + uz * k.middle, px = 0, py = 0, pz = 0
    let vx = this.vx, vy = this.vy, vz = this.vz, fx = 0, fy = -k.gravity, fz = 0, tx = 0, ty = 0, tz = 0
    // How easily it turns about any line through its middle.
    const eased = (x, y, z) => {
      const a = (x * rx + y * ry + z * rz) / k.turns[0], b = (x * ux + y * uy + z * uz) / k.turns[1], c = (x * bx + y * by + z * bz) / k.turns[2]
      return [rx * a + ux * b + bx * c, ry * a + uy * b + by * c, rz * a + uz * b + bz * c]
    }
    const push = (x, y, z, ax, ay, az) => { fx += x; fy += y; fz += z; tx += ay * z - az * y; ty += az * x - ax * z; tz += ax * y - ay * x }
    // A knock against something that looks (nx, ny, nz), at a place beside its middle.
    const knock = (ax, ay, az, nx, ny, nz, jumps, rub) => {
      const cx = vx + w[1] * az - w[2] * ay, cy = vy + w[2] * ax - w[0] * az, cz = vz + w[0] * ay - w[1] * ax, into = -(cx * nx + cy * ny + cz * nz)
      if (into <= 0) return 0
      const give = (x, y, z, much) => {
        const a = eased(ay * z - az * y, az * x - ax * z, ax * y - ay * x), soft = 1 + (a[1] * az - a[2] * ay) * x + (a[2] * ax - a[0] * az) * y + (a[0] * ay - a[1] * ax) * z, j = much / soft
        vx += x * j; vy += y * j; vz += z * j; w[0] += a[0] * j; w[1] += a[1] * j; w[2] += a[2] * j
      }
      give(nx, ny, nz, into * (1 + (into > 1.2 ? jumps : 0)))
      const sx = cx + into * nx, sy = cy + into * ny, sz = cz + into * nz, s = hypot(sx, sy, sz)
      if (s > 0.01) give(-sx / s, -sy / s, -sz / s, min(s, into * rub))
      return into
    }

    let fore = -(vx * bx + vy * by + vz * bz)
    const fast = abs(fore)
    this.steers(h, gas, steer, aim, fore)
    this.gas = gas
    this.aft = -this.wheel * k.rear * (1 - smooth((fast - 6) / 9))
    // On a hill the tyres bite and the motor carries the weight, until it is a cliff.
    const tilt = shore(mx, mz, my) < 1.25 ? 0 : hypot(...slope(mx, mz, my)), steep = atan(tilt) * 57.3, bites = uy < 0.3 ? 0 : smooth((steep - 9) / 11) * (1 - smooth((steep - k.climbs[0]) / (k.climbs[1] - k.climbs[0])))
    const stopping = gas * fore < 0 && fast > 0.6 || brake
    this.lit = stopping ? 1 : 0             // the brake lights
    const want = stopping ? 0 : gas > 0 ? k.pull * gas * (1 - (max(0, fore) / k.top) ** 2) : 7 * gas * max(0, 1 + min(0, fore) / k.reverse)

    const hauls = stopping ? 0 : k.gravity * max(0, -by * sign(gas)) * gas * bites

    // Four wheels: a spring each, and tyres that hold only so much.
    const firm = k.gravity / (4 * k.droop)
    let on = 0, hold = 0, afloat = 0, spun = 0, mudded = 0
    for (let i = 0; i < 4; i++) {
      const [a, b] = k.wheels[i], ax = rx * a + bx * b - ux * k.middle, ay = ry * a + by * b - uy * k.middle, az = rz * a + bz * b - uz * k.middle
      const x = mx + ax, y = my + ay, z = mz + az
      let floor = this.carries(x, z, y + 0.1, 0.42), what = terra(x, z, y), wet = false
      if (shore(x, z, y) < 1.25) { const deck = pool(x, z, y) - 0.62; if (deck > floor) { floor = deck; afloat++; wet = true } if (pool(x, z, y) < floor + 0.04) what = 'sand' }
      this.floor[i] = what; mudded += SOFT[what] ?? 0
      const sag = uy > 0.3 ? (floor - y) / max(0.6, uy) : -1, was = this.sag[i]
      this.sag[i] = clamp(sag, -k.droop, k.bump)
      if (sag <= -k.droop) continue
      on++
      const more = max(0, this.sag[i] - 0.06), load = clamp(firm * (this.sag[i] + k.droop) + 150 * more * more + k.damp * clamp((this.sag[i] - was) / h, -4, 6), 0, 34)
      push(ux * load, uy * load, uz * load, ax, ay, az)
      const [u, v] = wet || floor > ground(x, z, y) + 0.05 ? [0, 0] : slope(x, z, y), n = 1 / hypot(u, 1, v), nx = -u * n, ny = n, nz = -v * n
      if (sag > k.bump) { knock(ax, ay, az, nx, ny, nz, 0.1, 0.1); const d = min(0.1, (sag - k.bump) * 0.35); px += nx * d; py += ny * d; pz += nz * d }
      // Along the wheel, and across it.
      const turned = i < 2 ? this.wheel : this.aft, c = cos(turned), s = sin(turned)
      let lx = -bx * c + rx * s, ly = -by * c + ry * s, lz = -bz * c + rz * s
      const d = lx * nx + ly * ny + lz * nz; lx -= d * nx; ly -= d * ny; lz -= d * nz
      const l = hypot(lx, ly, lz) || 1; lx /= l; ly /= l; lz /= l
      const sx = ny * lz - nz * ly, sy = nz * lx - nx * lz, sz = nx * ly - ny * lx
      const cx = vx + w[1] * az - w[2] * ay, cy = vy + w[2] * ax - w[0] * az, cz = vz + w[0] * ay - w[1] * ax
      const along = cx * lx + cy * ly + cz * lz, across = cx * sx + cy * sy + cz * sz
      const plain = GRIP[what] * k.grip, mu = wet ? 0.14 : plain + max(0, k.bite - plain) * bites, held = mu * load
      hold += GRIP[what]
      const pull = (want + hauls) / 4
      let run = clamp(pull, -held, held), slip = held < abs(pull) ? smooth((abs(pull) / max(0.05, held) - 1) * 1.3) : 0
      const drag = DRAG[what] * 0.25 + (stopping ? k.brakes / 4 : !gas ? 0.35 : 0)
      run -= clamp(tanh(along * 4) * drag, -held, held)
      let side = held * sqrt(max(0.12, 1 - (run / max(held, 0.01)) ** 2 * 0.6))
      if (brake && i > 1) { run = -held * 0.55 * tanh(along * 2); side = held * 0.2; slip = fast > 2 ? 0.6 : 0 } else if (brake) run = -held * 0.2 * tanh(along * 2)
      spun += slip / 4
      const f = -side * tanh(across / (0.5 + (i < 2 ? 0.08 : 0.095) * fast))
      push(lx * run + sx * f, ly * run + sy * f, lz * run + sz * f, ax, ay + 0.16, az)
    }
    const landed = on && !this.on && vy < -2.4
    this.on = on; this.afloat = afloat; this.slip = stopping && !brake ? 0 : spun

    // In deep water it floats, whichever way up it is.
    if (shore(mx, mz, my) < 1.25) { const deep = pool(mx, mz, my) - 0.05 - my; if (deep > 0) { fy += min(16, deep * 22); const r = 1 - 1.6 * h; vx *= r; vy *= r; vz *= r; w[0] *= r; w[1] *= r; w[2] *= r } }
    const a = eased(tx, ty, tz)
    vx += fx * h; vy += fy * h; vz += fz * h
    w[0] += a[0] * h; w[1] += a[1] * h; w[2] += a[2] * h

    // On its side or its roof for a moment: it rolls back over, with a hop.
    const lying = uy < 0.35 && hypot(vx, vy, vz) < 2.5
    this.over = uy > (this.over > 1 ? 0.985 : 0.8) ? 0 : lying || this.over > 1 ? this.over + h : max(0, this.over - h)
    if (this.over > 1) {
      if (this.over - h <= 1) { vy = max(vy, 4.4); this.happen('land', 0.5) }
      // Round the shorter way; from flat on its roof, over its side.
      let hx = -uz, hz = ux, l = hypot(hx, hz)
      if (l < 0.2) { hx = bx; hz = bz; l = hypot(hx, hz) || 1 }
      const go = 3.4 * smooth((1.05 - uy) / 0.5), kk = min(1, h * 9)
      w[0] += (hx / l * go - w[0]) * kk; w[1] -= w[1] * kk; w[2] += (hz / l * go - w[2]) * kk
      if (this.over > 2.6) this.over = 0
    } else if (!on) {
      // In the air it levels out a little, so most jumps end on the wheels.
      w[0] += -uz * 0.9 * h; w[2] += ux * 0.9 * h
      const r = 1 - 0.35 * h; w[0] *= r; w[1] *= r; w[2] *= r
    } else { const r = 1 - 0.5 * h; w[0] *= r; w[1] *= 1 - 0.6 * h; w[2] *= r }
    const quick = hypot(...w); if (quick > 9) for (let i = 0; i < 3; i++) w[i] *= 9 / quick
    const speedy = 1 - (0.003 + 0.02 * afloat) * hypot(vx, vz) * h; vx *= speedy; vz *= speedy

    // The body itself against the ground: nose in a bank, roof on the grass.
    let hard = 0, at = null
    for (const [a, b, c] of k.hull) {
      const ax = rx * a + ux * (b - k.middle) + bx * c, ay = ry * a + uy * (b - k.middle) + by * c, az = rz * a + uz * (b - k.middle) + bz * c, x = mx + ax, y = my + ay, z = mz + az
      const floor = uy < 0.5 ? this.carries(x, z, y, 0.25) : ground(x, z, y)
      if (floor <= y) continue
      const [u, v] = floor > ground(x, z, y) + 0.05 ? [0, 0] : slope(x, z, y), n = 1 / hypot(u, 1, v), deep = (floor - y) * n
      const into = knock(ax, ay, az, -u * n, n, -v * n, 0.25, 0.4)
      if (into > hard) { hard = into; at = [x, y, z] }
      const d = min(0.12, deep * 0.4); px -= u * n * d; py += n * d; pz -= v * n * d
    }
    if (hard > 2.2 && (this.thud = this.thud ?? 0) <= 0) { this.happen('crash', min(1.4, hard / 8), at); this.thud = 0.25 }
    this.thud = max(0, (this.thud ?? 0) - h)

    // Houses, trunks, rocks, other rides and the valley's edge.
    const walled = (nx, nz, deep, ax, az) => {
      px += nx * (deep + 1e-4) * 0.6; pz += nz * (deep + 1e-4) * 0.6
      const into = knock(ax, 0.05, az, nx, 0, nz, 0.3, 0.12)
      if (into > 1.6) this.happen('crash', min(1.4, into / 9), [mx + ax - nx, my + 0.1, mz + az - nz])
    }
    const [kx, kz] = keep(mx, mz, 1.2)
    if (kx !== mx || kz !== mz) { const dx = kx - mx, dz = kz - mz, d = hypot(dx, dz); walled(dx / d, dz / d, d, 0, 0) }
    for (const b of [-1.3, 0, 1.3]) for (const [nx, nz, deep] of this.hits(mx + bx * b, mz + bz * b, this.half, my + by * b - 0.2, my + by * b + 0.9)) walled(nx, nz, deep, bx * b, bz * b)

    // Standing still means standing still, also on a slope.
    if (!gas && on > 2 && fast < 0.35 && hypot(vx, vz) < 0.45 && max(hold / on * k.grip, k.bite * bites) > 1.3 * tilt && !afloat) { vx = vz = 0; w[1] *= 0.8 }

    mx += vx * h + px; my += vy * h + py; mz += vz * h + pz
    q.set(w[0] * h / 2, w[1] * h / 2, w[2] * h / 2, 1).normalize()
    this.turn.premultiply(q).normalize()
    t.set(0, k.middle, 0).applyQuaternion(this.turn)
    this.x = mx - t.x; this.y = my - t.y; this.z = mz - t.z
    // The same turn, told as three angles.
    t.set(0, 0, -1).applyQuaternion(this.turn); this.yaw = atan2(t.x, -t.z); this.pitch = asin(clamp(t.y, -1, 1))
    const top = t.set(0, 1, 0).applyQuaternion(this.turn).y; this.roll = atan2(-t.set(1, 0, 0).applyQuaternion(this.turn).y, top)
    this.vx = vx; this.vy = vy; this.vz = vz; this.spin = -w[1]
    fore = -(vx * bx + vy * by + vz * bz); this.drift = on ? abs(vx * rx + vy * ry + vz * rz) : 0

    // Wheels, mud and water.
    const spinning = fore + sign(gas) * this.slip * 9, share = on / 4
    this.rolled[0] += fore * h / TYRE; this.rolled[1] += (stopping && brake ? 0 : spinning) * h / TYRE
    this.whirl += (abs(spinning) - this.whirl) * min(1, h * 6)
    this.mud = clamp(this.mud + mudded / 4 * share * this.whirl * 0.0021 * h * (1.2 - this.mud) - (afloat ? 0.16 : this.floor.includes('water') ? 0.09 * min(1, 0.3 + fast) : this.floor.includes('snow') ? 0.004 * fast : 0) * h, 0, 1)
    if (landed) this.happen('land', min(1.5, -vy / 5))
  }
  // A friend drives it: what follows from where it is, for eyes and ears.
  ghost(dt) {
    const fore = this.speed, k = this.make
    this.pose()
    this.rolled[0] += fore * dt / TYRE; this.rolled[1] += (fore + sign(this.gas) * this.slip * 9) * dt / TYRE
    this.on = 0; this.w = [0, 0, 0]; this.vy = 0
    this.aft = -this.wheel * k.rear * (1 - smooth((abs(fore) - 6) / 9))
    k.wheels.forEach(([a, b], i) => {
      const [x, y, z] = this.spot(a, 0, b), sag = this.tipped ? -1 : ground(x, z, y) - y
      this.floor[i] = terra(x, z, y)
      this.sag[i] = clamp(sag, -k.droop, k.bump)
      if (sag > -k.droop) this.on++
    })
    this.drift = this.on ? abs(this.vx * cos(this.yaw) + this.vz * sin(this.yaw)) : 0
  }
  // For friends: everything that shows.
  pack() { return [this.x, this.y, this.z, this.yaw, this.pitch, this.roll, this.vx, this.vz, this.wheel, this.whirl, this.mud, this.slip, this.gas, this.lit] }
  unpack(a) { [this.x, this.y, this.z, this.yaw, this.pitch, this.roll, this.vx, this.vz, this.wheel, this.whirl, this.mud, this.slip, this.gas, this.lit] = a }
}

export class Truck extends Car {
  // `coat`: another colour than bare steel.
  constructor(walls, home, name = 'Steel truck', coat = '') {
    super('truck', name, walls, home, [[-0.39, 0.53, 0.15], [0.39, 0.53, 0.15], [-0.42, 0.72, 1.45], [0.42, 0.72, 1.45]])
    this.word = 'Drive'; this.half = 0.95; this.long = 2.25; this.tall = 1.6; this.roof = 1.3; this.coat = coat
    this.entries = [[-1.25, 0.1], [1.25, 0.1], [-1.25, 1.5], [1.25, 1.5], [0, 2.6]]
    this.view = { far: 6, high: 1.9 }
    this.cab = 2                          // so many seats, from the first on, are under a low roof
  }
}
// Four wheels, two seats and some pipes: light, quick and at home on sand.
const PIPES = {
  wheels: [[-0.84, -1.22], [0.84, -1.22], [-0.84, 1.14], [0.84, 1.14]], middle: 0.5, turns: [1.5, 1.35, 0.85],
  droop: 0.33, bump: 0.27, damp: 0.9, top: 24, reverse: 10, pull: 13, grip: 1.42, steer: 0.66, rear: 0.2,
  hull: [[-0.55, 0.34, -1.6], [0.55, 0.34, -1.6], [-0.6, 0.34, 1.6], [0.6, 0.34, 1.6], [-0.4, 0.8, -1.55], [0.4, 0.8, -1.55], [-0.5, 1.05, 1.5], [0.5, 1.05, 1.5], [-0.5, 1.62, -0.05], [0.5, 1.62, -0.05], [-0.5, 1.62, 0.6], [0.5, 1.62, 0.6]]
}
export class Buggy extends Car {
  constructor(walls, home, name = 'Dune buggy', coat = 'f28a2e', board = false) {
    super('buggy', name, walls, home, [[-0.31, 0.46, 0.22], [0.31, 0.46, 0.22]], PIPES)
    this.word = 'Drive'; this.half = 0.98; this.long = 1.75; this.tall = 1.65; this.roof = 1.6; this.coat = coat; this.board = board
    this.entries = [[-1.25, 0.2], [1.25, 0.2], [0, 2.1]]
    this.view = { far: 5.4, high: 1.75 }
    this.sill = [0.68, 0.72]              // the edge one climbs over: how far out, how high
  }
}
