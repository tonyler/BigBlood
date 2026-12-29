// Which of the thousands of things in the world need a look. Most lie where the village put them and
// nobody has touched them: those are only found by their place. The others are few and in a list of
// their own, and of these only what moves right now is worked out. Nobody walks through all of them
// in a picture; `tests/things.test.js` sees to that.
const CELL = 4, { floor } = Math
const key = (a, b) => (a + 4096) * 8192 + b + 4096, all = new WeakMap()

class Things {
  constructor(items) {
    this.items = items; this.count = items.length
    this.cells = new Map(); this.roused = []; this.awake = []
    items.forEach((o, i) => { o.home = this; o.index = i; o.awake = false; o.cell = null; if (o.quiet) this.lay(o); else { this.roused.push(o); this.wake(o) } })
  }
  lay(o) {
    const k = key(floor(o.at.x / CELL), floor(o.at.z / CELL)), cell = this.cells.get(k)
    if (cell) cell.push(o); else this.cells.set(k, [o])
    o.cell = this.cells.get(k)
  }
  // Something happens to it.
  wake(o) {
    if (o.cell) { o.cell.splice(o.cell.indexOf(o), 1); o.cell = null; this.roused.push(o) }
    if (!o.awake) { o.awake = true; this.awake.push(o) }
  }
  // Does something to all that is awake; what answers `true` goes to sleep.
  each(what) {
    const { awake } = this, had = awake.length
    let n = 0
    for (let i = 0; i < had; i++) { const o = awake[i]; if (what(o)) o.awake = false; else awake[n++] = o }
    awake.splice(n, had - n)
  }
  // What nobody has touched yet, in the squares that `far` reaches.
  around(x, z, far, what) {
    const a = floor((x - far) / CELL), b = floor((x + far) / CELL), c = floor((z - far) / CELL), d = floor((z + far) / CELL)
    for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const cell = this.cells.get(key(i, j)); if (cell) for (const o of cell) what(o) }
  }
  indexOf(o) { return o.home === this ? o.index : this.items.indexOf(o) }
}
// The list for these items, made when it is first asked for, and again when there are more of them.
export function things(items) {
  let t = all.get(items)
  if (!t || t.count !== items.length) all.set(items, t = new Things(items))
  return t
}
