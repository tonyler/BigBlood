import { Quaternion, Vector3 } from '../../vendor/three.core.js'
import { clamp, ground, pool, shore, slope, smooth } from '../world/terrain.js'
import { DECK } from '../world/lands.js'
import { gale, wind } from '../world/mountain.js'
import { VAULT, below, cave, roof } from '../world/under.js'
import { terra } from '../world/plan.js'
import { AFLOAT, along } from './walker.js'
import { mounting, sample } from './mount.js'
import { chance } from './ragdoll.js'
import { DRAG, G, Ride, near } from './ride.js'
import { Buggy, Truck } from './cars.js'
import { Jet, Launch } from './boats.js'
import { HOLDS, IDLE, KEEP, KEEPERS, KEPT, free, plotAt } from './keepers.js'

// The plane, and all the rides together: who sits where, how one gets in and out.
export { DRAG, GRIP, near } from './ride.js'
export { Buggy, Car, TYRE, Truck } from './cars.js'
export { Boat, Jet, Launch } from './boats.js'
const { sin, cos, tan, abs, min, max, hypot, atan2, sign, exp, random, PI } = Math
const level = new Quaternion(), mix = (a, b, t) => a + (b - a) * t

// ---- The plane ----------------------------------------------------------------------
// It flies where one looks: the nose follows the eyes at once, the wings lean by themselves. It
// always glides on and never stalls; more gas is only faster. Boost for a dash.
const AIR = [0, 0, 0]
const LIFTS = 8.5, SLOW = 10, FAST = 20, BOOST = 9
export const CEILING = 700
// What of it can touch something: x, y, z, how round, and whether it may (wheels, belly, tail).
const PARTS = [
  [-0.62, 0.26, -0.95, 0.26, 1], [0.62, 0.26, -0.95, 0.26, 1], [0, 0.62, 2.74, 0.1, 1], [0, 0.95, 0.2, 0.45, 1], [0, 0.95, -2, 0.5, 0], [0, 1.5, 2.55, 0.15, 0],
  [-2.85, 0.76, -0.35, 0.12, 0], [2.85, 0.76, -0.35, 0.12, 0], [-3.35, 1.98, -0.55, 0.12, 0], [3.35, 1.98, -0.55, 0.12, 0], [0, 2, -0.55, 0.15, 0]
]
const SIDES = [PARTS[4], PARTS[3], [0, 1, 2, 0.4], [-3.05, 1.35, -0.5, 0.33], [3.05, 1.35, -0.5, 0.33], [-1.6, 1.35, -0.5, 0.33], [1.6, 1.35, -0.5, 0.33]]
const SITS = 0.7                       // how deep it lies in water
const SCRAPE = 1, HARD = 5.5, BRUTAL = 14 // how fast it may hit something: nothing, a knock, a crash
export const DENTS = 3                 // so many crashes and it is a wreck
export class Plane extends Ride {
  constructor(walls, home, name = 'Red biplane', coat = 'c93a2e') {
    super('plane', name, walls, home, [[0, 0.84, 0.62], [0, 0.84, -0.42]])
    this.coat = coat; this.family = 'plane'; this.word = 'Fly'; this.half = 0.62; this.long = 2.6; this.tall = 2.1; this.roof = 1.35
    this.entries = [[-1, 0.7], [1, 0.7], [-1.1, -0.4], [1.1, -0.4]]
    this.view = { far: 8.2, high: 1.9 }
    // What sticks out of it, for whoever walks into it: the middle of its top, half its length, how
    // round. Two lower wings, high enough to climb on, and the tail; the upper wing is overhead.
    this.wings = [[-1.6, 0.8, -0.35, 0.9, 0.42], [1.6, 0.8, -0.35, 0.9, 0.42], [0, 1.05, 2.32, 0.95, 0.2]]
  }
  reset(at = this.home) {
    Object.assign(this, { power: 0, blades: 0, flying: false, loose: false, path: 0, s: 0, dents: 0, sore: 0, mending: 0, afloat: 0, slips: 0, gone: false, flaps: [0, 0, 0], whirls: [0, 0, 0], shaken: 0, prop: 0, ache: 0, boost: 0, wedged: { x: 0, z: 0, long: 0 } })
    super.reset(at)
    this.pitch = 0.15; this.y -= 0.95 * sin(0.15); this.pose()
  }
  get speed() { return this.s }
  get wreck() { return this.dents >= DENTS ? 1 : 0 }
  tick(h, { gas = 0, steer = 0, aim = null, brake = 0, boost = 0 } = {}) {
    if (this.wreck) aim = null
    if (!this.loose) this.ache = max(0, this.ache - h)
    this.sore = max(0, this.sore - (this.loose ? 0 : h)); this.shaken = max(0, this.shaken - h)
    // On the Top of the Top nothing stays that has wings.
    if (!this.flying && gale(this.x, this.y, this.z) > 0.4) { const air = wind(this.x, this.y, this.z, this.tossed = (this.tossed ?? this.x) + h, AIR); this.x += air[0] * 0.28 * h; this.z += air[2] * 0.28 * h; this.calm = 0 }
    if (this.loose) { this.tumble(h); return }
    // In the air the engine runs on by itself; on the ground it wants gas.
    const power = !aim ? 0 : this.flying ? gas > 0 || boost ? 1 : gas < 0 ? 0 : 0.5 : max(0, gas)
    this.power += clamp(power - this.power, -h * (this.flying ? 0.9 : 1.6), h * 1.8)
    this.boost += ((this.flying && aim && boost && !this.shaken ? 1 : 0) - this.boost) * min(1, h * 3)
    this.blades += (max(this.power, aim ? 0.16 : 0) + this.boost * 0.45 - this.blades) * min(1, h * 2.4)
    if (!this.flying && !this.power && abs(this.s) < 0.01 && !aim && !this.vy && !this.slips && this.calm > 1) { this.s = 0; this.mend(h); return }
    this.look(this.x, this.z)
    const off = aim ? near(aim.yaw - this.yaw) : 0
    if (this.flying) this.fly(h, off, aim, gas); else this.roam(h, off, gas, steer, brake, aim)
    this.vx = this.s * cos(this.path) * sin(this.yaw); this.vz = -this.s * cos(this.path) * cos(this.yaw)
    this.pose()
    if (this.flying) this.strike()
    if (!this.frees(h, gas, aim)) { if (!this.flying && !this.loose) this.nudge(); if (!this.loose) this.bump() }
    // A knock turns it and pushes it, perhaps into the hill beside it: out of that at once.
    if (this.loose || this.flying) { this.pose(); this.clear(SITS); return }
    // On rough ground it leans on a wing tip or its tail, rather than sinking in.
    const up = this.buried(SITS)
    if (up > 0.01) { this.y += up; this.prop += up } else if (!this.calm) this.prop = max(0, this.prop - h * 0.5)
  }
  // A dented engine pulls less.
  get pull() { return this.power * (1 - 0.13 * this.dents) }
  // On its wheels, or on the water like a duck.
  roam(h, off, gas, steer, brake, aim) {
    const { x, z } = this, what = terra(x, z, this.y), bed = this.rests(x, z), land = this.carries(x, z, this.y, 0.5), flat = bed > ground(x, z, this.y) + 0.1, [u, w] = flat ? [0, 0] : slope(x, z, this.y), s = sin(this.yaw), c = cos(this.yaw), up = u * s - w * c
    this.afloat = bed > land + 0.02 ? 1 : 0
    // On the planks in the sky it brakes by itself and keeps to the middle, or it would roll off.
    const deck = this.decked, held = deck && gas <= 0 && !this.wreck
    if (held && aim && this.s > 1) { const way = c > 0 ? -1 : 1; off = near((way < 0 ? 0 : PI) + clamp((this.x - DECK.x) / 12, -0.5, 0.5) * way - this.yaw) }
    this.s += (this.pull * 9 - (0.012 + 0.3 * this.afloat) * this.s * abs(this.s) - G * up / hypot(1, up) * 0.8) * h
    const stop = (0.3 + (this.afloat ? 0.5 : (deck ? DRAG.road : DRAG[what] ?? 1) * 0.5) + (gas < 0 || brake || !aim ? this.afloat ? 1 : 4 : 0) * (this.power < 0.05 ? 1 : 0) + (held ? 3 : 0)) * h
    this.s = abs(this.s) < stop ? 0 : this.s - sign(this.s) * stop
    // Braking on when it stands, it is pushed back at a walk: out of a corner, or off a wall.
    if (gas < 0 && aim && this.s < 0.05 && this.power < 0.05 && !deck) this.s = max(-1.4, this.s - stop - 2 * h)
    // The wind of its engine on the rudder swings its tail round, so it never stands stuck with its nose against a wall.
    this.spin += (clamp(off * 1.3 + steer * 0.6, -1, 1) * max(min(1, abs(this.s) / 2.5), this.afloat ? 0 : min(0.4, this.power * 1.3)) * 1.1 - this.spin) * min(1, h * 6)
    this.yaw = near(this.yaw + this.spin * h)
    const level = smooth((this.s - 4) / 4), k = min(1, h * 6), tilt = this.wreck ? 0.26 : 0
    this.path = atan2(up, 1)
    // It stands on what is under its wheels, its tail and its lower wing.
    const high = (a, b) => ground(this.x + c * a + s * b, this.z + s * a - c * b, this.y), nose = flat || this.afloat ? 0 : atan2(high(0, 0.95) - high(0, -2.7), 3.65), bend = flat || this.afloat ? 0 : atan2(high(1.6, 0.4) - high(-1.6, 0.4), 3.2)
    this.pitch += (nose + (this.afloat || this.wreck ? 0.02 : 0.15) * (1 - level) - this.pitch) * k; this.roll += (tilt - bend - this.roll) * k
    // Too steep to stand on: it slides down.
    const steep = hypot(u, w)
    this.slips = steep > 0.75 && !this.afloat ? min(6, this.slips + (steep - 0.6) * 5 * h) : max(0, this.slips - 9 * h)
    if (this.slips && steep) { const k = this.slips / steep / hypot(1, steep) * h; this.x -= u * k; this.z -= w * k }
    const flatly = this.s * cos(this.path) * h
    this.x += s * flatly; this.z -= c * flatly
    // It rests on its wheels and its tail, falls when the ground falls away, and bobs up in water.
    const at = this.rests(this.x, this.z) - 0.95 * sin(this.pitch - this.path) + this.prop
    if (this.y > at + 0.004) { this.vy -= G * h; this.y += this.vy * h }
    if (this.y <= at) { if (this.vy < -3) this.happen('land', 0.6); this.vy = 0; this.y += (at - this.y) * (this.afloat ? min(1, h * 5) : 1) }
    this.calm = this.y - at < 0.005 && abs(at - this.y) < 0.005 && !this.s && !this.slips && abs(this.roll - tilt + bend) < 0.01 ? this.calm + h : 0
    if (this.y - at > 0.9) { this.flying = true; this.path = atan2(this.vy, max(1, this.s)); return }
    if (this.afloat || this.wreck) return
    if (!held && this.s > LIFTS && (this.s > 15 || !aim || aim.pitch > -0.02)) { this.flying = true; this.path = max(0.06, this.path); this.happen('lift') }
  }
  fly(h, off, aim, gas) {
    const floor = this.under(this.x, this.z), high = this.y - floor, quick = this.shaken ? 0.45 : 1
    let turn = off, want = aim ? clamp(aim.pitch + 0.05, -1.15, 1) : -0.22
    if (this.y > CEILING) want = min(want, (CEILING - this.y) * 0.06)
    // Close to the ground it levels out, so landing is a matter of less power.
    if (high < 6 && want < 0) want = max(want, -0.05 - high * 0.07)
    const guide = this.guide(aim)
    if (guide) { turn = mix(turn, guide.turn, guide.much); want = mix(want, guide.want, guide.much) }
    // Round it goes, as quickly as one looks; faster means wider.
    const most = clamp(24 / max(this.s, 12), 0.8, 1.7)
    this.spin += (clamp(turn * 2.6, -most, most) * quick - this.spin) * min(1, h * 6)
    this.yaw = near(this.yaw + this.spin * h)
    const bank = clamp(this.spin * 0.62 + turn * 0.25, -1.1, 1.1) * smooth(high / 2.5), lean = near(this.roll)
    this.rolling = (bank - lean) * 5 * quick
    this.roll = near(lean + this.rolling * h)
    const lift = clamp((want - this.path) * 4, -1.7, 1.6) * quick
    this.path += lift * h
    // Every throttle has its speed. Up is a little slower, down faster, and a landing slower still.
    const goal = (mix(SLOW, FAST, this.power * (1 - (guide?.much ?? 0) * (gas > 0 ? 0.6 : 1))) * (1 - 0.09 * this.dents) + BOOST * this.boost) * (1 - 0.22 * sin(this.path)) - (gas < 0 && high < 5 ? 1.5 : 0)
    this.s = max(4, this.s + (goal - this.s) * (this.boost > 0.3 ? 1.5 : 0.8) * h)
    // Leaves and twigs hold it back.
    if (this.brushes()) { this.s = max(4, this.s - this.s * 1.1 * h); this.roll += sin(this.x * 5 + this.z * 7) * 1.6 * h; if ((this.rustle = (this.rustle ?? 0) - h) < 0) { this.rustle = 0.12; this.happen('leaves', min(1, this.s / 16), this.spot(0, 1, -1)) } }
    this.pitch = this.path + 0.03 + 0.05 * lift + 0.02 * this.dents * sin(this.x + this.z)
    this.flaps = [clamp(this.rolling * 0.3, -0.5, 0.5), clamp(lift * 0.35, -0.5, 0.5), clamp(this.spin * 0.4, -0.5, 0.5)]
    const flat = this.s * cos(this.path)
    this.x += flat * sin(this.yaw) * h; this.z -= flat * cos(this.yaw) * h; this.y += this.s * sin(this.path) * h
    // Round the horn the wind takes it along, and shakes it.
    const blows = gale(this.x, this.y, this.z)
    if (!blows) return
    const t = this.tossed = (this.tossed ?? this.x) + h, air = wind(this.x, this.y, this.z, t, AIR)
    this.x += air[0] * h; this.y += air[1] * h; this.z += air[2] * h
    this.roll += blows * (1.5 * sin(t * 5.1) + 1.1 * sin(t * 8.7 + 2)) * h; this.path += blows * 0.55 * sin(t * 3.7 + 1) * h; this.yaw += blows * 0.4 * sin(t * 2.3) * h
  }
  // Before the runway in the sky the wind helps whoever comes in for it: how much, the height and
  // the way to go. Boost, or a look up or aside, and one is on one's own again.
  guide(aim) {
    if (!aim || this.boost > 0.3 || aim.pitch > 0.3 || this.y < DECK.y - 14) return null
    const way = cos(this.yaw) > 0 ? -1 : 1, before = (DECK.z - this.z) * way - DECK.long / 2, side = this.x - DECK.x
    if (before > 110 || before < -DECK.long * 0.6 || abs(side) > 7 + max(0, before) * 0.4 || this.y > DECK.y + 9 + max(0, before) * 0.5) return null
    const along = way < 0 ? 0 : PI, line = near(along + clamp(side / 22, -0.6, 0.6) * way), off = abs(near(aim.yaw - this.yaw))
    if (abs(near(this.yaw - along)) > 0.8 || off > (before < 0 ? 1.2 : 0.7)) return null
    return { much: smooth((110 - before) / 60), before, turn: near(line - this.yaw), want: before < -3 ? -0.14 : clamp(atan2(DECK.y + 0.9 - this.y, max(12, before + 5)), -0.7, 0.6) }
  }
  get decked() { return abs(this.x - DECK.x) < DECK.wide / 2 && abs(this.z - DECK.z) < DECK.long / 2 && abs(this.y - DECK.y) < 1.5 }
  brushes() { const { crowns } = this.walls; return !!crowns && (crowns.has(...this.spot(0, 1, -1.6)) || crowns.has(...this.spot(-2.6, 1.4, -0.5)) || crowns.has(...this.spot(2.6, 1.4, -0.5))) }
  under(x, z) { return max(this.carries(x, z, this.y, 0.5), shore(x, z, this.y) < 1 ? pool(x, z, this.y) : -99) }
  // Where its wheels come to rest: in the water it swims.
  rests(x, z) { return max(this.carries(x, z, this.y, 0.5), shore(x, z, this.y) < 1.25 ? pool(x, z, this.y) - SITS : -99) }
  // Which parts are in the ground now, or in the water: [how deep, normal, part, whether wet].
  // All of it out again, however it is twisted.
  clear(water) {
    for (let k = 0; k < 4; k++) {
      let worst = null
      for (const hit of this.touching(water)) if (hit[0] > (worst?.[0] ?? 0.01)) worst = hit
      if (!worst) return
      this.pushed = worst[1]; this.lifted(worst[0])
    }
    this.y += this.buried(water)
  }
  // How far up it would have to go to have no part under the ground.
  buried(water) { let up = 0; for (const [deep, n] of this.touching(water)) up = max(up, deep / n[1]); return up }
  *touching(water) {
    for (const part of PARTS) {
      const [x, y, z] = this.spot(part[0], part[1], part[2]), low = y - part[3], land = this.carries(x, z, low, 0.3), wet = shore(x, z, y) < 1 ? pool(x, z, y) - water : -99, floor = max(land, wet)
      if (low >= floor + part[3]) continue
      const [u, w] = wet > land || land > ground(x, z, low) + 0.05 ? [0, 0] : slope(x, z, low), l = hypot(u, w, 1)
      const deep = (floor - y) / l + part[3]
      if (deep > 0) yield [deep, [-u / l, 1 / l, -w / l], part, wet > land]
    }
  }
  // Whether something in the air came too near to the ground, and how it goes on.
  strike() {
    let worst = null, into = -99, push = 0
    const v = this.moves()
    for (const hit of this.touching(0)) {
      const n = hit[1], fast = -(v[0] * n[0] + v[1] * n[1] + v[2] * n[2])
      if (hit[0] > push) { push = hit[0]; this.pushed = n }
      if (fast + (hit[2][4] ? 0 : 0.01) > into) { into = fast; worst = hit }
    }
    if (!worst) return
    // Rising already: only the last touch of the wheels.
    if (into < 0.05) { this.lifted(push); return }
    const [, n, part, wet] = worst, flat = hypot(n[0], n[2]) / n[1] < 0.6
    if (part[4] && flat && into < 4.6 && abs(this.roll) < 0.75) {
      // Down on its wheels. Too fast and it hops once more; on water it splashes and swims.
      if (wet) { this.flying = false; this.vy = 0; this.s *= 0.55; this.happen('splash', 0.7); return }
      if (into > 2.4) { this.lifted(push); this.path = min(0.12, into * 0.03); this.happen('touch', min(1, into / 4)); return }
      this.flying = false; this.vy = 0; this.happen('touch', 0.5)
      return
    }
    this.lifted(push)
    this.hit(n, into, part, wet)
  }
  lifted(deep) { const n = this.pushed; this.x += n[0] * deep; this.y += n[1] * deep; this.z += n[2] * deep }
  // How it moves, and moving another way from now on.
  moves() { const flat = this.s * cos(this.path); return [flat * sin(this.yaw), this.s * sin(this.path), -flat * cos(this.yaw)] }
  // It ran into something that looks `n`, so many metres a second: a scrape, a knock, or a crash.
  hit(n, into, part, wet = false) {
    if (into >= HARD) { this.crash(n, into, part, wet); return }
    const v = this.moves(), back = max(0, into) * (into > SCRAPE ? 1.35 : 1.02)
    v.forEach((k, i) => { v[i] = (k + n[i] * back) * (into > SCRAPE ? 0.88 : 0.999) })
    if (into > SCRAPE) { this.happen('crash', 0.25 + into / 9, this.spot(part[0], part[1], part[2])); this.roll += clamp(-part[0] * 0.12, -0.3, 0.3); this.shaken = 0.5 }
    const s = hypot(...v)
    if (s < 6.5) { this.thrown(v, into * 0.25, part); return }
    this.s = s; this.path = Math.asin(clamp(v[1] / s, -1, 1)); this.yaw = atan2(v[0], -v[2])
  }
  // A real crash bends it. It still flies after the first and after the second.
  crash(n = [0, 1, 0], into = 9, part = PARTS[4], wet = false) {
    const v = this.moves()
    if (!this.sore) {
      this.dents = min(DENTS, this.dents + (into > BRUTAL ? 2 : 1))
      if (this.wreck) this.happen('wreck')
    }
    this.sore = 1.5; this.ache = 5
    this.happen(wet ? 'splash' : 'crash', 1.4, this.spot(part[0], part[1], part[2]))
    v.forEach((k, i) => { v[i] = (k + n[i] * into * 1.3) * 0.5 })
    v[1] = clamp(v[1] + 1.6, 2.4, 5)
    this.thrown(v, into, part)
  }
  // Off balance: from here on it falls like any other thing.
  thrown(v, hard, part) {
    ;[this.vx, this.vy, this.vz] = v
    this.boost = 0
    this.loose = true; this.flying = false; this.power = 0; this.s = 0; this.spin = 0; this.fallen = this.rested = 0
    const fate = this.fated && chance(this.x, this.y, this.z, ...v), luck = fate ? () => fate() + 0.5 : random
    const much = clamp(hard / 9, 0.1, 1.2), side = part[0] ? sign(part[0]) : luck() < 0.5 ? -1 : 1
    this.whirls = [side * much * 2.4, -much * (1.5 + luck()), -side * much * (2.5 + 2 * luck())]
  }
  // A cartoon tumble that ends right side up: over the ground, down the hill, or on the water.
  tumble(h) {
    this.fallen += h; this.blades *= 1 - h * 1.5
    this.look(this.x, this.z)
    this.vy -= G * h
    this.x += this.vx * h; this.y += this.vy * h; this.z += this.vz * h
    // It turns about its middle.
    this.pose()
    const mid = this.spot(0, 0.95, 0), [a, b, c] = this.whirls
    this.yaw = near(this.yaw + a * h); this.pitch = near(this.pitch + b * h); this.roll = near(this.roll + c * h)
    this.pose()
    const now = this.spot(0, 0.95, 0)
    this.x += mid[0] - now[0]; this.y += mid[1] - now[1]; this.z += mid[2] - now[2]
    let deep = 0, n = null, into = 0, wet = false
    for (const hit of this.touching(SITS)) { if (hit[0] > deep) { deep = hit[0]; n = hit[1]; wet = hit[3] } }
    if (n) {
      this.x += n[0] * deep; this.y += n[1] * deep; this.z += n[2] * deep
      into = -(this.vx * n[0] + this.vy * n[1] + this.vz * n[2])
      if (into > 0) { const j = into * (into > 1.5 ? 1.3 : 1); this.vx += n[0] * j; this.vy += n[1] * j; this.vz += n[2] * j }
      if (into > 2.5) { this.happen(wet ? 'splash' : 'land', min(1, into / 7)); this.whirls = this.whirls.map(k => k * 0.45) }
      this.rested = 0.25
    } else this.rested = max(0, this.rested - h)
    if (this.rested) {
      // Rubbing on the ground slows it down, and it comes to stand on its wheels.
      const s = sin(this.yaw), c = cos(this.yaw), [u, w] = wet ? [0, 0] : slope(this.x, this.z, this.y), fast = hypot(this.vx, this.vz), rub = min(fast, (wet ? 4 : 7.5) * h)
      if (fast) { this.vx -= this.vx / fast * rub; this.vz -= this.vz / fast * rub }
      const k = min(1, h * 5), nod = atan2(u * s - w * c, 1) + 0.1, lean = (this.wreck ? 0.26 : 0) - atan2(u * c + w * s, 1)
      this.whirls = this.whirls.map(k => k * (1 - 5 * h))
      this.pitch = near(this.pitch + near(nod - this.pitch) * k); this.roll = near(this.roll + near(lean - this.roll) * k)
      if (fast < 0.7 && abs(this.vy) < 1.2 && abs(near(lean - this.roll)) < 0.12 && abs(near(nod - this.pitch)) < 0.15 || this.fallen > 9) this.stands()
    }
    this.pose()
    if (this.loose) this.bump()
    this.clear(SITS)
    if (this.loose && !this.rested) this.catches(h)
  }
  // Knocked off an island, with a pilot and much air below: it finds its balance and flies on.
  catches(h) {
    if (this.wreck || this.who[0] === null || this.fallen < 0.5 || this.y - this.under(this.x, this.z) < 14) return
    const k = min(1, h * 5)
    this.whirls = this.whirls.map(w => w * (1 - 5 * h)); this.pitch = near(this.pitch - near(this.pitch + 0.3) * k); this.roll = near(this.roll - this.roll * k)
    if (abs(near(this.pitch + 0.3)) > 0.12 || abs(this.roll) > 0.15) return
    const { vx, vy, vz } = this
    this.stands(); this.flying = true; this.power = 0.5; this.path = -0.3; this.vx = vx; this.vz = vz; this.s = clamp(hypot(vx, vy, vz), 9, 16)
  }
  stands() { this.loose = false; this.vx = this.vz = this.vy = this.s = this.spin = this.calm = 0; this.path = this.prop = 0; this.whirls = [0, 0, 0] }
  // Rolling along, its nose or a wing may meet a bank or a wall of rock.
  nudge() {
    for (const [deep, n, part, wet] of this.touching(SITS)) {
      const steep = hypot(n[0], n[2])
      if (part[4] || wet || steep < 0.3) continue
      const into = -(this.vx * n[0] + this.vz * n[2])
      if (into > HARD) { this.crash(n, into, part); return }
      this.x += n[0] / steep * deep; this.z += n[2] / steep * deep
      if (into > 0) this.stop(n, into, part)
    }
  }
  // Wedged between rock and stones in a cave, its pilot trying to go: after a moment it slides
  // to where there is more room, at a walk, until nothing touches it any more.
  frees(h, gas, aim) {
    const t = this.wedged
    if (this.flying || this.loose || !gas || !aim || !below(this.x, this.z, this.y)) { t.long = 0; return false }
    if (t.long < 1.2) {
      if (!t.long || hypot(this.x - t.x, this.z - t.z) > 0.6) { t.x = this.x; t.z = this.z; t.long = 0 }
      t.long += h
      return false
    }
    // Which way that is, it sees some metres off: right beside it a crack looks like room, too.
    const { x, z } = this, far = hypot(x - t.x, z - t.z); let u = 0, w = 0, l = 0, most = cave(x, z) + 0.05
    for (let i = 0; i < 12; i++) { const a = sin(i * PI / 6) * 5, b = cos(i * PI / 6) * 5, room = cave(x + a, z + b); if (room > most) { most = room; u = a; w = b; l = 5 } }
    if (!l || far > 4 && !this.held() || far > 9) { t.long = 0; return false }
    this.x += u / l * 1.6 * h; this.z += w / l * 1.6 * h; this.s *= 1 - 3 * h; this.slips = 0
    this.pose()
    return true
  }
  // Whether something solid is in its way where it stands.
  held() { return SIDES.some(([a, b, c, r]) => { const [x, y, z] = this.spot(a, b, c); for (const _ of this.hits(x, z, r, y - 0.35, y + 0.5)) return true; return false }) }
  stop(n, into, part) {
    this.s = (this.vx + n[0] * into) * sin(this.yaw) - (this.vz + n[2] * into) * cos(this.yaw)
    this.power = min(this.power, 0.3)
    if (into > 1.2) this.happen('crash', 0.2 + into / 12, this.spot(part[0], part[1], part[2]))
  }
  // Trunks, houses, the truck.
  bump() {
    for (const part of SIDES) {
      const [px, py, pz] = this.spot(part[0], part[1], part[2])
      for (const [nx, nz, deep] of this.hits(px, pz, part[3], py - 0.35, py + 0.5)) {
        const n = [nx, 0, nz], v = this.loose ? [this.vx, this.vy, this.vz] : this.moves(), into = -(v[0] * nx + v[2] * nz)
        this.x += nx * (deep + 1e-4); this.z += nz * (deep + 1e-4)
        if (into <= 0) continue
        if (this.loose) { this.vx += nx * into * 1.3; this.vz += nz * into * 1.3; if (into > 2.5) this.happen('crash', 0.5) }
        else if (this.flying) this.hit(n, into, part)
        else if (into > HARD) this.crash(n, into, part)
        else { this.vx = v[0]; this.vz = v[2]; this.stop(n, into, part) }
        if (this.loose) return
      }
    }
    // In a cave there is a ceiling too.
    for (const part of [PARTS[10], PARTS[8], PARTS[9], PARTS[5]]) {
      const [px, py, pz] = this.spot(part[0], part[1], part[2]), deep = py + 0.15 - roof(px, pz, this.y + 0.5)
      if (deep <= 0) continue
      this.y -= deep
      if (this.loose) { this.vy = min(this.vy, 0); continue }
      const v = this.moves()
      if (this.flying && v[1] > 0) this.hit([0, -1, 0], v[1], part)
      if (this.loose) return
    }
  }
  // At home on the airfield somebody mends it.
  mend(h) {
    if (!this.dents || this.wreck || hypot(this.x - this.home[0], this.z - this.home[1]) > 30) { this.mending = 0; return }
    if ((this.mending += h) > 4) { this.dents = 0; this.mending = 0; this.happen('fresh') }
  }
  pack() { return [this.x, this.y, this.z, this.yaw, this.pitch, this.roll, this.vx, this.vz, this.s, this.power, this.blades, this.flying ? 1 : 0, this.loose ? 1 : 0, ...this.flaps, this.dents] }
  unpack(a) {
    const f = this.flaps
    ;[this.x, this.y, this.z, this.yaw, this.pitch, this.roll, this.vx, this.vz, this.s, this.power, this.blades, this.flying, this.loose, f[0], f[1], f[2], this.dents] = a
    this.flying = !!this.flying; this.loose = !!this.loose
    // Whoever takes it over from here starts with what can be seen.
    if (!this.flying && !this.loose) this.path = 0
  }
}

