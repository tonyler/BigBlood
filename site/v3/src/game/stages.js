import { Box3, Sphere, Vector3 } from '../../vendor/three.core.js'
import { sheet, round } from '../world/kit.js'
import * as parkour from '../world/parkour.js'
import * as race from '../world/race.js'
import * as fields from '../world/fields.js'
import { DODGE } from '../world/courts.js'
import { SLOPES } from '../world/slopes.js'
import { PITCHES } from '../world/pitches.js'
import * as mailruns from '../world/mailruns.js'
import * as snowfield from '../world/snowfield.js'
import { Ways } from './ways.js'
import { daylight } from '../world/daylight.js'

// The places of the mini games: half a second of drawing each. So that nobody waits for it and nothing
// stands still, a thread of its own draws the one that is chosen in the shop, while one still reads about it.
// It keeps nothing: a stage's shapes go to the graphics chip and are drawn anew for the next visit.
export const MAPS = [...parkour.MAPS, ...race.MAPS, ...fields.PAINT, ...DODGE, ...SLOPES, ...PITCHES, ...mailruns.RUNS]
const KITS = {
  parkour: map => ({ kit: parkour.build(parkour.layOut(map), map.theme, map.key) }),
  race: map => ({ kit: race.build(map) }),
  sled: map => ({ kit: snowfield.build(map) }),
  mail: map => ({ kit: mailruns.build(map) }),
  fight: map => fields.build(map)
}
const PATCH = 45                                             // metres
const IDLE = 30                                              // seconds until the thread goes home

// All one sees of a stage: { lists, about, signs, used }, and how light it is inside where there is an inside
// (see world/daylight.js); with `bots` also the ways through it, for those who have to find them.
export function drawn({ kind, map }, bots = false) {
  const { kit, box, starts } = KITS[kind](map), used = sheet(kit.signs), lists = kit.take()
  return {
    lists, patches: patched(lists), about: round(lists.position), used, signs: kit.signs.map(({ kit, at, spot, way, ...s }) => s),
    ...box && { day: daylight(kit.solids, box) },
    ...bots && box && { ways: new Ways(kit.solids, box, map.at[1] - 2).packed() }
  }
}
// Puts the triangles in order of where they are, so that what is behind one's back is not drawn, and the sun
// need only look at what is near. One after the other: [first, how many, the ball around them].
export function patched({ position: p, index }) {
  const at = new Map(), n = index.length / 3, own = new Uint16Array(n), sizes = []
  for (let i = 0; i < n; i++) {
    const a = index[i * 3] * 3, key = Math.floor(p[a] / PATCH) * 4096 + Math.floor(p[a + 2] / PATCH)
    let k = at.get(key)
    if (k === undefined) { at.set(key, k = sizes.length); sizes.push(0) }
    own[i] = k; sizes[k]++
  }
  // In rows that wind through the place, so that neighbours mostly stand next to each other in the list too.
  const from = [], out = new index.constructor(index.length), rows = [...at].map(([key, k]) => { const x = Math.floor((key + 2048) / 4096); return [x, key - x * 4096, k] })
  rows.sort((a, b) => a[0] - b[0] || (a[0] & 1 ? b[1] - a[1] : a[1] - b[1]))
  rows.reduce((sum, [, , k]) => (from[k] = sum, sum + sizes[k]), 0)
  const next = [...from], boxes = sizes.map(() => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9])
  for (let i = 0; i < n; i++) {
    const k = own[i], to = next[k]++ * 3, b = boxes[k]
    for (let c = 0; c < 3; c++) {
      const v = out[to + c] = index[i * 3 + c]
      for (let q = 0; q < 3; q++) { const x = p[v * 3 + q]; if (x < b[q]) b[q] = x; if (x > b[q + 3]) b[q + 3] = x }
    }
  }
  index.set(out)
  return rows.map(([, , k]) => [k, boxes[k]]).map(([k, b]) => [from[k] * 3, sizes[k] * 3, (b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2, Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / 2])
}
// The patches that count, as few pieces of the list: [first, how many]. Every piece is a call to the graphics
// chip, so with more than `most` the smallest gaps between them are drawn along.
export function joined(patches, counts, most) {
  const runs = []
  for (const p of patches) {
    if (!counts(p)) continue
    const last = runs.at(-1), [first, many] = p
    if (last && last[0] + last[1] === first) last[1] += many; else runs.push([first, many])
  }
  while (runs.length > most) {
    let k = 1, least = Infinity
    for (let i = 1; i < runs.length; i++) { const gap = runs[i][0] - runs[i - 1][0] - runs[i - 1][1]; if (gap < least) { least = gap; k = i } }
    runs[k - 1][1] = runs[k][0] + runs[k][1] - runs[k - 1][0]; runs.splice(k, 1)
  }
  return runs
}
const plainly = ([{ center: c, radius }, { min, max }]) => [c.x, c.y, c.z, radius, min.x, min.y, min.z, max.x, max.y, max.z]

