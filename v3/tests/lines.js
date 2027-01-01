import './quiet.js'
import { Company } from '../src/company.js'
import { Judge } from '../server/judge.js'
import { world } from '../server/world.js'
import { Doing } from '../src/character/moves.js'
import { Refereed } from '../src/game/refereed.js'
import { Dodgeball } from '../src/game/dodgeball.js'
import { Fetch } from '../src/game/fetch.js'
import { told } from '../src/game/fights.js'
import { Paintball } from '../src/game/paintball.js'
import { Parkour } from '../src/game/parkour.js'
import { KINDS } from '../src/game/kinds.js'
import { Race } from '../src/game/race.js'
import { Mail } from '../src/game/mail.js'
import { Slide } from '../src/game/sled.js'
import { Heart } from '../src/game/heart.js'
import { HELD, Hand, LOOSE, REST, laid, stock } from '../src/game/items.js'
import { Pair } from '../src/game/pair.js'
import { Rides } from '../src/game/rides.js'
import { Round } from '../src/game/round.js'
import { Spots } from '../src/game/spots.js'
import { SPEAKS } from '../src/game/steps.js'
import { Walker } from '../src/game/walker.js'
import { Thicket } from '../src/world/flora.js'
import { ground } from '../src/world/terrain.js'

// A referee and whole pages in one process, on lines as slow and uneven as wanted and on a clock the
// test turns. Everything is the game's own, only the line between is played.
export const valley = Object.assign(world(), { ground }), DT = 1 / 60
const EPOCH = 1.8e9
// The number of the rope that lies nearest to a place: numbers change whenever the village gets something new.
export const rope = (x, z) => {
  const all = [...stock(), ...laid(valley.town.wares)], far = o => Math.hypot(o.at.x - x, o.at.z - z)
  return all.reduce((best, o, i) => KINDS[o.kind].line && far(o) < far(all[best] ?? { at: { x: 1e6, z: 0 } }) ? i : best, -1)
}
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
    const walls = valley.walls.slice(); walls.blocks = valley.walls.blocks; walls.crowns = valley.walls.crowns
    const walker = new Walker(walls), { town } = valley, items = stock(); items.push(...laid(town.wares))
    const hand = new Hand(items, walls), rides = new Rides(walls), spots = new Spots(town), trees = new Thicket(walls), acting = new Doing(), run = Object.assign(Object.create(valley.course), { events: [], t: 0 }), heart = new Heart(null), page = { name, walker, items, hand, rides, spots, heart, pads: {}, press: {}, run, side: 0, ahead: 0, door: null, states: [] }, pair = page.pair = new Pair(walker)
    Object.assign(walker, valley.start)
    spots.blocks = walls.blocks
    const company = page.company = new Company({ walker, hand, items, rides, spots, course: run, guests: { keep() {}, list: new Map() }, status() {}, floorAt: () => 'grass', referee: { at: 'ws://here/valley/any' }, Line: this.Line(this) })
    page.parkour = new Parkour(walls, spots, valley.stages ??= new Map()); page.race = new Race(rides); page.sled = new Slide(rides); page.mail = new Mail(rides)
    const fights = valley.fights ??= new Map()
    page.paint = new (told(Paintball))(walls, fights); page.dodge = new (told(Dodgeball))(walls, fights)
    page.fetch = new Fetch(walls, rides, valley.pitches ??= new Map())
    const arcade = page.arcade = company.arcade = new Refereed({ company, walker, games: { parkour: page.parkour, race: page.race, sled: page.sled, mail: page.mail, paint: page.paint, dodge: page.dodge, fetch: page.fetch }, store: { read: () => null, write() {} }, send: (m, to) => company.net.send('game', m, to), friends: () => company.friends, id: () => company.net.id, now: () => company.now() })
    for (const g of [page.paint, page.dodge, page.fetch]) { g.company = company; g.id = arcade.id; g.mates = () => arcade.together ? arcade.mates(true) : [] }
    page.net = company.net; page.say = s => page.states.push(s); company.net.on.status = page.say
    company.door = left => { page.door = left; heart.until = heart.time + left }
    page.hold = i => { const o = items[i]; if (hand.held || o.state !== REST && o.state !== LOOSE) return false; o.state = HELD; hand.held = o; return true }
    // The interact key, as `interact()` in main.js has it for ropes and chairs.
    page.interact = () => {
      const { climb, ride } = walker
      if (climb && !hand.held?.line?.out) { if (climb.pace === 1.5) company.asks(); walker.climb = null; return 'off' }
      if (ride?.chair) { spots.rise(walker); return 'up' }
      if (hand.held?.line?.out) { page.press.interact = true; return 'own' }
      if (pair.near) return pair.take() && 'rope'
      const { near } = spots; spots.look(walker)
      if (spots.near?.vine) { spots.grab(walker, spots.near.vine); company.asks(); return 'vine' }
      if (spots.near?.chair) { spots.sit(walker, spots.near.chair); return 'chair' }
      return near && ''
    }
    page.hz = 60; page.owed = 0; page.round = new Round({ walker, rides, watch: { mid: [0, 0, 0] } })
    page.frame = (DT = 1 / 60) => {
      walker.now = company.now(); company.before(DT); hand.pair = null; pair.before(company.friends)
      if (!arcade.away) trees.update(walker.x, walker.z); spots.update(walker, DT); rides.update(DT, walker, page.pads); if (!arcade.away) heart.update(DT, walker, company.friends, rides.list)
      run.update(company.now(), walker, DT)
      if (arcade.game?.inside || arcade.game?.match) arcade.game.fire = !!page.fire
      arcade.update(DT); if (arcade.frozen) walker.jump = false
      let { side, ahead } = page; if (!arcade.away) { company.ropes.ends(company.friends); [side, ahead] = company.ropes.leads(walker, side, ahead) }
      walker.update(DT, arcade.frozen ? 0 : side, arcade.frozen ? 0 : ahead, 0, 0); company.settle([], DT); if (!arcade.away) page.round.update(company.friends)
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
      for (const page of this.pages) for (page.owed += page.hz / 60; page.owed > 0.999; page.owed--) { play?.(page, n); page.frame(1 / page.hz) }
      if (++this.tick % 3 === 0) this.judge.step()
    }
  }
  // Puts dogs somewhere on both sides, as if they had walked there: [page, x, z, foot] each.
  put(...all) {
    for (const [page, x, z, foot = valley.ground(x, z)] of all) { const p = this.at(page), at = { x, z, foot, rise: 0, grounded: true }; Object.assign(p.w, at); Object.assign(p.place, { x, z, foot }); Object.assign(page.walker, at, { shown: null, was: [x, foot, z], true: [x, foot, z] }) }
    this.run(0.5)
    this.clean(...all.map(([page]) => page))
  }
  // Puts a ride somewhere: the referee says so, and all pages follow.
  parks(i, x, z, yaw, more = {}) {
    const { road } = this.judge, f = road.list[i], { r } = f
    road.wakes(f); r.reset(); Object.assign(r, { x, z, yaw, y: valley.ground(x, z) + 0.05 }, more); r.asked[0] = 1e9; r.pose(); road.shows(f)
    this.run(0.5)
    return r
  }
  clean(...pages) {
    for (const page of pages) Object.assign(this.at(page), { fixed: 0, refused: {}, off: 0 })
  }
}
