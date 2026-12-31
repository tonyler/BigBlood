import { SITES } from './lands.js'
import { ground } from './terrain.js'
import { post } from './craft.js'

// The signposts out in the land, where ways part: x, z, and what they point to. Each is a shape of its own:
// as parts of the village's street they made its shape, with all its shadow, reach over half of the world.
const POSTS = [
  // At the beach, and before the rope bridge.
  [408.5, 109.4, [['BOATS', 436, 112], ['VILLAGE', 260, 112]]],
  [-524.5, -14.6, [['TEMPLE', -634, -20], ['TREE CAMP', SITES[4][0], SITES[4][1]], ['VILLAGE', -300, 132]]],
  // Before the pyramids: left to the farm.
  [47.6, 436.2, [['BARLEYBARK', 74, 441], ['PYRAMIDS', 40, 500], ['VILLAGE', 17, 326]]],
  // Where the ways to the hamlets branch off.
  [17.4, 326.6, [['PYRAMIDS', 40, 440], ['VILLAGE', 6, 262]]],
  [326.6, 104.6, [['SALTPAW', 340, 40], ['BARKWOOD', 340, 40], ['BEACH', 398, 110], ['VILLAGE', 262, 122]]],
  [-441.6, 63.6, [['HOWLHORN', -400, 20], ['BONGO BEND', -540, 45], ['TEMPLE', -500, -8], ['VILLAGE', -300, 132]]],
  [337.4, -35.2, [['BARKWOOD', 326, -130], ['SALTPAW', 400, -62], ['VILLAGE', 342, 40]]],
  [-752.4, 158.8, [['BONGO BEND', -860, 150], ['VILLAGE', -700, 175]]],
  [-419.4, -671.8, [['HOWLHORN', -352, -687], ['VILLAGE', -424, -640]]]
]
export const SIGNPOSTS = POSTS.map(([x, z, arms]) => ({ name: 'signpost', site: [0, 0, 0, 0], middle: [x, z], wide: 1.5, reach: 450, rooms: [], lamps: [], build: k => post(k, x, ground(x, z), z, arms) }))