if (typeof WorkerGlobalScope === 'function' && self instanceof WorkerGlobalScope) {
  // Only what was asked for last is still wanted.
  let next = null
  onmessage = ({ data }) => {
    const idle = !next
    next = data
    if (idle) setTimeout(() => {
      const [n, kind, map] = next, all = drawn({ kind, map: MAPS[map] }, true)
      next = null
      postMessage([n, { ...all, about: plainly(all.about) }], [...Object.values(all.lists), ...Object.values(all.ways ?? {}).filter(ArrayBuffer.isView), ...all.day ? [all.day.bytes] : []].map(l => l.buffer))
    })
  }
}

// On the page: what is chosen in the shop is made ready ahead. Without threads, or if this one breaks, a stage
// is drawn at the moment somebody steps on it, as graphics/arena.js does with all that is not ready.
export class Stages {
  // `writer` paints their signs, see graphics/signwriter.js.
  constructor(games, writer = null) { this.games = games; this.writer = writer; this.kept = []; this.coming = null; this.number = 0; this.worker = null }
  ready(kind, map) { return !this.can || !!this.games[kind].get(map).drawn }
  get can() { return this.can_ ??= typeof document === 'object' && typeof Worker === 'function' }
  set can(can) { this.can_ = can }
  // Done when it is there, or when something else was asked for meanwhile.
  want(kind, map) {
    const stage = this.games[kind].get(map)
    if (this.ready(kind, map)) return Promise.resolve()
    if (this.coming?.stage === stage) return this.coming.there
    this.coming?.done()
    const coming = this.coming = { stage, number: ++this.number }
    coming.there = new Promise(done => { coming.done = done })
    this.asked = [...this.asked ?? [], [coming.number, stage]].slice(-4)
    try { this.open().postMessage([coming.number, stage.kind, MAPS.indexOf(map)]) } catch { this.lost() }
    return coming.there
  }
  open() {
    clearTimeout(this.off); this.off = setTimeout(() => this.close(), IDLE * 1000)
    if (this.worker) return this.worker
    const worker = this.worker = new Worker(new URL('./stages.js', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => this.take(...data)
    worker.onerror = () => this.lost()
    return worker
  }
  close() { clearTimeout(this.off); this.worker?.terminate(); this.worker = null; this.coming?.done(); this.coming = null }
  lost() { this.can = false; this.close(); this.writer?.letter() }
  take(number, all) {
    const stage = this.asked.find(a => a[0] === number)?.[1], [x, y, z, r, ...box] = all.about
    // Whatever was asked before it does not come any more.
    this.asked = this.asked.filter(a => a[0] > number)
    if (!stage) return
    const there = picture => {
      stage.drawn?.picture?.close?.()
      stage.drawn = { ...all, picture, about: [new Sphere(new Vector3(x, y, z), r), new Box3(new Vector3(...box.slice(0, 3)), new Vector3(...box.slice(3)))] }
      // The one before may still be wanted, more than that nobody needs.
      this.kept = [stage, ...this.kept.filter(s => s !== stage && s.drawn)]
      for (const s of this.kept.splice(2)) { s.drawn?.picture?.close?.(); s.drawn = null; this.games[s.kind]?.forgets?.(s.map) }
      if (this.coming?.number === number) { this.coming.done(); this.coming = null }
    }
    if (this.writer) this.writer.sheet(all.signs, all.used).then(there); else there(null)
  }
}
