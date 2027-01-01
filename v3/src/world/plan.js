import { FIELDS, HALF, LAKE, SIZE, clamp, crops, ground, pathway, road, shore, slope, smooth, snow, soil, trail } from './terrain.js'
import { CITY, below } from './under.js'
import { way } from './lands.js'
import { vault } from './ruins.js'

// The village on paper: where its houses, streets and the airstrip are.
const { abs, hypot, max, min } = Math

// Each house: name, middle of its front, width, depth, and which way the front looks
// (quarter turns: 0 south, 1 east, 2 north, 3 west). `tall` is how high one can stand and still
// be inside, where it is more than one storey.
// In front of the market: where everybody begins, and comes back to when stuck.
export const START = { x: 53.4, z: 105, yaw: -1.62 }
export const HOUSES = [
  { key: 'school', name: 'Sunvale School', x: -6.4, z: 77, w: 13, d: 12, turn: 1 },
  { key: 'diner', name: 'Bone Appétit', x: -6.4, z: 92, w: 11, d: 10, turn: 1 },
  { key: 'club', name: 'Club Howl', x: -6.4, z: 120, w: 12, d: 13, turn: 1 },
  { key: 'cabaret', name: 'The Velvet Paw', x: -6.4, z: 134.5, w: 12, d: 13, turn: 1 },
  { key: 'fire', name: 'Fire Station', x: -6.4, z: 147, w: 9, d: 9, turn: 1 },
  { key: 'hospital', name: 'Vale Hospital', x: 6.4, z: 77, w: 15, d: 13, turn: 3 },
  { key: 'grocer', name: 'Fetch & Carry', x: 6.4, z: 92.5, w: 10, d: 10, turn: 3 },
  { key: 'cinema', name: 'Moonlight Cinema', x: 6.4, z: 120, w: 12, d: 14, turn: 3 },
  { key: 'gym', name: 'Zoomies Gym', x: 6.4, z: 134, w: 10, d: 11, turn: 3 },
  { key: 'library', name: 'Library', x: 6.4, z: 146.5, w: 10, d: 10, turn: 3 },
  { key: 'cafe', name: 'Café Crumb', x: 30.2, z: 100.6, w: 9, d: 9, turn: 0 },
  { key: 'tailor', name: 'Fur & Thread', x: 41.9, z: 100.6, w: 9, d: 9, turn: 0 },
  { key: 'parkour', name: 'Leap & Bounds', x: 53.5, z: 100.6, w: 10, d: 9, turn: 0 },
  { key: 'paintball', name: 'Splat Happens', x: 65.5, z: 100.6, w: 10, d: 9, turn: 0 },
  { key: 'dodgeball', name: 'Duck & Cover', x: -25.6, z: 111.4, w: 10, d: 9, turn: 2 },
  { key: 'office', name: 'Home Turf', x: -23.5, z: 100.6, w: 9, d: 9, turn: 0 },
  { key: 'townhall', name: 'Town Howl', x: -33.5, z: 103.4, w: 14, d: 16, turn: 1 },
  { key: 'cottage', name: 'Cottage', x: 34, z: 111.4, w: 9, d: 9, turn: 2 },
  { key: 'garage', name: 'Garage', x: 49, z: 111.4, w: 10, d: 10, turn: 2 },
  { key: 'karting', name: 'Zoomies Karting', x: 61.5, z: 111.4, w: 11, d: 9, turn: 2 },
  { key: 'hangar', name: 'Sunvale Airfield', x: -40, z: 151.5, w: 17, d: 13, turn: 0, tall: 5 },
  // The new quarter around the market, with rooms on two floors, and the cabin at the lake; see quarter.js.
  { key: 'inn', name: 'The Wet Nose', x: 26, z: 70.6, w: 12, d: 10, turn: 0, tall: 6.4 },
  { key: 'bakery', name: 'The Upper Crust', x: 38.5, z: 70.6, w: 10, d: 9, turn: 0, tall: 6.4 },
  { key: 'clubhouse', name: 'The Fetch Club', x: 50.5, z: 70.6, w: 11, d: 10, turn: 0, tall: 6.4 },
  { key: 'lodge', name: 'Slippery Slope', x: 32.2, z: 81.4, w: 10, d: 9, turn: 2, tall: 6.4 },
  { key: 'post', name: 'Sunvale Post', x: 61, z: 76, w: 10, d: 9, turn: 3, tall: 6.4 },
  { key: 'tackle', name: 'Gone Fishing', x: -30, z: 72, w: 8, d: 6.5, turn: 0 }
]
// From a house's own square to the land. In its own square the front is at z = 0 and the rooms lie behind it, at negative z.
export const spin = (turn, x, z) => turn === 0 ? [x, z] : turn === 1 ? [z, -x] : turn === 2 ? [-x, -z] : [-z, x]
export const place = (h, x, z) => { const [a, b] = spin(h.turn, x, z); return [h.x + a, h.z + b] }
export const box = h => {
  const [a, b] = place(h, -h.w / 2, 0), [c, d] = place(h, h.w / 2, -h.d)
  return [min(a, c), min(b, d), max(a, c), max(b, d)]
}
const boxes = HOUSES.map(box)
// Metres from a rectangle; negative inside.
const rect = (x, z, a, b, c, d) => { const u = max(a - x, x - c), w = max(b - z, z - d); return u > 0 && w > 0 ? hypot(u, w) : max(u, w) }
export const housed = (x, z) => boxes.reduce((n, b) => min(n, rect(x, z, ...b)), 99)
// Whoever stands on a roof, `y` high, is not in the house.
export const houseAt = (x, z, y = 0) => { const h = HOUSES[boxes.findIndex(b => rect(x, z, ...b) < 0)]; return h && y < (h.tall ?? 3.6) ? h : null }
// The light in a house, red green blue, for whoever and whatever is in it. The last number is 0 outdoors.
const MOOD = { club: [0.62, 0.50, 0.92, 1], cabaret: [0.92, 0.72, 0.70, 1], cinema: [0.62, 0.58, 0.82, 1] }, DAY = [1, 0.975, 0.94, 1], TOMB = [0.82, 0.68, 0.70, 1], OUT = [1, 1, 1, 0]
// The Town Howl is a theatre: warm where one comes in, dark in the rows, bright on the stage.
const FOYER = [0.80, 0.68, 0.64, 1], ROWS = [0.43, 0.38, 0.55, 1], STAGE = [1.06, 1.0, 0.90, 1]
const between = (a, b, t) => a.map((v, i) => v + (b[i] - v) * smooth(t))
const theatre = ([, z]) => z > -8 ? between(FOYER, ROWS, (-4.6 - z) / 1.6) : between(ROWS, STAGE, (-11.2 - z) / 1.2)
export const mood = (x, z, y) => { const h = houseAt(x, z, y); return h ? h.key === 'townhall' ? theatre(spin((4 - h.turn) % 4, x - h.x, z - h.z)) : MOOD[h.key] ?? DAY : vault(x, z, y) || y !== undefined && below(x, z, y) ? TOMB : OUT }

