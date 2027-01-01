// The one big tennis ball of the Fetch Cup, and nothing but the ball: where it is a tick later, given who is near it.
// The referee moves it, and every page moves its own copy the same way from what the referee last said, so that
// a push is felt at once and still everybody has the same ball. So nothing in here comes from a clock, from chance
// or from the picture.
//
// A ball is { x, y, z, vx, vy, vz }, counted from the middle of the pitch. A pitch, see world/pitches.js, is
//   long, wide    half of each, to the boards; `corner` how much is cut off each corner
//   goal          [half its width, its height, how deep it is]
//   r             the ball's radius; `g` how heavy everything is, `hop` what a bounce keeps, `drag` what the ground takes
//   posts         round things in the way: [x, z, radius, height]
//   boxes         square things in the way: [x, z, half in x, half in z, height]
//
// Who may touch it is { x, y, z, vx, vy, vz, yaw, pitch, kart, swing, power, age, o }: where it stands and how fast it
// goes, and its last kick: the number, how hard, and how many ticks ago. `o.used` is the last kick the ball has felt.
const { sin, cos, abs, min, max, hypot, exp, sign } = Math
export const TICK = 1 / 60
export const ROOF = 11                                        // nothing gets out over the boards
export const LATE = 12                                        // a kick still meets the ball so many ticks later
const POST = 0.09, WALL = 0.74, DOG = 0.3, FAST = 32
const clamp = (v, lo, hi) => min(hi, max(lo, v))

export const fresh = (y = 4) => ({ x: 0, y, z: 0, vx: 0, vy: 0, vz: 0 })

// Off a surface whose way out is (nx, ny, nz), `deep` metres of it inside. Says how hard it met it.
function off(b, nx, ny, nz, deep, keep) {
  b.x += nx * deep; b.y += ny * deep; b.z += nz * deep
  const v = b.vx * nx + b.vy * ny + b.vz * nz
  if (v >= 0) return 0
  const by = -v * (1 + (v < -0.9 ? keep : 0))
  b.vx += nx * by; b.vy += ny * by; b.vz += nz * by
  return -v
}
// What stands still on a pitch gives way to nothing: boards, corners, goals, posts and boxes, for a ball and for a buggy
// alike (that one is a round thing with its middle `y` above the grass, which never rises). Says how hard it was.
export function hems(b, p, r, keep = WALL) {
  const [gw, gh, gd] = p.goal, L = p.long, W = p.wide
  let hard = 0
  const hit = (...a) => { hard = max(hard, off(b, ...a, keep)) }
  const ax = abs(b.x), az = abs(b.z), sx = b.x < 0 ? -1 : 1, sz = b.z < 0 ? -1 : 1
  if (ax > L) {
    // In the goal: a net on three sides and above.
    if (ax > L + gd - r) hard = max(hard, off(b, -sx, 0, 0, ax - (L + gd - r), 0.15))
    if (az > gw - r) hard = max(hard, off(b, 0, 0, -sz, az - (gw - r), 0.15))
    if (b.y > gh - r && b.y < gh + r) hard = max(hard, off(b, 0, -1, 0, b.y - (gh - r), 0.15))
    else if (b.y >= gh + r) hit(-sx, 0, 0, ax - L + r)
  } else {
    if (az > W - r) hit(0, 0, -sz, az - W + r)
    if (ax > L - r && !(az < gw && b.y < gh)) hit(-sx, 0, 0, ax - L + r)
    const over = (ax + az - (L + W - p.corner)) / Math.SQRT2 + r
    if (over > 0) hit(-sx / Math.SQRT2, 0, -sz / Math.SQRT2, over)
  }
  if (ax > L - r - POST && ax < L + r + POST) {
    // The two posts, and the bar over them.
    for (const s of [-1, 1]) { const dx = b.x - sx * L, dz = b.z - s * gw, d = hypot(dx, dz) || 1e-6; if (d < r + POST && b.y < gh + r) hit(dx / d, 0, dz / d, r + POST - d) }
    if (az < gw) { const dx = b.x - sx * L, dy = b.y - gh, d = hypot(dx, dy) || 1e-6; if (d < r + POST) hit(dx / d, dy / d, 0, r + POST - d) }
  }
  for (const [x, z, pr, h] of p.posts) {
    const dx = b.x - x, dz = b.z - z, d = hypot(dx, dz) || 1e-6
    if (d > r + pr || b.y > h + r) continue
    if (b.y > h && d < pr) hit(0, 1, 0, h + r - b.y)
    else if (b.y > h) { const k = pr / d, ex = dx - dx * k, ey = b.y - h, ez = dz - dz * k, e = hypot(ex, ey, ez) || 1e-6; if (e < r) hit(ex / e, ey / e, ez / e, r - e) }
    else hit(dx / d, 0, dz / d, r + pr - d)
  }
  for (const [x, z, hx, hz, h] of p.boxes) {
    const dx = b.x - x, dz = b.z - z, cx = clamp(dx, -hx, hx), cz = clamp(dz, -hz, hz), cy = min(b.y, h), ex = dx - cx, ey = b.y - cy, ez = dz - cz, e = hypot(ex, ey, ez)
    if (e >= r) continue
    if (e > 1e-6) hit(ex / e, ey / e, ez / e, r - e)
    else if (h - b.y < min(hx - abs(dx), hz - abs(dz))) hit(0, 1, 0, h - b.y + r)
    else if (hx - abs(dx) < hz - abs(dz)) hit(sign(dx) || 1, 0, 0, hx - abs(dx) + r)
    else hit(0, 0, sign(dz) || 1, hz - abs(dz) + r)
  }
  return hard
}

