import { within } from './hideaway.js'

// Who Ate the Pie?, what page and referee both know: how long everything takes, where in the village there is
// something to do, where the pies stand and where everybody meets.
export const PIE = {
  wait: 30, soon: 3, again: 15,        // seconds: for others to join, once somebody says go, between two games
  jobs: 320, talk: 60, told: 8, end: 20, // for the jobs of one game, all meetings left out; to argue and vote; to read who it was
  case: 260,                           // for a dog alone with the village
  most: 12, least: 3,                  // dogs in one game; with fewer than that the thief is a dog of the village
  work: 4, eat: 2.5,                   // seconds to stand still for
  hungry: 16, full: 12,                // until the thief may eat the first time and after each meeting; after each pie
  crumbs: 20,                          // seconds they fall from whoever just ate
  smell: 11, sees: 15, dust: 32,       // metres from which on a page is told of crumbs, of an empty plate and of somebody busy
  reach: 1.7, call: 2.6,               // metres to a job or a plate, and to the baker's bell
  calm: 20,                            // seconds in which the baker calls nobody
  still: 0.7,                          // metres one may move at work
  tries: 3, suspects: 8,
  points: { town: 3, right: 1, thief: 5 }
}
// So many pies the thief needs, and so many jobs each dog gets.
export const needs = dogs => dogs < 5 ? 4 : dogs < 8 ? 5 : 6
export const chores = dogs => dogs < 3 ? 6 : dogs < 6 ? 7 : dogs < 9 ? 6 : 5

// [x, z], what is to be done there and where that is.
export const JOBS = [
  [[0, 109], 'Count the wishes', 'the fountain'], [[64.75, 76], 'Sort the letters', 'Sunvale Post'], [[26, 65.5], 'Shake the pillows', 'The Wet Nose'],
  [[-11.5, 92], 'Stir the gravy', 'Bone Appétit'], [[11.75, 146.5], 'Tidy the books', 'the library'], [[42.75, 86.5], 'Weigh the apples', 'the fruit stall'],
  [[-11, 147], 'Roll up the hose', 'the fire station'], [[11.5, 120], 'Wind up the film', 'the cinema'], [[13, 77], 'Count the plasters', 'the hospital'],
  [[11.5, 93], 'Stack the tins', 'Fetch & Carry'], [[41.75, 96], 'Iron a curtain', 'Fur & Thread'], [[50.5, 65.5], 'Pump up the balls', 'The Fetch Club'],
  [[30.25, 96], 'Wipe the tables', 'Café Crumb'], [[-13, 122.75], 'Test the loudspeakers', 'Club Howl'], [[49, 116.5], 'Tighten a bolt', 'the garage'],
  [[32.25, 86], 'Wax the skis', 'Slippery Slope'], [[-10.25, 75.75], 'Wipe the blackboard', 'the school'], [[-23.5, 96], 'Stamp the papers', 'Home Turf'],
  [[12, 134], 'Stack the weights', 'the gym'], [[52.5, 82.5], 'Water the tree', 'the market'], [[34, 116], 'Wind up the clock', 'the cottage']
]
// Where a pie may cool: a small stand, out of the way of whoever walks past.
export const STANDS = [
  [[7.5, 112.5], 'the fountain'], [[26, 104], 'the café'], [[57.5, 84.5], 'the market'], [[22.5, 77.5], 'the inn'], [[10, 130], 'the gym'],
  [[51, 94.5], 'Leap & Bounds'], [[-28.25, 115], 'Duck & Cover'], [[-10.5, 131.5], 'The Velvet Paw'], [[59, 115], 'the karts'], [[-4.4, 88], 'the main street'], [[35.5, 68.5], 'the bakery']
]
export const MEET = [51, 77.5], ROUND = 2.5, STRAY = 6
// Where dog `i` of `n` stands when all have come together.
export const seat = (i, n) => { const a = i / n * 2 * Math.PI; return [MEET[0] + ROUND * Math.sin(a), MEET[1] + ROUND * Math.cos(a)] }

// What can be said about a dog of the village: how to tell, and the words for yes and for no.
const has = v => !!v && v !== 'none'
export const TRAITS = [
  [l => has(l.hat), 'It wears something on its head.', 'It wears nothing on its head.'],
  [l => has(l.glasses), 'It wears glasses.', 'It wears no glasses.'],
  [l => has(l.beard), 'It has a beard or a moustache.', 'It has neither beard nor moustache.'],
  [l => has(l.neck), 'It wears something round its neck.', 'It wears nothing round its neck.'],
  [l => l.bottom === 'skirt', 'It wears a skirt.', 'It wears no skirt.'],
  [l => l.shoes === 'boots', 'It wears boots.', 'It wears no boots.']
]
export const marks = look => TRAITS.map(([is]) => is(look) ? 1 : 0)
// Who could be asked at all: a dog with a name of its own that can be walked up to.
export const BAKER = 'Rusk'
export const asked = folk => folk.map((f, i) => i).filter(i => {
  const { at: [x, y, z], name, look, statue, hosts } = folk[i]
  return look && !statue && !hosts && y < 2 && within({ x, z, foot: y }) && folk.filter(f => f.name === name).length === 1
})