// ---- All of them, and who sits in them -----------------------------------------------
// The first two wait in the village, the next where a way out ends: in the desert, at the sea, behind the rope bridge.
// The boats lie at the jetty on the beach, on the lake, and on the river in the jungle.
export const HOMES = { truck: [49, 107.2, -PI / 2], plane: [-50, 161, PI / 2], desert: [50.5, 531, PI], beach: [402, 105.5, -PI / 2], temple: [-641, -24.5, -1.45],
  boat: [435, 114.75, PI / 2], jet: [431, 109.7, PI / 2], jet2: [436, 109.7, PI / 2], lake: [-63.4, 88, PI / 2], river: [-577, 8, 0.1],
  square: [-19, 107.3, PI / 2], corner: [23.5, 107.4, PI / 2], field: [-24, 154.2, PI / 2],
  // One waits at each hamlet, for whoever got there without: in the red woods, by the sea, at Howlhorn, on the jungle river.
  redwood: [401.5, -668, PI + 0.13], cape: [1083.5, -100, 0.6], howl: [-376, -683, -PI / 2], bongo: [-872, 151, PI / 2],
  // And one no road leads to: it waits behind a gate, deep in the highest mountain.
  klin: [VAULT[0] + 2, VAULT[1] + 1, PI, VAULT[4]] }
