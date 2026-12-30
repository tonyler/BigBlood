import './quiet.js'
import { Company } from '../src/company.js'
import { Judge } from '../server/judge.js'
import { world } from '../server/world.js'
import { Doing } from '../src/character/moves.js'
import { Heart } from '../src/game/heart.js'
import { HELD, Hand, LOOSE, REST, laid, stock } from '../src/game/items.js'
import { Rides } from '../src/game/rides.js'
import { Spots } from '../src/game/spots.js'
import { SPEAKS } from '../src/game/steps.js'
import { Walker } from '../src/game/walker.js'
import { Thicket } from '../src/world/flora.js'
import { ground } from '../src/world/terrain.js'

// A referee and whole pages in one process, on lines as slow and uneven as wanted and on a clock the
// test turns. Everything is the game's own, only the line between is played.
export const valley = Object.assign(world(), { ground }), DT = 1 / 60
const EPOCH = 1.8e9
export class Lines {
  // `late()`: seconds one way.
  constructor({ late = () => 0.05, most } = {}) {
    this.now = 0; this.late = late; this.post = []; this.lines = new Map(); this.pages = []; this.shut = false; this.count = 0; this.tick = 0
    this.judge = new Judge(valley, (id, m) => { const l = this.lines.get(id) ?? this.joining; if (l && m.t === 'you') { this.lines.set(id, l); l.id = id } l?.post(m instanceof Uint8Array ? m.slice().buffer : JSON.stringify(m)) }, () => EPOCH + this.now, most)
  }
  // What a browser calls WebSocket.
  Line(net) {
    return class {
      constructor(url) { Object.assign(this, { url, readyState: 0, last: [0, 0], net }); net.later(this, 1, () => { const ask = new URL(url).searchParams; if (net.shut) { this.ends(1006); return } if (ask.get('v') !== String(net.speaks ?? SPEAKS)) { this.ends(4001); return } this.readyState = 1; net.joining = this; if (!net.judge.join(ask.get('name'), ask.get('key') ?? '')) this.ends(1013); net.joining = null }) }
      post(data) { net.bytes = (net.bytes ?? 0) + (data.byteLength ?? data.length); net.later(this, 0, () => { if (this.readyState === 1) this.onmessage({ data }) }) }
      send(data) { const d = typeof data === 'string' ? data : data instanceof ArrayBuffer ? data.slice(0) : data.slice().buffer; net.later(this, 1, () => { if (d === '{"t":"bye"}') net.judge.leave(this.id, false); else if (this.id && net.lines.get(this.id) === this && !net.judge.hear(this.id, typeof d === 'string' ? d : new Uint8Array(d))) this.breaks(1008) }) }
      close() { this.breaks(1000) }
      breaks(code = 1006) { if (this.readyState === 3) return; if (this.id && net.lines.get(this.id) === this) { net.judge.leave(this.id, code === 1006); net.lines.delete(this.id) } this.ends(code) }
      ends(code) { this.readyState = 3; this.onclose?.({ code }) }
    }
  }
  later(line, way, does) { const at = line.last[way] = Math.max(line.last[way], this.now + this.late(line.page)); this.post.push([at, this.count++, does]) }
  // A page as main.js puts it together.
  page(name = 'Rex') {
    const walls = valley.walls.slice(); walls.blocks = valley.walls.blocks
    const walker = new Walker(walls), { town } = valley, items = stock(); items.push(...laid(town.wares))
    const hand = new Hand(items, walls), rides = new Rides(walls), spots = new Spots(town), trees = new Thicket(walls), acting = new Doing(), run = Object.assign(Object.create(valley.course), { events: [], t: 0 }), heart = new Heart(null), page = { name, walker, items, hand, rides, spots, heart, pads: {}, press: {}, run, side: 0, ahead: 0, door: null, states: [] }
    Object.assign(walker, valley.start)
    const company = page.company = new Company({ walker, hand, items, rides, spots, guests: { keep() {}, list: new Map() }, status() {}, floorAt: () => 'grass', referee: { at: 'ws://here/valley/any' }, Line: this.Line(this) })
    page.net = company.net; page.say = s => page.states.push(s); company.net.on.status = page.say
    company.door = left => { page.door = left; heart.until = heart.time + left }
    page.hold = i => { const o = items[i]; if (hand.held || o.state !== REST && o.state !== LOOSE) return false; o.state = HELD; hand.held = o; return true }
    page.frame = () => {
      walker.now = company.now(); company.before(DT); hand.pair = null
      trees.update(walker.x, walker.z); spots.update(walker, DT); rides.update(DT, walker, page.pads); heart.update(DT, walker, company.friends, rides.list)
      run.update(company.now(), walker, DT)
      walker.update(DT, page.side, page.ahead, 0, 0); company.settle([], DT)
      hand.update(walker, 1, DT, page.press); page.press = {}
      company.after(DT, { ...acting.read(walker, hand, DT), touch: heart.touch })
    }
    company.net.open({ name, look: {} }); this.pages.push(page)
    return page
  }
  mail() { for (;;) { const due = this.post.filter(([at]) => at <= this.now).sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (!due.length) return; this.post = this.post.filter(([at]) => at > this.now); for (const [, , does] of due) does() } }
  at(page) { return this.judge.players.get(page.net.id) }
  run(seconds, play) {
    for (let n = 0; n < Math.round(seconds / DT); n++) {
      this.now += DT; this.turn?.(EPOCH + this.now); this.mail()
      for (const page of this.pages) { play?.(page, n); page.frame() }
      if (++this.tick % 3 === 0) this.judge.step()
    }
  }
  // Puts dogs somewhere on both sides, as if they had walked there: [page, x, z, foot] each.
  put(...all) {
    for (const [page, x, z, foot = valley.ground(x, z)] of all) { const p = this.at(page), at = { x, z, foot, rise: 0, grounded: true }; Object.assign(p.w, at); Object.assign(p.place, { x, z, foot }); Object.assign(page.walker, at, { shown: null, was: [x, foot, z], true: [x, foot, z] }) }
    this.run(0.5)
    for (const [page] of all) Object.assign(this.at(page), { fixed: 0, refused: {}, off: 0 })
  }
}