export const STRIP = { x: 0, z: 161, half: 64, wide: 5 }
export const CROSS = { x: 0, z: 106, r: 8.6, island: 2.7 }   // the round square with the fountain
export const GREEN = [49.8, 84.2]            // the big tree on the market
// Metres to the nearest street, negative on it.
export function street(x, z) {
  if (z < 56) return 9
  const main = max(abs(x - road(z)) - 3.1, 66 - z, z - 158), cross = rect(x, z, -32.4, 103.4, 62, 108.6)
  const ring = hypot(x - CROSS.x, z - CROSS.z) - CROSS.r
  // Paw Lane leads north from the cross street, High Street east from its end to the post office.
  const quarter = min(rect(x, z, 19.8, 73.4, 24.2, 104), rect(x, z, 19.8, 73.4, 60.4, 78.6))
  return min(main, cross, ring, quarter, runway(x, z), rect(x, z, -47.5, 151.8, -32.5, 157), rect(x, z, 45.6, 108, 52.4, 111.4))
}
export const runway = (x, z) => rect(x, z, STRIP.x - STRIP.half, STRIP.z - STRIP.wide, STRIP.x + STRIP.half, STRIP.z + STRIP.wide)
// Flagstones along the streets and around the houses.
export function paving(x, z) {
  if (z < 66) return 9
  const isle = hypot(x - CROSS.x, z - CROSS.z) - CROSS.island
  const side = z < 153 ? street(x, z) - 2.6 : 9, yard = housed(x, z) - 0.7
  // The lane to the Zoomie Run, and no grass through its lowest plate.
  const lane = min(rect(x, z, 40, 108, 42.5, 126), rect(x, z, 38.8, 125.4, 43.7, 131.2))
  const market = min(rect(x, z, 39, 78, 60.6, 90.4), rect(x, z, 46.4, 90, 48.4, 103.4))   // and the alley to it
  return min(isle, max(min(side, yard, lane, market), -street(x, z)))
}
// Bare earth and sand: the trail out of the meadow, the way up the mountain, the beach, the ways out.
export function earth(x, z) {
  if (max(abs(x), abs(z)) >= HALF) return way(x, z)[0] - 1.7
  if (z > 50) {
    const trackway = max(abs(x - road(z)) - 1.35 - max(0, z - 60) * 0.12, 50 - z, z - 67)
    const sand = abs(x - LAKE.x) > 32 || abs(z - LAKE.z) > 26 ? 9 : (shore(x, z) - 1.45) * 7
    const angler = x < 0 && z < 80 ? hypot(...((t) => [x + 2 + 28 * t, z - 67.6 - 6 * t])(max(0, min(1, (-28 * (x + 2) + 6 * (z - 67.6)) / 820)))) - 0.9 : 9   // to the cabin at the lake
    return min(trackway, sand, angler, way(x, z)[0] - 1.7)
  }
  return z < -50 ? pathway(x, z)[0] - 1.25 : 9
}
function outside(x, z) {
  if (earth(x, z) < 0) return 'earth'
  if (hypot(...slope(x, z)) > 0.85) return 'rock'
  if (snow(x, z) > 0.2) return 'snow'
  return soil(x, z, ground(x, z)).sand > 0.5 ? 'sand' : 'grass'
}
// What a place is made of, for feet, wheels and their sounds.
export function terra(x, z, y) {
  if (below(x, z, y)) return shore(x, z, y) < 1 ? 'water' : hypot((x - CITY[0]) / CITY[2], (z - CITY[1]) / CITY[3]) < 1 ? 'paving' : 'rock'
  if (shore(x, z) < 1) return 'water'
  if (max(abs(x), abs(z)) >= HALF) return outside(x, z)
  if (street(x, z) < 0) return 'road'
  if (paving(x, z) < 0 || housed(x, z) < 0) return 'paving'
  if (snow(x, z) > 0.2) return 'snow'
  if (earth(x, z) < 0) return z > 50 && shore(x, z) < 2 ? 'sand' : 'earth'
  if (abs(z) < 57 && abs(x - trail(z)) < 1.3 || crops(x, z)) return 'earth'
  const steep = max(abs(x), z < 0 ? -z : 0) > 66
  return steep ? 'rock' : 'grass'
}