// A dog runs into it: the ball goes on a little quicker than the dog, and mostly where the dog is going.
function paws(b, r, a) {
  const y = clamp(b.y, a.y + 0.22, a.y + 0.72), dx = b.x - a.x, dy = b.y - y, dz = b.z - a.z, d = hypot(dx, dy, dz) || 1e-6, deep = r + DOG - d
  if (deep <= 0) return 0
  let nx = dx / d, ny = dy / d, nz = dz / d
  b.x += nx * deep; b.y += ny * deep; b.z += nz * deep
  const go = hypot(a.vx, a.vz)
  if (go > 1) { nx += 0.55 * a.vx / go; nz += 0.55 * a.vz / go; const l = hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l }
  const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz
  if (v >= 0) return 0
  // What comes flying at a dog drops in front of its paws, what it runs into goes on ahead of it.
  const by = -v * (v < -5 ? 1.2 : 1.32)
  b.vx += nx * by; b.vy += ny * by; b.vz += nz * by
  return -v
}
// A buggy hits it: harder, and with a little lift, away from the middle of the buggy.
const HALF = 0.62, LONG = 0.95, TALL = 0.95
function bonnet(b, r, a) {
  const s = sin(a.yaw), c = cos(a.yaw), dx = b.x - a.x, dz = b.z - a.z, along = dx * s - dz * c, side = dx * c + dz * s, up = b.y - a.y
  const px = clamp(side, -HALF, HALF), py = clamp(up, 0.15, TALL), pz = clamp(along, -LONG, LONG)
  let ex = side - px, ey = up - py, ez = along - pz, d = hypot(ex, ey, ez)
  if (d >= r) return 0
  if (d < 1e-5) { ex = 0; ey = 1; ez = 0; d = 1e-5 } else { ex /= d; ey /= d; ez /= d }
  let nx = ex * c + ez * s, ny = ey, nz = ex * s - ez * c
  b.x += nx * (r - d); b.y += ny * (r - d); b.z += nz * (r - d)
  const v = (b.vx - a.vx) * nx + b.vy * ny + (b.vz - a.vz) * nz
  if (v >= 0) return 0
  const l = hypot(dx, dz) || 1
  nx += 0.5 * dx / l; nz += 0.5 * dz / l
  const m = hypot(nx, ny, nz) || 1, by = -v * 1.5
  b.vx += nx / m * by; b.vy += ny / m * by + min(4, 0.2 * by); b.vz += nz / m * by
  return -v
}
// Whether the ball is where a dog's kick reaches: near, and not behind it.
export function near(b, r, a) {
  const dx = b.x - a.x, dz = b.z - a.z, dy = b.y - (a.y + 0.42), flat = hypot(dx, dz)
  return hypot(dx, dy, dz) < r + 1.05 && (flat < 0.3 || (dx * sin(a.yaw) - dz * cos(a.yaw)) / flat > -0.2)
}
// Where a kick sends it: where the dog looks, higher the higher it looks, and some of its own run with it.
export function kicks(b, r, a) {
  const tilt = clamp(0.24 + a.pitch * 1.05, b.y > a.y + 1.05 ? -0.5 : 0.03, 1.1), v = 7.5 + 11 * a.power, c = cos(tilt) * v
  b.vx = sin(a.yaw) * c + a.vx * 0.5; b.vz = -cos(a.yaw) * c + a.vz * 0.5; b.vy = sin(tilt) * v + 0.4
  if (b.y < r + 0.02) b.y = r + 0.02
}

