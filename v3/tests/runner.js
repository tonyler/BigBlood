// A dog that finds its own way through a map of the parkour shop: at every platform it tries
// one way of going on after the other, waits a little longer each time, and goes a step back
// when nothing helps. What it does is only what a player can do: run, sprint, jump, grab.
import { Blocks } from '../src/world/blocks.js'
import { Walker } from '../src/game/walker.js'
import { Spots } from '../src/game/spots.js'
import { Parkour } from '../src/game/parkour.js'
import { AHEAD } from '../src/world/parkour.js'
const { hypot, atan2, abs, max, min, cos, sin, sign } = Math
const DT = 1 / 60
export const stage = map => {
  const walls = new Float32Array(0); walls.blocks = new Blocks()
  const spots = new Spots(), game = new Parkour(walls, spots), w = new Walker(walls)
  game.enter(map, w); game.ready(w)
  return { walls, spots, game, w, t: 0, sprint: 0 }
}
const high = (d, x, z) => { if (!d.slope) return d.top; const [fx, fz] = AHEAD[d.h]; return d.top - d.slope * max(0, min(1, ((x - d.x) * fx + (z - d.z) * fz) / d.d + 0.5)) }
export function runs(map, { start = 0, patience = 9, tries = 60000, lane = 0 } = {}) {
  const me = stage(map), { game, w, spots } = me, { way, movers } = game.stage
  const box = new Map(movers.map(f => [f.deck, f.b]))
  // The way as places to come to; between things that hit there are places to wait at.
  const nodes = []
  // On the big maps, where the way parts, it takes this lane, and first walks to where that one begins.
  const wide = d => map.crowd && max(d.w, d.d) > 7 && !d.path && !d.slope && !way.sweepers.some(s => s.deck === d), before = (d, o, r) => [max(d.x - d.hx + r, min(d.x + d.hx - r, o.x)), max(d.z - d.hz + r, min(d.z + d.hz - r, o.z))]
  for (const d of way.decks) {
    if (d.lane !== undefined && d.lane !== lane % d.of) continue
    const last = nodes.at(-1)?.d
    if (last && wide(last)) nodes.push({ d: last, spot: before(last, d, 0.8), near: true })
    const stops = [...way.swings, ...way.fists].filter(o => o.deck === d).map(o => o.along)
    if (stops.length) { const e = stops[1] - stops[0] || 2.4; nodes.push({ d, along: stops[0] - e / 2 }); for (const s of stops) nodes.push({ d, along: s + e / 2 }) } else nodes.push(last && wide(d) ? { d, spot: before(d, last, 1.2) } : { d })
  }
  let count = 0, told = []
  const tick = (ahead, jump) => {
    me.t += DT; w.sprint = me.sprint; if (jump) w.jump = true
    game.update(me.t, w, DT); w.update(DT, 0, ahead)
    for (const e of game.events.splice(0)) told.push(e[0])
    w.hits.length = 0
  }
  const save = () => ({ t: me.t, w: { ...w, go: [...w.go], drift: [...w.drift], was: [...w.was], true: [...w.true], shown: w.shown && [...w.shown], borne: [...w.borne], tracks: w.tracks.slice() }, g: { flag: game.flag, reached: game.reached, time: game.time, running: game.running, safe: game.safe, falls: game.falls, t: game.t }, told: [...told] })
  const load = s => { me.t = s.t; Object.assign(w, s.w, { go: [...s.w.go], drift: [...s.w.drift], was: [...s.w.was], true: [...s.w.true], shown: s.w.shown && [...s.w.shown], borne: [...s.w.borne], tracks: s.w.tracks.slice() }); Object.assign(game, s.g); told = [...s.told]; game.events.length = 0; game.move(me.t, 0, true) }
  const rect = d => { const b = box.get(d); return b ? [b[0], b[1], b[2], b[3], b[5]] : [d.x - d.hx, d.z - d.hz, d.x + d.hx, d.z + d.hz, d.top] }
  const over = (d, x, z, r = 0) => { const b = rect(d); return x > b[0] - r && x < b[2] + r && z > b[1] - r && z < b[3] + r }
  const at = d => d.slope ? high(d, w.x, w.z) : rect(d)[4]
  // Not into the middle of a turning bar.
  const aim = ({ d, spot, along = way.sweepers.some(s => s.deck === d) ? 0.9 - d.d / 2 : 0 }) => { if (spot) return spot; const b = rect(d), [fx, fz] = AHEAD[d.h]; return [(b[0] + b[2]) / 2 + fx * along, (b[1] + b[3]) / 2 + fz * along] }
  const on = n => {
    const { d } = n
    if (d.kind === 'spring') return w.rise > 5 && over(d, w.x, w.z, 0.2)
    if (!w.grounded || w.vault || w.climb || !over(d, w.x, w.z, 0.1) || abs(w.foot - at(d)) > 0.2) return false
    if (n.along === undefined && !n.near) return true
    const [x, z] = aim(n); return hypot(x - w.x, z - w.z) < 0.4
  }
  const bar = () => game.stage.sweepers.some(s => { const dx = w.x - s.at[0], dz = w.z - s.at[2]; if (hypot(dx, dz) > s.long + 1.45 || abs(w.foot + 0.3 - s.at[1]) > 0.7) return false; return [0.08, 0.2, 0.32].some(e => { const a = s.turn(me.t + e), u = cos(a), v = -sin(a), px = dx + w.go[0] * 60 * e, pz = dz + w.go[1] * 60 * e, far = max(-s.long, min(s.long, px * u + pz * v)); return hypot(px - far * u, pz - far * v) < 0.42 }) })
  const towards = (x, z, v = 1, jump = false) => { const dx = x - w.x, dz = z - w.z, d = hypot(dx, dz); if (d > 0.05) w.yaw = atan2(dx, -dz); tick(d < 0.12 ? 0 : min(v, d * 1.6), jump) }
  // Goes on from `from` to `to`, or tells that it did not work.
  function go(from, to, wait, { sprint, lead }) {
    const hit = told.filter(e => e === 'hit' || e === 'back').length, fine = () => !w.tumble && told.filter(e => e === 'hit' || e === 'back').length === hit
    me.sprint = 0
    for (let n = 0; n < wait * 60; n++) { const spring = from.d.kind === 'spring'; if (spring || from.d.path || from.near || from.along !== undefined) towards(...aim(from)); else tick(0, w.grounded && bar()); if (!fine() || !spring && !w.jump && w.grounded && !over(from.d, w.x, w.z, 0.25)) return false }
    me.sprint = sprint
    for (let n = 0; n < 420; n++) {
      if (on(to)) return fine()
      const [x, z] = aim(to), dx = x - w.x, dz = z - w.z, d = hypot(dx, dz) || 1, b = rect(to.d)
      if (to.d.rope && !w.climb && w.grounded && !over(to.d, w.x, w.z)) {
        const v = game.stage.kit.vines.find(v => abs(v.top - to.d.top) < 0.01 && hypot(v.at[0] - to.d.x, v.at[1] - to.d.z) < 3)
        if (hypot(v.at[0] - w.x, v.at[1] - w.z) < 1.3) spots.grab(w, v)
      }
      let jump = false
      if (w.grounded && !w.vault && !w.climb) {
        const px = w.x + dx / d * lead, pz = w.z + dz / d * lead
        const inside = over(from.d, w.x, w.z, 0.3), gap = to.d !== from.d && !over(from.d, px, pz) && !over(to.d, px, pz)
        const wall = to.d !== from.d && !to.d.rope && b[4] > w.foot + 0.34 && hypot(max(b[0] - w.x, 0, w.x - b[2]), max(b[1] - w.z, 0, w.z - b[3])) < 0.75
        jump = inside && (gap && !to.d.rope || wall) || bar()
      }
      const near = !w.grounded && d < 0.4 && to.d.kind !== 'spring'
      w.yaw = d > 0.06 ? atan2(dx, -dz) : w.yaw
      tick(w.climb ? 1 : near ? 0 : from.d === to.d ? min(1, d * 2) : 1, jump)
      if (!fine()) return false
    }
    return false
  }
  const ways = [{ sprint: 1, lead: 0.22 }, { sprint: 0, lead: 0.2 }, { sprint: 1, lead: 0.5 }, { sprint: 1, lead: 0.1 }]
  me.t = start; game.t = start; game.move(start, 0, true); tick(0); game.go(me.t)
  let best = 0
  const waits = []; for (let s = 0; s < patience; s += s < 1 ? 0.15 : 0.25) waits.push(s)
  const visit = i => {
    if (i === nodes.length - 1) return true
    best = max(best, i)
    const from = nodes[i], to = nodes[i + 1], here = save(), moving = d => d.kind !== 'pad' && d.kind !== 'flag' && d.kind !== 'spring' && d.kind !== 'finish' || d.balls
    const still = !moving(from.d) && !moving(to.d) && from.along === undefined && to.along === undefined && ![...way.sweepers].some(s => s.deck === from.d || s.deck === to.d) && !(nodes[i + 2] && moving(nodes[i + 2].d))
    let last = -1, good = 0
    for (const s of waits) {
      if (still && s > 0.5 || from.d.slope && s) break
      let out = 0
      for (const how of ways) {
        if (++count > tries) return false
        load(here)
        if (go(from, to, s, how)) { good++; if (visit(i + 1)) return true; if (good > 24) return false } else out++
        if (count > tries) return false
      }
    }
    return false
  }
  const done = visit(0)
  if (done) { me.sprint = 0; for (let n = 0; n < 120 && game.running; n++) towards(...aim(nodes[nodes.length - 1])) }
  return { done: done && !game.running, time: game.time, told, count, stuck: done ? null : `${best} of ${nodes.length}: ${nodes[best].d.kind} ${nodes[best].d.i} -> ${nodes[best + 1]?.d.kind} ${nodes[best + 1]?.d.i} ${JSON.stringify({ ...nodes[best + 1]?.d, x: undefined, z: undefined })}` }
}
