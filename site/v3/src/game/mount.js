// Getting into a ride and out of it again: a short path past the door, over the sill and onto
// the seat, told in the ride's own square, so it holds while the ride rolls, floats or leans.
const { hypot, min, max, abs, atan2, PI } = Math
const WALK = 3.6                       // how fast it hurries round to its door

// Knots of the path: { at, t when it is there, how it came: walk, climb, slip or drop }.
// `from` is where the dog stands, or where it will stand when it gets `out`.
export function mounting(car, seat, from, out = false, floor = () => 0) {
  const [sx, sy, sz] = car.seats[seat], side = abs(from[0]) > 0.3 ? Math.sign(from[0]) : sx < 0 ? -1 : 1
  let door, over, grip
  if (car.kind === 'truck' && seat > 1) {
    // Onto the bed: over the tailgate, or over the side.
    const tail = from[2] > 2.2 && abs(from[0]) < 1.25
    door = tail ? [sx, 0, 2.72] : [side * 1.4, 0, sz]; over = [tail ? [sx, 1.14, 2.12] : [side * 0.9, 1.4, sz]]
    grip = tail ? [sx, 1.1, 2.2] : [side * 0.85, 1.35, sz]
  } else if (car.kind === 'truck') {
    // Beside the handle, where the door swings past.
    door = [side * 1.46, 0, 0.88]; over = [[side * 0.84, 0.5, 0.3]]; grip = [side * 1, 0.95, 0.86]
    // From the wrong side it slides over the other seat, with its head down.
    if (side * sx < 0) over.push([side * 0.36, 0.53, 0.18])
  } else if (car.sill) {
    // Open on all sides: over the edge beside the seat, and across to the other one if need be.
    const [far, high] = car.sill
    door = [side * (car.half + 0.42), 0, sz]; over = [[side * far, high, sz]]; grip = [side * far, high + 0.05, sz]
    if (side * sx < -0.1) over.push([0, sy + 0.12, sz])
  } else {
    // The lower wing is the step, from behind it or from ahead, then one leg over the rim.
    const ahead = !out && from[2] < -0.3
    door = [side * 0.86, 0, ahead ? -1.14 : 0.52]; over = [[side * (ahead ? 0.7 : 0.56), 0.8, ahead ? -0.36 : 0.04], [side * 0.27, 1.36, sz - 0.02]]; grip = [side * 0.32, 1.38, ahead ? -0.1 : sz]
  }
  door[1] = floor(door[0], door[2])
  // It stands on the wing already.
  if (car.family === 'plane' && !out && from[1] > 0.6) { door = [side * 0.6, 0.8, 0]; over.shift() }
  const knots = [{ at: from, t: 0, how: 'walk' }]
  let t = 0
  const go = (at, how, time) => { knots.push({ at, how, t: t += time }) }
  if (out) {
    knots[0].at = [sx, sy, sz]
    for (const at of [...over].reverse()) go(at, 'slip', 0.3)
    if (over.length > 1 && car.family === 'plane') { knots.at(-1).how = 'drop'; knots.at(-1).t -= 0.04; t -= 0.04 }
    go(from, 'drop', 0.3 + max(0, over[0][1] - from[1]) * 0.09)
  } else {
    // Round the corner of the ride, if the door is on the other side of it.
    const w = car.half + 0.45, walk = at => { const a = knots.at(-1).at; go(at, 'walk', min(0.8, max(0.08, hypot(at[0] - a[0], at[2] - a[2]) / WALK))) }
    if (abs(from[0]) < car.half + 0.2 && abs(from[2] - door[2]) > 1.2) { const z = Math.sign(from[2]) * (car.long + 0.2); walk([side * w, floor(side * w, z), z]) }
    walk(door)
    go(door, 'stand', 0.24)
    for (const at of over) go(at, at === over[0] || car.family === 'plane' ? 'climb' : 'slip', at === over[0] ? 0.4 : 0.3)
    go([sx, sy, sz], 'slip', 0.32)
  }
  knots.out = out; knots.side = side; knots.grip = grip; knots.low = car.cab > seat
  // The door opens before the dog passes it and falls shut behind it.
  knots.open = out ? [0.02, t + 0.01] : [knots.find(k => k.how === 'stand').t - 0.16, t - 0.06]
  if (out) knots.open[1] = t - 0.01
  return knots
}
// Where on the path one is after so long.
export function sample(knots, clock) {
  let i = 1
  while (i < knots.length - 1 && clock > knots[i].t) i++
  const a = knots[i - 1], b = knots[i], long = b.t - a.t, k = long > 0 ? min(1, max(0, (clock - a.t) / long)) : 1, { how } = b, e = how === 'walk' ? k : k * k * (3 - 2 * k)
  const at = a.at.map((v, j) => v + (b.at[j] - v) * e), far = hypot(b.at[0] - a.at[0], b.at[2] - a.at[2]), last = i === knots.length - 1
  let rise = 0
  // Up in one push, over the edge and down; or a hop to the ground.
  if (how === 'climb') { at[1] = a.at[1] + (b.at[1] - a.at[1]) * Math.sin(min(1, k * 1.15) * PI / 2) + 0.1 * Math.sin(k * PI); rise = 2.6 * (1 - k) }
  if (how === 'drop') { const h = knots.low ? 0.01 : 0.12 + 0.05 * far; at[1] = a.at[1] + (b.at[1] - a.at[1]) * k * k + h * 4 * k * (1 - k); rise = (h * 4 * (1 - 2 * k) + (b.at[1] - a.at[1]) * 2 * k) / max(long, 0.1) }
  // Under a low roof it ducks at the door, stays down all the way over the seats, and stands up outside.
  const sits = knots.low ? how === 'slip' || how === 'climb' && k > 0.45 || how === 'drop' && k < 0.55 : knots.out ? i === 1 && k < 0.15 : last && k > 0.35
  // Which way it looks, seen from the ride: where it walks, then to the ride, at last ahead.
  const face = knots.out ? last ? null : knots.side * PI / 2 : how === 'walk' && far > 0.25 ? atan2(b.at[0] - a.at[0], -(b.at[2] - a.at[2])) : last && k > 0.1 || knots.low && how === 'slip' ? 0 : -knots.side * PI / 2
  return { at, how, rise, sits, low: knots.low && (sits || how === 'climb' && k > 0.1), face, pace: far / max(long, 0.05), grip: how === 'stand' ? knots.grip : null }
}