// The flight line: more planes side by side south of the runway, slantwise, so each has a free way out onto it.
export const LINE = [['Blue biplane', '3578c4'], ['Yellow biplane', 'f0b429'], ['Green biplane', '3f9a5a'], ['Purple biplane', '8a4fc0'], ['Orange biplane', 'ee7a2b']].map(([name, coat], i) => ({ name, coat, home: [-46 + 12 * i, 169.8, 0.95] }))
// What the dogs who look after the rides can bring out (keepers.js), one after the other. Each looks like one of those above, so
// nothing new has to be drawn for it.
export const SPARES = { plane: [['Red biplane', 'c93a2e'], ...LINE.map(p => [p.name, p.coat])],
  car: [['Orange buggy', 'f28a2e'], ['Red truck', 'b8483a', 1], ['Blue buggy', '3f6fb0'], ['Steel truck', '', 1], ['Green buggy', '58a64c'], ['Jungle truck', '6f8455', 1], ['Yellow buggy', 'f0b429'], ['Purple buggy', '7a4fa8']],
  boat: [['Red jet ski', 'e8574a'], ['Motorboat', '2fa3a0'], ['Yellow jet ski', 'f2b632'], ['Blue jet ski', '3f8fd0'], ['Motorboat', '2fa3a0'], ['Green jet ski', '4fa35c']] }
