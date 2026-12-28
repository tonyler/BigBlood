// A game controller, Xbox, PlayStation, Switch or alike, as browsers describe it: the same
// numbers for the same places on all of them. Read once a frame.
const { hypot, min, max, abs, sign } = Math
export const BUTTONS = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'menu', 'ls', 'rs', 'up', 'down', 'left', 'right']
// Sticks never rest exactly in the middle, and few reach the very edge.
const REST = 0.17, FULL = 0.94
// Radians a second at the edge, and how much faster after a moment there: slow to aim, quick to turn round.
const TURN = 2.5, NOD = 1.55, RUSH = 0.75
// A trigger counts as pressed from here, and as let go from there.
const PULL = 0.45, EASE = 0.3

// The two numbers of a stick as one push: none near the middle, whole near the edge.
export function push(x = 0, y = 0) {
  const far = hypot(x, y)
  if (!(far > REST)) return [0, 0, 0]
  const k = min(1, (far - REST) / (FULL - REST))
  return [x / far * k, y / far * k, k]
}
// Whose letters are on the buttons.
export const family = id => /054c|sony|playstation|dualsense|dualshock|wireless controller/i.test(id) && !/xbox/i.test(id) ? 'play' : /057e|nintendo|joy-?con|switch/i.test(id) ? 'switch' : 'xbox'

export class Pad {
  constructor(all = () => navigator.getGamepads?.() ?? []) {
    this.all = all
    this.one = null            // the controller in use
    this.family = 'xbox'; this.strange = false
    this.held = new Set(); this.hit = new Set(); this.freed = new Set()
    this.rush = 0; this.wait = 0
    this.still()
  }
  still() { this.side = this.ahead = this.turn = this.nod = this.lt = this.rt = this.aside = 0; this.step = null; this.busy = false }
  read(dt) {
    let one = null, found = []
    try { found = [...this.all()].filter(p => p && p.connected !== false) } catch { /* some pages may not ask */ }
    this.strange = found.length > 0 && !found.some(p => p.mapping === 'standard')
    // With two of them, the one that is touched is meant.
    const alive = p => p.buttons.some(b => b.value > PULL || b.pressed) || push(p.axes[0], p.axes[1])[2] > 0.3 || push(p.axes[2], p.axes[3])[2] > 0.3
    for (const p of found) if (p.mapping === 'standard' && (!one || alive(p) && !alive(one) || p.index === this.one?.index && alive(p) >= alive(one))) one = p
    this.hit.clear(); this.freed.clear(); this.still()
    this.one = one
    if (!one) { this.held.clear(); return this }
    this.family = family(one.id)
    BUTTONS.forEach((name, i) => {
      const b = one.buttons[i], was = this.held.has(name), now = !!b && (i === 6 || i === 7 ? b.value > (was ? EASE : PULL) : b.pressed)
      if (now && !was) { this.held.add(name); this.hit.add(name) } else if (!now && was) { this.held.delete(name); this.freed.add(name) }
    })
    const [x, y, far] = push(one.axes[0], one.axes[1]), [u, w, way] = push(one.axes[2], one.axes[3])
    this.side = x; this.ahead = -y; this.aside = u
    this.lt = one.buttons[6]?.value ?? 0; this.rt = one.buttons[7]?.value ?? 0
    if (this.lt < 0.06) this.lt = 0
    if (this.rt < 0.06) this.rt = 0
    // Fine near the middle, for aiming.
    this.rush = way > 0.96 ? min(1, this.rush + dt / 0.4) : 0
    const fine = way * way * 0.75 + way * 0.25, k = way ? fine / way * dt * (1 + RUSH * this.rush) : 0
    this.turn = u * k * TURN; this.nod = w * k * NOD
    this.busy = this.held.size > 0 || far > 0.25 || way > 0.25
    this.walk(dt)
    return this
  }
  // One step at a time through a menu; held, it goes on by itself.
  walk(dt) {
    const { held } = this
    let x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0), y = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0)
    if (!x && !y) { if (abs(this.side) > 0.55 || abs(this.ahead) > 0.55) { if (abs(this.side) > abs(this.ahead)) x = sign(this.side); else y = -sign(this.ahead) } }
    const way = x || y ? x + ',' + y : ''
    this.wait = max(0, this.wait - dt)
    if (way && (way !== this.way || !this.wait)) { this.step = [x, y]; this.wait = way === this.way ? 0.13 : 0.38 }
    this.way = way
  }
  // Felt in the hands, where the controller can.
  shake(hard, time = 160) {
    const k = min(1, max(0, hard))
    try { this.one?.vibrationActuator?.playEffect?.('dual-rumble', { duration: time, strongMagnitude: k * 0.8, weakMagnitude: k })?.catch?.(() => {}) } catch { /* not this one */ }
  }
}

// Crouching: held, it lasts as long as the button; a tap stays down until the next tap, or
// until the dog has something better to do.
const TAP = 0.26
export class Low {
  constructor() { this.stays = false; this.was = false; this.undo = false; this.time = 0 }
  read(down, ends, dt) {
    if (down && !this.was) { this.undo = this.stays; this.stays = false; this.time = 0 }
    this.time += dt
    if (!down && this.was && !this.undo && this.time < TAP) this.stays = true
    if (ends) this.stays = false
    this.was = down
    return down && !this.undo || this.stays
  }
}