// The same, drawn as a map for the shader: street, paving and earth as distances, and soft shade.
export const PLAN = 1024
export function chart(shade) {
  const map = new Uint8Array(PLAN * PLAN * 4), step = (SIZE - 1) / PLAN, code = d => clamp(0.5 - d / 6, 0, 1) * 255
  for (let j = 0, k = 0; j < PLAN; j++) for (let i = 0; i < PLAN; i++, k += 4) {
    const x = (i + 0.5) * step - HALF, z = (j + 0.5) * step - HALF
    if (z > 98 && (z > 175 || abs(x) > 80) && way(x, z)[0] < 9) { map[k + 2] = code(earth(x, z)); continue }
    if (abs(x) > 80 || z > 175 || z < -116 || z > -49 && z < 50) continue
    map[k] = code(street(x, z)); map[k + 1] = code(paving(x, z)); map[k + 2] = code(earth(x, z))
    // Walls darken the ground at their feet.
    if (z > 66) map[k + 3] = 150 * (1 - smooth(max(0, housed(x, z)) / 1.1))
  }
  for (const [x, z, r, dark] of shade) {
    const a = (x + HALF) / step, b = (z + HALF) / step, R = r / step
    for (let j = max(0, Math.floor(b - R)); j < min(PLAN, b + R); j++) for (let i = max(0, Math.floor(a - R)); i < min(PLAN, a + R); i++) {
      const d = ((i + 0.5 - a) ** 2 + (j + 0.5 - b) ** 2) / (R * R), k = (j * PLAN + i) * 4 + 3
      if (d < 1) map[k] = max(map[k], dark * (1 - d * d))
    }
  }
  return map
}
