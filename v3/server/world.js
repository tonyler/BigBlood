import './quiet.js'
import { plant, SHADE } from '../src/world/plants.js'
import { dig, ground } from '../src/world/terrain.js'
import { grow } from '../src/world/beyond.js'
import { START } from '../src/world/plan.js'
import { village } from '../src/world/village.js'
import { SPARE } from '../src/world/flora.js'
import { Blocks } from '../src/world/blocks.js'
import { Ages } from '../src/game/ages.js'
import { Crowns } from '../src/world/crowns.js'
import { Course } from '../src/game/course.js'
import { Heart } from '../src/game/heart.js'
import { Rides } from '../src/game/rides.js'
import { laid, socketWalls, stock } from '../src/game/items.js'

// The same valley as in the page, without a picture: what is solid, what lies about, what moves.
export function world() {
  const planted = new Float32Array(1440000), shade = new Uint8Array(SHADE * SHADE)
  const { records, walls: timber } = grow(planted.subarray(0, plant(planted, shade) * 8))
  dig()
  const town = village(), posts = town.folk.filter(f => !f.doing?.sit).map(({ at: [x, y, z] }) => [x - 0.12, z - 0.12, x + 0.12, z + 0.12, y, y + 0.9, 0, 0])
  // The picture of the village, 80 MB that nobody looks at here. The page lets go of it as well, once it is on the graphics chip.
  town.houses = town.street = town.ruins = null
  for (const sign of town.signs) sign.kit = null
  const walls = new Float32Array([...timber, ...socketWalls(), ...new Float32Array(SPARE * 7)])
  walls.blocks = new Blocks([...town.solids, ...posts])
  walls.crowns = new Crowns(records)
  const items = stock(); items.push(...laid(town.wares))
  const course = new Course(walls), floats = course.floats.map(f => {
    const all = Array.from({ length: 900 }, (_, i) => f.path(i * 1.37)), ends = i => all.reduce(([a, b], v) => [Math.min(a, v[i]), Math.max(b, v[i])], [1e9, -1e9])
    const [[x0, x1], [y0, y1], [z0, z1]] = [0, 1, 2].map(ends)
    return [f.b[0] + x0 - 5, f.b[4] + y0 - 5, f.b[1] + z0 - 5, f.b[2] + x1 + 5, f.b[5] + y1 + 5, f.b[3] + z1 + 5]
  })
  // Rides sink into their springs in the first seconds. Every page sees that, so it is done here as well.
  const parked = new Rides(walls).list.filter(r => !r.spare).map(r => { for (let n = 0; n < 240; n++) r.update(1 / 60, {}); return r.pack() })
  // The doors in the mountain stand in the ground of all valleys; how far each is open is up to its judge.
  return { walls, town, items, course, floats, parked, ages: new Ages(walls), heart: new Heart(walls), start: { ...START, foot: ground(START.x, START.z) } }
}
