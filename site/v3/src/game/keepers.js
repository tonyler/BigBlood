import { PLOTS } from '../world/plots.js'

// Three dogs look after the rides: Ace the planes, Sprocket the cars, and Marlin at the jetty the boats.
// Whoever talks to one of them gets a ride brought out, for nothing. It is one of those that wait nowhere
// to be seen, see SPARES in rides.js, and stays where it is left: for `KEEP` seconds on land that belongs
// to everybody, for good on a plot that somebody rents or owns.
const { abs, hypot } = Math
export const KEEP = 2 * 86400
export const KEPT = 6                     // so many on one plot stay for good; for more of them the days count there, too
export const HOLDS = 60                   // seconds it is kept for whoever asked for it
export const IDLE = 600                   // seconds empty before somebody else may have it, when there are no more
const CLOSE = 4, ROOM = 1.6               // metres: from the dog, and around whoever stands in the way
// `pads`: where it is brought to: [x, z, which way it looks], the first free one.
export const KEEPERS = {
  plane: { pads: [[-40, 162.5, Math.PI / 2], [-28, 162.5, Math.PI / 2]],
    here: ['One %, fresh from the shed. It is right outside.', 'The % is yours. Leave it wherever you like, it waits for you.', 'There. A %. Bring back a story, not the plane.'],
    swap: ['Not your colour? Then take the %.', 'As you wish. The %, then.'] },
  car: { pads: [[43.5, 107.2, -Math.PI / 2], [37.5, 107.2, -Math.PI / 2]],
    here: ['One %, tank full. It is right outside.', 'The % is yours. Park it wherever you like, it stays there.', 'A %. I have checked the brakes. Mostly.'],
    swap: ['Something else? Then the %.', 'Picky, I like that. The %, then.'] },
  boat: { pads: [[428, 115, Math.PI / 2], [425, 109.3, Math.PI / 2]],
    here: ['One %, dry on the inside. It lies beside the jetty.', 'The % is yours. Tie it up wherever you like.', 'A %. The bay is that way. All of it.'],
    swap: ['Rather something else? Then the %.', 'Back it goes. Here is the %.'] }
}
const NO = { blocked: ['Drive the one outside away first, then I bring the next.', 'There is no room to put another one just now.'], none: ['They are all out. Ask me again in a while.'], soon: ['One moment, I have only four paws.'], far: ['Come a little closer.'] }
let said = 0
// What the dog says to it. `no`: why there is none; `swap`: the one before went back.
export function answer(family, { name = '', no = null, swap = false }) {
  const lines = no ? NO[no] ?? NO.none : KEEPERS[family][swap ? 'swap' : 'here']
  return lines[said++ % lines.length].replace('%', name.toLowerCase())
}
export const by = (at, w) => hypot(at[0] - w.x, at[2] - w.z) < CLOSE && abs(at[1] - w.foot) < 2
// The plot a place lies on, or null.
export const plotAt = (x, z) => PLOTS.find(({ at }) => x > at[0] && x < at[2] && z > at[1] && z < at[3])?.id ?? null
const span = r => r.family === 'plane' ? 3.4 : r.long
// Whether one may be put there: nothing else stands there, and nobody.
export const free = (list, r, [x, z], near = []) => !list.some(o => o !== r && !o.away && hypot(o.x - x, o.z - z) < span(o) + span(r)) && !near.some(e => hypot(e.x - x, e.z - z) < r.long + ROOM)
