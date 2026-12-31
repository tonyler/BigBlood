// The shapes of houses, ruins and caves are long lists of numbers, some seventy million bytes. The
// graphics chip has its own copy of what is in the picture, so the page keeps none: here each shape
// lies pressed together, less than a tenth as long, and is unfolded only when somebody comes near. What nobody
// has looked at for a while leaves the chip as well.
//
// THE RULE: whoever adds something big to the world gives it to `keep`. See tests/stowed.test.js.
const NAMES = ['position', 'normal', 'tint', 'look'], IDLE = 40, SOON = 2, FRAMES = 20, now = () => performance.now() / 1000
// What only throws a shadow has no more than its places.
const parts = g => [...NAMES.map(k => [k, g.attributes[k]]).filter(([, a]) => a), ['index', g.index]]

export class Stowed {
  // `worker` does the pressing, see stower.js; without one everything stays as it is.
  constructor(worker = null) {
    this.worker = worker; this.all = new Map(); this.asked = new Map(); this.count = 0; this.next = 0; this.frame = 0; this.failed = !worker
    if (worker) {
      this.awake = worker.awake
      // It says that it is there before anything is entrusted to it.
      worker.onmessage = ({ data: [n, lists] }) => { if (!n) { this.awake = true; return } const back = this.asked.get(n); this.asked.delete(n); back(lists) }
      worker.onerror = () => { this.failed = true }
    }
  }
  // Looks after a shape from now on; `off`: nobody is near it yet, so it is put away at once.
  // `stays`: once on the chip it stays there, for it is seen from everywhere.
  // `lists`: it has them. `up`: the chip has them. `pressed`: here they lie small.
  keep(g, { off = false, stays = false } = {}) {
    if (!this.worker || this.all.has(g) || g.attributes.position.count < 500) return g
    const o = { g, stays, lists: true, up: false, pressed: null, busy: false, used: 0, frame: 0, sent: 0, size: parts(g).reduce((s, [, a]) => s + a.array.byteLength, 0) }
    this.all.set(g, o)
    const all = parts(g)
    for (const [, a] of all) a.onUpload(() => { if (++o.sent === all.length) { o.sent = 0; o.up = true; if (o.lists) this.let(o) } })
    if (off) this.let(o)
    return g
  }
  ask(open, lists, back) { this.asked.set(++this.count, back); this.worker.postMessage([this.count, open, lists], open ? [] : Object.values(lists).map(l => l.buffer)) }
  // The page lets go of its lists; the first time they are pressed.
  let(o) {
    if (this.failed || !this.awake) return
    const lists = Object.fromEntries(parts(o.g).map(([k, a]) => [k, a.array]))
    for (const [, a] of parts(o.g)) a.array = null
    o.lists = false
    if (o.pressed || o.busy) return
    o.busy = true
    this.ask(false, lists, small => { o.pressed = small; o.busy = false; for (const f of o.then?.splice(0) ?? []) f() })
  }
  // Its lists once more, for whoever makes something else of them.
  lists(g, what) {
    const o = this.all.get(g)
    if (!o || o.lists) { what(Object.fromEntries(parts(g).map(([k, a]) => [k, a.array])), false); return }
    if (o.pressed) this.ask(true, o.pressed, lists => what(lists, true))
    else (o.then ??= []).push(() => this.lists(g, what))
  }
  // Whether it can be drawn now, without calling for it.
  here(g) { const o = this.all.get(g); return !o || o.up || o.lists }
  // Whether it can be drawn; if not, it soon can. To be asked for as long as it is in the picture.
  ready(g) {
    const o = this.all.get(g)
    if (!o) return true
    o.used = now(); o.frame = this.frame
    if (o.up || o.lists) return true
    if (o.pressed && !o.busy) {
      o.busy = true
      this.ask(true, o.pressed, lists => { for (const [k, a] of parts(g)) a.array = lists[k]; o.lists = true; o.busy = false; o.used = now(); o.frame = this.frame })
    }
    return false
  }
  // It is gone for good: here and on the chip.
  forget(g) { const o = this.all.get(g); if (o) o.then = null; this.all.delete(g); g.dispose() }
  // Asked every frame, does something once in a while: puts away what nobody asked for lately.
  tidy() {
    this.frame++
    if (this.failed) return
    const t = now()
    this.next ||= t + 3
    if (t < this.next) return
    this.next = t + 0.25
    let some = 4                      // lists given away in one go: the work is the other thread's
    for (const o of this.all.values()) {
      if (o.busy || o.used && t - o.used < SOON) continue
      // Unfolded for somebody who then ran on: `ready` was not asked since, so its lists only lie about.
      // Counted in frames as well: where one takes seconds, it would go before it was ever drawn.
      if (o.lists && o.pressed && !o.up && this.frame - o.frame > FRAMES) { this.let(o); continue }
      if (o.used && t - o.used < IDLE) continue
      if (o.lists) { this.let(o); if (!--some) return; continue }
      if (o.up && o.pressed && !o.stays) { o.up = false; o.sent = 0; o.g.dispose(); return }
    }
  }
  // How many bytes: in lists, pressed, on the chip.
  report() {
    const out = { shapes: this.all.size, all: 0, lists: 0, pressed: 0, chip: 0 }
    for (const o of this.all.values()) { out.all += o.size; if (o.lists) out.lists += o.size; if (o.up) out.chip += o.size; if (o.pressed) for (const [, l] of Object.values(o.pressed)) out.pressed += l.byteLength }
    return out
  }
}
// The thread itself, started early; it may say that it is there before anybody listens.
export const stower = () => {
  try {
    new CompressionStream('deflate-raw')
    const worker = new Worker(new URL('./stower.js', import.meta.url), { type: 'module' })
    worker.onmessage = () => { worker.awake = true }
    return worker
  } catch { return null }
}
