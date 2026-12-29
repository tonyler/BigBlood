import { Box3, Sphere, Vector3 } from '../../vendor/three.core.js'
import { sheet, round } from '../world/kit.js'
import * as parkour from '../world/parkour.js'
import * as race from '../world/race.js'
import * as fields from '../world/fields.js'
import { DODGE } from '../world/courts.js'
import { Ways } from './ways.js'

// The places of the mini games: half a second of drawing each. So that nobody waits for it and nothing
// stands still, a thread of its own draws the one that is chosen in the shop, while one still reads about it.
// It keeps nothing: a stage's shapes go to the graphics chip and are drawn anew for the next visit.
const MAPS = [...parkour.MAPS, ...race.MAPS, ...fields.PAINT, ...DODGE]
const KITS = {
  parkour: map => ({ kit: parkour.build(parkour.layOut(map), map.theme, map.key) }),
  race: map => ({ kit: race.build(map) }),
  fight: map => fields.build(map)
}
const IDLE = 30                                              // seconds until the thread goes home

// All one sees of a stage: { lists, about, signs, used }; with `bots` also the ways through it, for those who have to find them.
export function drawn({ kind, map }, bots = false) {
  const { kit, box, starts } = KITS[kind](map), used = sheet(kit.signs), lists = kit.take()
  return {
    lists, about: round(lists.position), used, signs: kit.signs.map(({ kit, at, ...s }) => s),
    ...bots && box && { ways: new Ways(kit.solids, box, map.at[1] - 2).packed() }
  }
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
      postMessage([n, { ...all, about: plainly(all.about) }], [...Object.values(all.lists), ...Object.values(all.ways ?? {}).filter(ArrayBuffer.isView)].map(l => l.buffer))
    })
  }
}

// On the page: what is chosen in the shop is made ready ahead. Without threads, or if this one breaks, a stage
// is drawn at the moment somebody steps on it, as graphics/arena.js does with all that is not ready.
export class Stages {
  constructor(games) { this.games = games; this.kept = []; this.coming = null; this.number = 0; this.worker = null }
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
  lost() { this.can = false; this.close() }
  take(number, all) {
    const stage = this.asked.find(a => a[0] === number)?.[1], [x, y, z, r, ...box] = all.about
    if (!stage) return
    stage.drawn = { ...all, about: [new Sphere(new Vector3(x, y, z), r), new Box3(new Vector3(...box.slice(0, 3)), new Vector3(...box.slice(3)))] }
    // The one before may still be wanted, more than that nobody needs.
    this.kept = [stage, ...this.kept.filter(s => s !== stage)]
    for (const s of this.kept.splice(2)) s.drawn = null
    if (this.coming?.number === number) { this.coming.done(); this.coming = null }
  }
}
