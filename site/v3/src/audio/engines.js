import { desk, playAt } from './sound.js'

// What the rides sound like: loops of real engines from rides.mp3, turned faster and slower with the speed,
// and real wind or rushing water around them. The truck is electric, so an electric motor hums in it.
const { min, max, abs } = Math
// How far one hears it, how dull it is, the pitch the recording was made at, how much it bends with the speed, and how loud it is.
// Rides stay behind the birds and the talk: everything below is scaled by QUIET, and once more for whoever sits inside.
export const QUIET = 0.24, INSIDE = 0.75
export const VOICES = {
  truck: { far: 30, soft: 1400, at: 120, bend: 0.45, loud: 3.7 },
  buggy: { far: 42, soft: 1500, at: 42, bend: 0.65, loud: 3.1 },
  jet: { far: 60, soft: 2000, at: 90, bend: 0.7, loud: 3.7 },
  kart: { far: 34, soft: 1240, at: 45, bend: 0.65, loud: 3.6 },
  boat: { far: 55, soft: 1040, at: 34, bend: 0.6, loud: 4 },
  plane: { far: 80, soft: 1120, at: 52, bend: 0.7, loud: 3.3 }
}
const AIR = { wind: 2.1, rush: 3.2, roar: 2.1 }
const sets = new Map()
// One ride: its engine, if it has one, and what rushes past it. Null while the recordings are on their way.
function build({ ctx, out, loop }, kind, rush = 'wind') {
  const n = loop(rush)
  if (!n) return null
  const volume = ctx.createGain(), side = ctx.createStereoPanner(), hum = ctx.createGain(), wind = ctx.createGain(), soft = ctx.createBiquadFilter(), air = ctx.createBiquadFilter(), near = ctx.createGain()
  volume.gain.value = hum.gain.value = wind.gain.value = 0; near.gain.value = AIR[rush]
  soft.type = 'lowpass'; air.type = 'bandpass'; air.Q.value = 0.6; air.frequency.value = 500
  n.connect(near).connect(air).connect(wind).connect(volume); volume.connect(side).connect(out)
  let turns = () => {}
  if (kind) {
    const { soft: dull, at, bend, loud } = VOICES[kind], engine = loop(kind), full = ctx.createGain()
    soft.frequency.value = dull; full.gain.value = loud
    engine.connect(full).connect(soft).connect(hum).connect(volume)
    turns = base => engine.playbackRate.setTargetAtTime(max(0.5, min(2.4, (base / at) ** bend)), ctx.currentTime, 0.08)
  }
  return { ctx, volume, side, hum, wind, air, soft, turns, skid: 0 }
}
// `snow`: how many metres behind the player an avalanche comes, if there is one.
export function engines(rides, walker, dt, karts = [], snow = null) {
  const d = desk()
  if (!d) return
  // The wind in its ears, all the way down.
  const { dive } = walker
  let sky = sets.get('sky')
  if (dive && (!sky || sky.ctx !== d.ctx)) sets.set('sky', sky = build(d, null))
  if (sky?.ctx === d.ctx) {
    const now = d.ctx.currentTime, fast = dive ? Math.hypot(...dive.v) : 0
    sky.volume.gain.setTargetAtTime(dive ? 1 : 0, now, 0.05)
    sky.wind.gain.setTargetAtTime(min(0.13, fast * 0.0055), now, 0.1); sky.air.frequency.setTargetAtTime(300 + fast * 32, now, 0.1)
  }
  // An avalanche rumbles, the deeper and louder the nearer it is.
  let roar = sets.get('roar')
  if (snow !== null && (!roar || roar.ctx !== d.ctx)) sets.set('roar', roar = build(d, null, 'roar'))
  if (roar?.ctx === d.ctx) {
    const now = d.ctx.currentTime, near = snow === null ? 0 : max(0, 1 - max(0, snow) / 150)
    roar.volume.gain.setTargetAtTime(near, now, 0.2)
    roar.wind.gain.setTargetAtTime(0.03 + 0.2 * near * near, now, 0.2); roar.air.frequency.setTargetAtTime(90 + 130 * near, now, 0.2)
  }
  // The karts of a race share a few engines, the player's own first.
  let n = 0
  for (const k of karts) {
    const { distance, pan } = d.at(k.x, k.z), own = walker.ride?.car === k, near = own ? INSIDE : 0.7 * max(0, 1 - distance / VOICES.kart.far) ** 2, name = (k.mail ? 'mail' : 'kart') + n++
    let s = sets.get(name)
    if (!s || s.ctx !== d.ctx) { s = build(d, k.mail ? 'plane' : 'kart'); if (!s) continue; sets.set(name, s) }
    const now = d.ctx.currentTime, to = (p, v, t = 0.06) => p.setTargetAtTime(v, now, t), base = 40 + 16 * max(0, k.gas) + k.whirl % 5 * 9 + k.whirl * 3 + (k.push > 0 ? 14 : 0)
    to(s.volume.gain, near * QUIET, 0.12); to(s.side.pan, own ? 0 : max(-1, min(1, pan)))
    s.turns(k.mail ? 26 + k.blades * 62 : base)
    // A plane hums by its propeller, whatever one asks of it.
    if (k.mail) { to(s.hum.gain, 0.08 + 0.1 * k.blades); to(s.soft.frequency, 1120); to(s.wind.gain, own ? min(0.12, abs(k.u) * 0.007) : 0); to(s.air.frequency, 380 + k.u * 38); continue }
    // A sled has no engine: only its runners hiss, higher on ice, and in the air it is the wind alone.
    if (k.sled) { to(s.hum.gain, 0); to(s.wind.gain, min(0.2, abs(k.u) * (k.ground ? 0.0085 : 0.004)) * (own ? 2.8 : 2)); to(s.air.frequency, 380 + abs(k.u) * 34 + 900 * (k.at.ice ?? 0)) }
    else { to(s.hum.gain, 0.05 + 0.08 * abs(k.gas)); to(s.wind.gain, own ? min(0.12, abs(k.u) * 0.0045) : 0); to(s.air.frequency, 600 + abs(k.u) * 30) }
    s.skid -= dt
    if (k.slide && k.ground !== false && s.skid <= 0) { s.skid = 0.36; playAt(k.sled ? 'whoosh' : 'skid', k.x, k.z, own ? 0.22 : 0.1) }
  }
  const mail = !!karts[0]?.mail
  for (const kind of ['kart', 'mail']) for (let i = (kind === 'mail') === mail ? n : 0; sets.has(kind + i); i++) sets.get(kind + i).volume.gain.setTargetAtTime(0, d.ctx.currentTime, 0.1)
  for (const r of rides.list) {
    if (r.away && !sets.has(r)) continue
    const { distance, pan } = d.at(r.x, r.z), { far } = VOICES[r.kind], inside = walker.ride?.car === r, near = inside ? INSIDE : max(0, 1 - Math.hypot(distance, r.y - walker.foot) / far) ** 2
    let s = sets.get(r)
    const busy = r.family === 'plane' ? r.blades > 0.02 : r.whirl > 0.05 || r.who[0] !== null
    if (!s || s.ctx !== d.ctx) {
      // Near one that stands still its sound is fetched already.
      if (!busy || !near) { if (near) d.warm(); continue }
      s = build(d, r.kind, r.family === 'boat' ? 'rush' : 'wind')
      if (!s) continue
      sets.set(r, s)
    }
    const now = d.ctx.currentTime, to = (p, v, t = 0.08) => p.setTargetAtTime(v, now, t)
    to(s.volume.gain, busy ? near * QUIET : 0, 0.15); to(s.side.pan, inside ? 0 : max(-1, min(1, pan)))
    if (r.family === 'car') {
      const base = r.kind === 'truck' ? 46 + r.whirl * 21 : 38 + 14 * abs(r.gas) + r.whirl % 7.5 * 7 + r.whirl * 2
      s.turns(base)
      to(s.hum.gain, r.who[0] === null ? 0 : 0.05 + 0.10 * abs(r.gas) + 0.004 * r.whirl)
      const soft = r.floor.every(f => f !== 'road' && f !== 'paving')
      to(s.wind.gain, min(0.16, abs(r.speed) * 0.006 * (soft ? 1.7 : 1) + r.slip * (soft ? 0.08 : 0))); to(s.air.frequency, soft ? 330 : 700 + abs(r.speed) * 30)
      s.skid -= dt
      const slides = !soft && (r.slip > 0.5 && r.whirl > 3 || (r.drift ?? 0) > 2.2)
      if (slides && s.skid <= 0) { s.skid = 0.32; playAt('skid', r.x, r.z, min(0.5, 0.15 + (r.drift ?? 0) * 0.06)) }
    } else if (r.family === 'boat') {
      // The engine, and the water that rushes past; in the air only the engine, and it howls.
      const jet = r.kind === 'jet', base = jet ? 62 + 105 * r.whirl : 30 + 52 * r.whirl
      s.turns(base)
      to(s.hum.gain, r.who[0] === null ? 0 : 0.035 + 0.11 * r.whirl); to(s.soft.frequency, (jet ? 800 : 600) + 1400 * r.whirl)
      to(s.wind.gain, r.air ? 0.02 : min(0.2, abs(r.speed) * 0.0085 + r.drift * 0.012)); to(s.air.frequency, 650 + abs(r.speed) * 45)
    } else {
      const base = 26 + r.blades * 62 + max(0, r.s - 12) * 0.9
      s.turns(base)
      to(s.hum.gain, r.blades < 0.02 ? 0 : 0.10 + 0.17 * r.blades); to(s.soft.frequency, 640 + 1120 * r.power)
      to(s.wind.gain, min(0.2, max(0, r.s - 3) * 0.010)); to(s.air.frequency, 380 + r.s * 38)
    }
  }
}
