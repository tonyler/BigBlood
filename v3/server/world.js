import './quiet.js'
import { plant, SHADE } from '../src/world/plants.js'
import { dig, ground } from '../src/world/terrain.js'
import { grow } from '../src/world/beyond.js'
import { village } from '../src/world/village.js'
import { SPARE } from '../src/world/flora.js'
import { Blocks } from '../src/world/blocks.js'
import { Course } from '../src/game/course.js'
import { laid, socketWalls, stock } from '../src/game/items.js'
import { Rides } from '../src/game/rides.js'

// The same valley as in the page, without a picture: what is solid, what lies about, what moves.
export function world() {
  const planted = new Float32Array(1440000), shade = new Uint8Array(SHADE * SHADE)
  const { walls: timber } = grow(planted.subarray(0, plant(planted, shade) * 8))
  dig()
  const town = village(), posts = town.folk.filter(f => !f.doing?.sit).map(({ at: [x, y, z] }) => [x - 0.12, z - 0.12, x + 0.12, z + 0.12, y, y + 0.9, 0, 0])
  const walls = new Float32Array([...timber, ...socketWalls(), ...new Float32Array(SPARE * 7)])
  walls.blocks = new Blocks([...town.solids, ...posts])
  const items = stock(); items.push(...laid(town.wares))
  return { walls, town, items, course: new Course(walls), rides: new Rides(walls).list, start: { x: 53.4, z: 105, foot: ground(53.4, 105), yaw: -1.62 } }
}