const MANY = { plane: 24, car: 32, boat: 18 }        // so many of each; the number of a ride has to fit into seven bits, see drive.js
const makes = { plane: (w, [name, coat]) => new Plane(w, NOWHERE, name, coat), car: (w, [name, coat, truck]) => truck ? new Truck(w, NOWHERE, name, coat) : new Buggy(w, NOWHERE, name, coat), boat: (w, [name, coat]) => /jet/i.test(name) ? new Jet(w, NOWHERE, name, coat) : new Launch(w, NOWHERE, name, coat) }
const NOWHERE = [0, 0, 0]
const JUMP = 4                         // faster than this one does not step out, one jumps
const HIGH = 3                            // metres of air below: enough to lie on the wind
const stand = (x, z) => max(ground(x, z), shore(x, z) < 1.25 ? pool(x, z) - AFLOAT : -99)
export class Rides {
  constructor(walls) {
    // Everybody in a valley has the same list in the same order: friends name a ride by its place in it.
    this.list = [new Truck(walls, HOMES.truck), new Plane(walls, HOMES.plane), new Buggy(walls, HOMES.desert), new Buggy(walls, HOMES.beach, 'Beach buggy', '3fa7b8', true), new Truck(walls, HOMES.temple, 'Jungle truck', '6f8455'),
      new Launch(walls, HOMES.boat), new Jet(walls, HOMES.jet), new Jet(walls, HOMES.jet2, 'Jet ski', 'f2b632'), new Jet(walls, HOMES.lake, 'Jet ski', '3f8fd0'), new Jet(walls, HOMES.river, 'Jet ski', '4fa35c'),
      ...LINE.map(p => new Plane(walls, p.home, p.name, p.coat)), new Truck(walls, HOMES.square, 'Red truck', 'b8483a'), new Buggy(walls, HOMES.corner, 'Village buggy', '58a64c'), new Buggy(walls, HOMES.field, 'Airfield buggy', 'f0b429'),
      new Buggy(walls, HOMES.redwood, 'Woods buggy', '7a4fa8'), new Buggy(walls, HOMES.cape, 'Cape buggy', 'e8e2d0', true), new Buggy(walls, HOMES.howl, 'Howlhorn buggy', '3f6fb0'), new Buggy(walls, HOMES.bongo, 'River buggy', 'e07a3a'),
      new Truck(walls, HOMES.klin, 'Klin', '3b4668')]
    this.list.at(-1).hurries = true         // whoever finds the way there shall find it there
    for (const [family, n] of Object.entries(MANY)) for (let i = 0; i < n; i++) { const r = makes[family](walls, SPARES[family][i % SPARES[family].length]); r.spare = true; r.vanish(); this.list.push(r) }
    for (const r of this.list) r.others = this.list
    this.turns = { plane: 0, car: 0, boat: 0 } // which of the spare ones was brought out last
    this.held = new Set()                    // plots that somebody owns or rents: what is left there stays
    this.still = { yaw: 0, pitch: 0 }
    this.knocked = 0
    this.eyes = []                          // friends who may see what goes home
  }
  get(kind) { return this.list.find(r => r.kind === kind) }
  // Up to the door, over the sill, onto the seat: `way` is that path, see mount.js.
  board(walker, ride, seat) {
    if (ride.who[seat] !== null) return false
    ride.by = null
    ride.who[seat] = walker.me ?? 'me'
    walker.ride = { seat, car: ride, yaw: walker.yaw, lean: new Quaternion(), grips: null, since: 0, still: 9, hand: 0, was: ride.yaw, sat: 0, way: null }
    walker.go[0] = walker.go[1] = walker.rise = 0
    walker.climb = null
    this.path(walker.ride, [walker.x, walker.foot, walker.z])
    this.place(walker)
    return true
  }
  // Out again, any time. Standing or hardly rolling, one climbs out; else one jumps.
  leave(walker) {
    const { ride } = walker, { car, seat } = ride
    if (ride.way?.out) return
    const fast = hypot(car.vx, car.vz)
    if (fast > JUMP || car.flying || car.loose || car.tipped) { this.jump(walker, fast); return }
    if (ride.way) return
    const at = car.exit(seat)
    this.path(ride, at, true)
    ride.goal = at; ride.grips = null
  }
  // Out of the door as it is, with all the speed of the ride.
  jump(walker, fast) {
    const { car, seat } = walker.ride, [sx, sy, sz] = car.seats[seat], side = sx > 0 ? 1 : -1, z = car.family === 'plane' ? 1.3 : sz
    const [x, y, w] = car.family !== 'plane' && car.tipped ? [car.x, car.y + 1, car.z] : car.spot(side * (car.half + 0.45), sy + 0.35, z), [ax, , az] = car.spot(side, 0, 0)
    if (car.who[seat] === (walker.me ?? 'me')) car.who[seat] = null
    walker.ride = null
    Object.assign(walker, { x, foot: max(y, ground(x, w, y) + 0.1), z: w, rise: 0, jerk: 0, lift: 1 })
    walker.pitch = clamp(walker.pitch, -0.3, 0.2)
    const up = car.flying ? this.climbs(car) + 1.5 : max(0, car.vy) + 2.6
    // With air enough below it dives; else it goes over and over at once.
    const v = [car.vx + (ax - car.x) * 2.4, up, car.vz + (az - car.z) * 2.4]
    if (y - car.carries(x, w, y, 0.5) > HIGH) walker.dives(v, fast > JUMP); else walker.thrown(v, fast > JUMP)
    car.happen('door', 0.8)
  }
  // A boat may also lie at a jetty, and the plane stand on an island in the sky.
  footing(car, x, z) { return car.family === 'boat' ? max(stand(x, z), car.carries(x, z, car.y, 1.3)) : car.aloft ? car.carries(x, z, car.y, 0.5) : stand(x, z) }
  climbs(car) { return car.s * sin(car.path) }
  path(ride, from, out = false) {
    const { car, seat } = ride
    // What there is to stand on beside it: ground, or water to swim in.
    const floor = (x, z) => { const [a, y, b] = car.spot(x, 0, z); return clamp(this.footing(car, a, b) - y, -1.6, 1.2) }
    ride.way = mounting(car, seat, car.local(...from), out, floor)
    ride.clock = 0; ride.gripped = null
  }
  // The feet are on the ground again.
  out(walker) {
    const { ride } = walker, { car, seat, goal, way } = ride, end = car.spot(...way.at(-1).at)
    // The ride may have drifted away with the door open.
    const at = hypot(end[0] - goal[0], end[2] - goal[2]) < 0.4 ? goal : car.exit(seat)
    if (car.who[seat] === (walker.me ?? 'me')) car.who[seat] = null
    walker.ride = null
    Object.assign(walker, { x: at[0], foot: at[1], z: at[2], rise: 0, jerk: 0 })
    walker.pitch = max(-0.3, min(0.2, walker.pitch))
  }
  place(walker, dt = 0) {
    const { ride } = walker, { car, seat } = ride
    if (ride.way) { this.move(walker, dt); return }
    ride.sat = 1; ride.move = null
    ;[walker.x, walker.foot, walker.z] = car.spot(...car.seats[seat])
    ride.yaw = car.yaw + (car.twirl ?? 0)
    car.leaning(ride.lean)
    // Where the paws hold the wheel or the stick.
    ride.grips = seat ? null : [-1, 1].map(s => new Vector3(...car.spot(...car.grip(s))))
  }
  // On the way in or out: where the dog is now, which way it looks, and what its body does.
  move(walker, dt) {
    const { ride } = walker, { car, way } = ride, last = way.at(-1).t, was = ride.clock
    ride.clock = min(last, was + dt)
    const now = sample(way, ride.clock), at = car.spot(...now.at), out = way.out
    if (now.how === 'walk') at[1] = max(at[1], this.footing(car, at[0], at[2]))
    ;[walker.x, walker.foot, walker.z] = at
    ride.sat = smooth(out ? 1 - ride.clock / last : ride.clock / last)
    const face = now.face === null ? walker.yaw : car.yaw + now.face, turn = 1 - exp(-dt * 13)
    ride.yaw = near(ride.yaw + near(face - ride.yaw) * turn)
    car.leaning(ride.lean).slerp(level, 1 - ride.sat)
    ride.move = { sit: now.sits ? 1 : 0, cab: now.low ? 1 : 0, pace: now.how === 'walk' ? now.pace : 0, climb: now.how === 'climb' ? 2 : 0, aloft: now.how === 'drop' || now.how === 'climb', rise: now.rise }
    if (way.open.some(k => was < k && ride.clock >= k)) car.happen('door', 0.8)
    if (now.grip && ride.gripped !== now.grip) { ride.gripped = now.grip; ride.reach = car.spot(...now.grip) }
    if (!out && ride.still) { const k = 1 - exp(-dt * 4.5); walker.yaw += near(car.yaw - walker.yaw) * k; walker.pitch += ((car.family === 'plane' ? 0.02 : -0.12) - walker.pitch) * k }
  }
  // `ask` is what the player wants: gas, steer, brake, and whether the view was turned by hand.
  update(dt, walker, ask = {}) {
    // With a referee the player's own ride goes in whole ticks, see drive.js.
    if (this.drive) this.drive.runs(dt, walker, ask)
    const { ride } = walker, mine = ride?.car
    // `guest` is the player's kart in a race: it belongs to no place in the valley.
    for (const r of this.guest ? [...this.list, this.guest] : this.list) {
      if (r.remote) { r.remote(dt); continue }
      if (r.away) continue
      if (this.drive?.does(r, mine)) continue
      r.update(dt, r.mine && mine === r && ride.seat === 0 && !ride.way ? this.wants(dt, walker, ask) : {})
      if (r !== this.guest) this.homes(r, Date.now() / 1000, [walker, ...this.eyes])
    }
    if (ride?.car) this.seated(dt, walker, ask.turned)
    this.doors(walker.ride)
    this.walls(walker, dt)
  }
  // What the driver asks of the ride, by keys and by looks.
  // `free`: thumbs steer, and the view looks round without turning the wheel.
  wants(dt, walker, { gas = 0, steer = 0, brake = 0, boost = 0, turned = false, free = false }) {
    const { ride } = walker, r = ride.car
    if (r.family === 'plane') { walker.yaw += steer * dt * 1.4; return { gas, brake, steer: 0, boost, aim: { yaw: walker.yaw, pitch: walker.pitch } } }
    ride.round = free && ride.still < 1.2 && r !== this.guest
    if (free) ride.hand = 0.7
    else if (r === this.guest) {
      // The view stays behind a kart, unless the hand on the mouse steers.
      ride.free = turned ? 0.5 : max(0, (ride.free ?? 0) - dt)
      ride.hand = steer || !ride.free || r.stun || r.dizzy || r.pilot ? 0.7 : 0
    } else {
      // Let go of the keys, it first runs out of its turn; only then the eyes lead again.
      ride.hand = steer ? 0.7 : turned || abs(r.spin) < 0.04 ? 0 : max(0, ride.hand - dt)
    }
    return { gas, steer, brake, ...r.tank !== undefined && { boost }, aim: ride.hand ? null : { yaw: walker.yaw, pitch: walker.pitch } }
  }
  // It stays where it is left. Empty for two days on land that is everybody's, it goes home, or back to the shed it came from, when nobody
  // looks: none of these. A wreck goes soon. True when it is somewhere else now.
  homes(r, now, near) {
    const alone = r.who.every(w => w === null), astray = !r.away && (r.spare || hypot(r.x - r.home[0], r.z - r.home[1]) > 6)
    if (r.theirs) return false
    r.since ||= now
    // Its home was taken when it had to go; when that is free again it is back.
    if (r.away) return !r.spare && this.unseen(r, r.home, near) && free(this.list, r, r.home) && this.comes(r, r.home, now)
    if (!alone || !astray && !r.wreck || !(r.since <= now) || !r.wreck && this.stays(r)) { r.since = now; return false }
    if (now - r.since <= (r.wreck ? r.waits / 3 : r.hurries ? r.waits : KEEP) || !this.unseen(r, [r.x, r.z], near)) return false
    this.goes(r, now)
    return true
  }
  unseen(r, [x, z], near) { return near.every(e => hypot(e.x - x, e.z - z) > r.sight) }
  goes(r, now) { r.by = null; r.since = now; if (r.spare || !free(this.list, r, r.home)) r.vanish(); else r.reset() }
  comes(r, at, now) { r.reset(at); r.since = now; r.by = null; return true }
  // On a plot that somebody rents or owns, and not more of them there than have room. Not known yet whose it is: then it stays, too.
  stays(r) {
    if (this.held && !this.held.size) return false
    const id = plotAt(r.x, r.z)
    return !!id && (!this.held || this.held.has(id)) && this.list.reduce((n, o) => n + (o !== r && !o.away && o.since > r.since && plotAt(o.x, o.z) === id ? 1 : 0), 0) < KEPT
  }
  // One of the dogs who look after them brings one out for `id`: { r, gone }, or { no } with a word why not. Asked again before
  // anybody got into it, another one takes its place. `near`: all who are about, `gone`: what went back for it.
  brings(family, id, now, near) {
    const { pads } = KEEPERS[family], all = this.list.filter(r => r.family === family && !r.hurries), fresh = r => !r.away && r.by !== null && r.who.every(w => w === null)
    const old = all.find(r => fresh(r) && r.by === id) ?? all.find(r => fresh(r) && now - r.since > HOLDS), at = old ? [old.x, old.z] : null
    const shed = all.filter(r => r.away), next = shed.find(r => this.list.indexOf(r) > this.turns[family]) ?? shed[0]
      // None left: the one that is empty for longest, where nobody sees it go.
      ?? (old ? null : all.filter(r => !r.wreck && r.by === null && r.who.every(w => w === null) && now - r.since > IDLE && (r.spare || hypot(r.x - r.home[0], r.z - r.home[1]) > 6) && !this.stays(r) && this.unseen(r, [r.x, r.z], near)).sort((a, b) => a.since - b.since)[0])
    if (!next) return { no: 'none' }
    const pad = pads.find(p => at && hypot(at[0] - p[0], at[1] - p[1]) < 3 && free(this.list.filter(r => r !== old), next, p, near)) ?? pads.find(p => free(this.list, next, p, near))
    if (!pad) return { no: 'blocked' }
    if (old) old.vanish()
    this.comes(next, pad, now); next.by = id; this.turns[family] = this.list.indexOf(next)
    next.happen('fresh')
    return { r: next, gone: old ?? null }
  }
  // Whoever sits in one: the eyes turn along, and the way in or out goes on.
  seated(dt, walker, turned) {
    const { ride } = walker, mine = ride.car, turn = near(mine.yaw - ride.was)
    ride.was = mine.yaw; ride.since += dt
    ride.still = turned ? 0 : ride.still + dt
    const pilot = mine.family === 'plane' && ride.seat === 0 && !mine.loose, driver = mine.family !== 'plane' && ride.seat === 0
    if (ride.way) walker.yaw += turn
    else if (driver) {
      // It goes where the driver looks. Steered by keys, the eyes turn along and look ahead again.
      if (ride.hand) walker.yaw += turn + (ride.round ? 0 : near(mine.yaw - walker.yaw) * (1 - exp(-dt * 3)))
      if (ride.still > 1.4 && abs(mine.speed) > 1.5) walker.pitch += (-0.12 - walker.pitch) * (1 - exp(-dt * 1.3))
    } else if (!pilot) {
      // The eyes turn along, and look ahead again after a while.
      walker.yaw += abs(turn) < 1 ? turn : near(mine.yaw - walker.yaw)
      if (ride.still > 1.4 && abs(mine.speed) > 1.5) { const k = 1 - exp(-dt * 2.2); walker.yaw += near(mine.yaw - walker.yaw) * k; walker.pitch += (-0.12 - walker.pitch) * k * 0.6 }
    } else if (abs(near(walker.yaw - mine.yaw)) > 2.4) walker.yaw = mine.yaw + 2.4 * sign(near(walker.yaw - mine.yaw))
    if (mine.loose) walker.pitch += (-0.2 - walker.pitch) * min(1, dt * 3)
    this.place(walker, dt)
    // With a referee the ticks say when one is in or out.
    if (!this.drive && ride.way && ride.clock >= ride.way.at(-1).t) this.arrives(walker)
  }
  arrives(walker) { const { ride } = walker; if (ride.way.out) this.out(walker); else { ride.way = null; ride.since = 0; this.place(walker) } }
  // The truck's doors: open while somebody passes them.
  doors(ride) {
    for (const r of this.list) r.ajar = [0, 0]
    for (const f of this.eyes) if (f.mounts && f.car.kind === 'truck' && f.at < 2 && hypot(f.x - f.car.x, f.z - f.car.z) < 1.9) f.car.ajar[f.car.local(f.x, f.foot, f.z)[0] < 0 ? 0 : 1] = 1
    const { car, way, clock, seat } = ride ?? {}
    if (car?.kind === 'truck' && way && seat < 2 && clock > way.open[0] && clock < way.open[1]) car.ajar[way.side < 0 ? 0 : 1] = 1
  }
  bars(r, list) {
    const c = r.long - r.half, u = sin(r.yaw) * c, w = -cos(r.yaw) * c
    list.push(r.x, r.z, u, w, r.half, r.y + r.roof, 0)
    for (const [x, y, z, half, round] of r.wings ?? []) {
      const a = r.spot(x - half, y, z), b = r.spot(x + half, y, z)
      list.push((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, (b[0] - a[0]) / 2, (b[2] - a[2]) / 2, round, (a[1] + b[1]) / 2, (b[1] - a[1]) / 2)
    }
  }
  // For whoever walks they are walls that move, and that push.
  walls(walker, dt) {
    const list = [], mine = walker.ride?.car
    this.knocked = 0
    for (const r of this.list) if (r !== mine && !r.gone && !r.away && !r.flying && !r.loose) {
      this.bars(r, list)
      const hit = this.runs(r, walker)
      if (!hit) continue
      if (this.drive) this.drive.struck(walker, hit); else tossed(walker, hit)
      this.knocked = hit.fast
    }
    if (walker.movers.length !== list.length) walker.movers = new Float32Array(list); else walker.movers.set(list)
  }
  // Does it run into whoever walks there? `more`: with so much room to spare.
  runs(r, walker, more = 0) {
    if (walker.ride || walker.tumble || walker.dive) return null
    const c = r.long - r.half, u = sin(r.yaw) * c, w = -cos(r.yaw) * c, dx = walker.x - r.x, dz = walker.z - r.z, t = along(dx, dz, u, w), a = dx - u * t, b = dz - w * t, d = hypot(a, b) || 1, fast = hypot(r.vx, r.vz)
    return fast > 3 && d < r.half + 0.34 + more && walker.foot < r.y + 1.2 + more && walker.foot > r.y - 0.6 - more && a * r.vx + b * r.vz > -0.2 - more * fast && walker.grounded ? { fast, vx: r.vx, vz: r.vz, a: a / d, b: b / d, d } : null
  }
}
// Run over? No: up in the air, and nobody is hurt.
export function tossed(walker, { fast, vx, vz, a, b }) {
  if (fast > 7) { walker.thrown([vx * 0.9 + a * 2, min(7, 3 + fast * 0.22), vz * 0.9 + b * 2], true); return }
  walker.rise = min(5, 2.6 + fast * 0.18); walker.grounded = false
  walker.go[0] = vx * 0.9 / 60 + a * 0.03; walker.go[1] = vz * 0.9 / 60 + b * 0.03
}