// One tick. `told(what, hard, who)` hears what the ball ran into: 'kick', 'touch', 'bounce', 'board'.
export function rolls(b, p, who, told = null) {
  const r = p.r
  for (const a of who) if (!a.kart && a.swing !== a.o.used && a.age <= LATE && near(b, r, a)) { a.o.used = a.swing; kicks(b, r, a); told?.('kick', a.power, a) }
  const n = max(1, Math.ceil(hypot(b.vx, b.vy, b.vz) * TICK / (r * 0.45))), h = TICK / n
  for (let i = 0; i < n; i++) {
    b.vy -= p.g * h
    b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h
    let pushed = null
    for (const a of who) {
      const dx = b.x - a.x, dz = b.z - a.z
      if (dx * dx + dz * dz > (r + 1.3) * (r + 1.3)) continue
      const hard = a.kart ? bonnet(b, r, a) : paws(b, r, a)
      if (hard > 0) { pushed = a; told?.('touch', hard, a) }
    }
    const wall = hems(b, p, r)
    if (wall > 0) told?.('board', wall, null)
    if (b.y > ROOF - r) off(b, 0, -1, 0, b.y - (ROOF - r), 0.5)
    if (b.y < r) { const hard = off(b, 0, 1, 0, r - b.y, p.hop); if (hard > 1.2) told?.('bounce', hard, null) }
    // Between a nose and the boards there is no room: it slips out upwards.
    if (pushed && wall > 0) b.vy = max(b.vy, 3.2)
  }
  // The ground and the air slow it down.
  const low = b.y < r + 0.02, k = exp(-TICK * (low ? p.drag : 0.12)), v = hypot(b.vx, b.vz), still = low ? max(0, 1 - 0.5 * TICK / max(v, 1e-6)) : 1
  b.vx *= k * still; b.vz *= k * still; if (!low) b.vy *= k
  const all = hypot(b.vx, b.vy, b.vz)
  if (all > FAST) { const f = FAST / all; b.vx *= f; b.vy *= f; b.vz *= f }
}
// Whose goal it is in, all of it: 0 when the team that plays towards +x has scored, 1 for the other one, else -1.
export function scored(b, p) { return abs(b.x) > p.long + p.r && abs(b.z) < p.goal[0] && b.y < p.goal[1] ? b.x > 0 ? 0 : 1 : -1 }
// Where it will be in so many seconds if nobody touches it: near enough for a dog to run there.
export function soon(b, p, t) {
  const v = hypot(b.vx, b.vz), d = b.y > p.r + 0.3 ? 0.15 : p.drag, k = (1 - exp(-d * t)) / d
  const edge = (w, most) => abs(w) > most ? sign(w) * (2 * most - min(abs(w), 2 * most)) : w
  return v < 0.05 ? [b.x, b.z] : [edge(b.x + b.vx * k, p.long - p.r), edge(b.z + b.vz * k, p.wide - p.r)]
}
