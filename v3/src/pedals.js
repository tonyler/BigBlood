// Gas and brake under the right thumb. It can roll from one pedal to the other without letting go, as a
// foot does, and two thumbs hold both. Slid up from the gas and let go there, the gas stays down: the lock.
const UP = 72, MISS = 12

export class Pedals {
  // `list`: [button, key] of the gas and of the brake. `lock(on)` keeps it going by itself, `locks()` says whether it may.
  constructor(list, { keys, at, lock, locks }) {
    Object.assign(this, { list, keys, lock, locks }); this.feet = new Map()
    for (const [b] of list) {
      b.addEventListener('pointerdown', a => {
        if (a.isTrusted) b.setPointerCapture(a.pointerId)
        lock(false); this.feet.set(a.pointerId, { on: b, from: at(a)[1], ready: false }); this.treads()
      })
      b.addEventListener('pointermove', a => {
        const foot = this.feet.get(a.pointerId)
        if (!foot) return
        const now = list.map(([o]) => o).find(o => o !== foot.on && !o.hidden && within(o.getBoundingClientRect(), a.clientX, a.clientY))
        if (now) { foot.on = now; foot.from = at(a)[1] }
        foot.ready = foot.on === list[0][0] && locks() && foot.from - at(a)[1] > UP
        this.treads()
      })
      for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(end, a => {
        const foot = this.feet.get(a.pointerId)
        if (!foot) return
        this.feet.delete(a.pointerId); this.treads()
        if (foot.ready && end === 'pointerup' && locks()) lock(true)
      })
    }
  }
  treads() {
    const feet = [...this.feet.values()]
    for (const [b, key] of this.list) {
      const on = feet.some(f => f.on === b)
      on ? this.keys.add(key) : this.keys.delete(key)
      b.classList.toggle('down', on); b.classList.toggle('ready', feet.some(f => f.on === b && f.ready))
    }
  }
  // Whoever gets out or looks away stands on nothing.
  off() { if (this.feet.size) { this.feet.clear(); this.treads() } }
}
const within = (r, x, y) => r.width > 0 && x > r.left - MISS && x < r.right + MISS && y > r.top - MISS && y < r.bottom + MISS
