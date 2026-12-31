import { CITY, HILLWAYS, ROAR, WAYS, at, cave, hole } from './under.js'
import { BLUE, GOLDEN, LILAC, PINK, creeper, crystals, mushroom, water } from './caves.js'
import { barrel, bouncy, cottage, door, flags, log, pane, rail, set, steps } from './cottage.js'
import { bulbs, cart, column, hanging, lantern, post, sack } from './craft.js'
import { bed, bench, bone, chair, counter, pendant, picture, plant, rug, shelf, sofa, stool, table } from './furniture.js'
import { GOLD, torch } from './relics.js'
import { boulder, dice, rgb, tooth } from './rock.js'
import { tidy } from '../character/looks.js'
import { BINOCULARS, LIGHTER, ROPE } from '../game/kinds.js'
import { mouths } from './mouths.js'
import { HALLS, SUN, floorOf, glow, lamppost, wallOf, worms } from './hollows.js'
import { KNOLLS } from './knolls.js'
import { HEART } from './heart.js'

// What stands in the caves of under.js, most of all the city: Underpaw. Every place has its own
// square with its middle at 0, 0 and its floor at height 0. Lamps are told to the kit as `glows`;
// graphics/under.js works out where their light gets to.
const { sin, cos, hypot, min, max, round, PI } = Math
const HOUSE = { high: 2.6, d: 7, deep: 0.5, trim: 'grain 6a4a34', floor: 'planks a87a4c', base: 'slabs 9a8f86' }
const sideways = { left: [pane(0, 1.2)], right: [pane(0, 1.2)] }

// ---- Underpaw -----------------------------------------------------------------------------
function city(shell, inside, blind) {
  const kits = [shell, inside, blind], F = floorOf(CITY), W = wallOf(CITY), k = shell
  const look = (coat, more) => tidy({ coat, marks: 'plain', ...more })

  // The square: a basin, and in it the bone that started everything.
  k.lathe(0, 0, 0, [[2.9, -0.2], [3.2, -0.2], [3.2, 0.42], [3.3, 0.44], [3.3, 0.56], [2.9, 0.56], [2.88, 0.2], [2.5, 0.2]], 'plaster c8b8a4', { sides: 28 }).drum(0, 0.3, 0, 2.92, 0.09, 'wet 4fb0c4', { sides: 28, bevel: 0 })
  for (let i = 0; i < 28; i++) { const a = i / 28 * 2 * PI, x = 3.1 * sin(a), z = 3.1 * cos(a); k.solid(x - 0.24, z - 0.24, x + 0.24, z + 0.24, -0.2, 0.56) }
  k.lathe(0, 0, 0, [[0, 0], [1.1, 0], [1.0, 0.7], [0.8, 0.8], [0.7, 1.5], [0.95, 1.6], [0.95, 1.75], [0, 1.75]], 'plaster d8c8b4', { sides: 8 }).solid(-0.75, -0.75, 0.75, 0.75, 0, 1.75)
  k.within(0, 1.78, 0, 0, k => { bone(k, 0, 1.2, 0, 1.9, GOLD, 0, 0); k.bar([0, 0, 0], [0, 1.0, 0], 0.07, '3b4450') }, { roll: 0 })
  for (const t of [0, 180]) k.within(0, 1.15, 0, t, k => k.box(0, -0.24, 0.72, 1.3, 0.48, 0.05, 'metal c8a050').sign(0, 0, 0.75, 1.24, 0.42, 'HERE LAY THE BONE\nthat started it all', { as: 'brass', paper: '#c8a050', ink: '#4a3420' }))
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * 2 * PI; bench(k, 5.6 * sin(a), 5.6 * cos(a), a * 180 / PI, { y: F(5.6 * sin(a), 5.6 * cos(a)) }) }

  // Their sun. It hangs from the ceiling and somebody pays for it.
  cave(CITY[0], CITY[1]); const top = at.c - CITY[4]
  for (let i = 0; i < 4; i++) k.bar([1.5 * sin(i * PI / 2), 13.4, 1.5 * cos(i * PI / 2)], [2.6 * sin(i * PI / 2), top + 0.6, 2.6 * cos(i * PI / 2)], 0.05, '3b4450', 6)
  k.ball(0, 12.6, 0, 1.5, 'glow ffe08a', { sides: 20 }).lathe(0, 13.2, 0, [[1.9, 0], [1.75, 0.35], [0.8, 0.95], [0, 1.1]], 'metal d8903a', { sides: 20 })
  for (let i = 0; i < 12; i++) k.within(0, 12.6, 0, i * 30, k => k.lathe(0, 0, 1.62, [[0.2, 0], [0, 0.95]], 'glow ffb84a', { sides: 4, tip: 90 }))
  // The chain to switch it off with ends out of everybody's reach.
  k.bar([0, 11.1, 0], [0, 8.4, 0], 0.02, 'metal c8a050', 5).ball(0, 8.35, 0, 0.12, 'd9483f', { sides: 8 })
  k.box(0, 7.4, 0, 1.9, 0.62, 0.04, 'planks 8a5a3a'); for (const s of [-1, 1]) k.bar([s * 0.85, 8.0, 0], [0, 8.4, 0], 0.01, '3b4450', 4)
  for (const t of [0, 180]) k.within(0, 7.71, 0, t, k => k.sign(0, 0, 0.025, 1.8, 0.54, 'SUN. DO NOT\nSWITCH OFF', { as: 'burnt', font: 'cave', paper: '#8a5a3a', ink: '#fff0c8' }))
  glow(k, 0, 12, 0, 74, SUN.map(v => v * 1.25)); glow(k, 0, 3, 0, 16, SUN)

  // ---- North: three shops, and a street that runs over their roofs ----
  const adobe = { ...HOUSE, ceiling: 'planks b08a5a' }
  cottage(kits, -15, 0.12, -14, 0, { ...adobe, w: 9, out: 'plaster d98a5c', inner: 'plaster f0d8b0', front: [door(-2.4, 1.6, 1.9, { leaf: 'planks 3f7a86' }), pane(0.6, 1.4, 0.6, 1.8, { shut: 'planks 3f7a86' }), pane(3, 1.2)], left: [pane(0, 1.4)], fit(k) {
    // The inn: beds for whoever lost their way, and that is everybody.
    counter(k, -2.2, -4.6, 0, { w: 2.6 }); shelf(k, -2.4, -6.5, 0, { w: 2.6, h: 1.8, of: ['mugs', 'bottles', 'jars', 'books'], rows: 4 })
    for (const [x, z, t] of [[1.2, -5.9, 0], [2.6, -5.9, 0], [3.8, -3.6, 0]]) bed(k, x, z, t, { quilt: ['cloth c7584a', 'cloth 5a8a86', 'cloth e6b23a'][round(x) % 3] })
    table(k, 1.4, -2, 0, { round: true, w: 1, cloth: 'cloth e8602a' }); for (const t of [0, 120, 240]) chair(k, 1.4 + 0.75 * sin(t * PI / 180), -2 + 0.75 * cos(t * PI / 180), t + 180)
    k.ware('Teapot', 1.4, 0.49, -2).ware('Cookie', 1.7, 0.49, -1.8); rug(k, -2.3, -2.2, 2.2, 1.6, 'cloth 8a3f5a')
    pendant(k, 0, -3.4, { from: 2.5 }); glow(k, 0, 1.8, -3.4, 7); picture(k, 0.6, 1.5, -6.76, 1.2, 0.6, 'BREAKFAST AT 8\nwhenever that is', { paper: '#fff0d0', ink: '#6a3a24' })
    k.dog(-2.2, -5.4, 0, { name: 'Dusk', look: look('choco', { eyes: 'sleepy', top: 'vest', topColour: 'plum', neck: 'tag' }), doing: { wave: 1 }, lines: ['Welcome to the inn. Check-in is at noon. Nobody down here knows when that is.', 'You want a room with a view? All of ours look at rock. Some of it is lovely rock.', 'Do not follow the hall behind the barrels. There is nothing there. I said NOTHING.'] })
  } })
  cottage(kits, -6, 0.12, -14, 0, { ...adobe, w: 7, out: 'plaster e8c070', inner: 'plaster fff0cc', front: [door(1.6, 1.6, 1.9, { leaf: 'planks b8433a' }), pane(-1.2, 2.2, 0.5, 1.9)], fit(k) {
    // The lamp shop.
    counter(k, 0, -4.4, 0, { w: 3 }); for (let i = 0; i < 4; i++) k.ware(LIGHTER, -1.1 + i * 0.5, 0.58, -4.4)
    shelf(k, -1.4, -6.5, 0, { w: 2.4, h: 1.8, of: ['bottles', 'tins', 'jars', 'boxes'], rows: 4 }); shelf(k, 1.8, -6.5, 0, { w: 2.2, h: 1.8, of: ['paints', 'cups', 'boxes', 'tins'], rows: 4 })
    for (let i = 0; i < 9; i++) pendant(k, -2.4 + (i % 5) * 1.2, -1.2 - (i / 5 | 0) * 1.5 - (i % 2) * 0.5, { from: 2.5, h: 0.4 + 0.24 * ((i * 7) % 4), colour: ['e8b23a', 'd9483f', '3f7fbf', '4f9a57', '8a5fb0'][i % 5] })
    glow(k, 0, 1.8, -3, 8, SUN)
    k.dog(0.2, -5.2, 0, { name: 'Wick', look: look('gold', { hair: 'tuft', glasses: 'round', top: 'stripes', topColour: 'sun' }), doing: { loop: 'talk' }, lines: ['Lighters! Free ones! Outside this town you see your own nose, and only if you light it.', 'Take one and press the use key. If it goes dark, it is off. That is lighter science.', 'I sold a torch to a bat once. He said it was a bit much.'] })
  } })
  cottage(kits, 2, 0.12, -14, 0, { ...adobe, w: 7, out: 'plaster c87a70', inner: 'plaster fbe4d0', front: [door(-1.8, 1.6, 1.9, { leaf: 'planks 4f7a52' }), pane(1.2, 2.2, 0.5, 1.9)], right: [pane(0, 1.4)], fit(k) {
    // The bakery.
    counter(k, 0.6, -3.6, 0, { w: 3.2, till: 1.1 }); for (const [w, x] of [['Loaf', -0.6], ['Bun', -0.1], ['Donut', 0.25], ['Cupcake', 0.6], ['Cupcake', 0.85]]) k.ware(w, x, 0.57, -3.6)
    shelf(k, 1.6, -6.5, 0, { w: 2.6, h: 1.7, of: ['loaves', 'cakes', 'loaves', 'jars'], rows: 4 })
    k.box(-1.8, 0, -6.2, 1.8, 1.5, 1.1, 'brick b0644a', { solid: true }).box(-1.8, 0.45, -5.68, 0.9, 0.5, 0.06, '3a2a28').box(-1.8, 0.47, -5.64, 0.76, 0.3, 0.03, 'glow ff8a30').box(-1.8, 1.5, -6.4, 0.6, 1.1, 0.6, 'brick b0644a'); glow(k, -1.8, 0.8, -5.2, 4, [1, 0.5, 0.2])
    pendant(k, 0.6, -2.4, { from: 2.5 }); glow(k, 0.6, 1.8, -2.6, 7); sack(k, 2.9, -5, 0); sack(k, 3, -4.4, 40)
    k.dog(0.6, -4.5, 0, { name: 'Crumb', look: look('cream', { hat: 'band', hatColour: 'coral', cheeks: 'blush', top: 'tee' }), doing: { wave: 1 }, lines: ['Stone-baked. Everything down here is stone-baked.', 'The rock cakes are not a joke. Mind your teeth.', 'My cousin runs the bakery up in the light. We do not talk about the light.'] })
  } })
  // Its roof is a street of its own, on a step of stone.
  k.box(-7, 2.7, -17.5, 25.4, 0.3, 7.4, 'slabs c8a888', { bevel: 0.04 }).solid(-19.7, -21.2, 5.7, -13.8, 2.7, 3)
  k.box(-7, -0.5, -25.1, 25.4, 3.5, 7.9, 'blocks a8806a 1.4 .8', { bevel: 0.05, solid: true })
  rail(k, 3, [[-19.5, -14], [5.5, -14]], { colour: '6a4a34', high: 0.66 }); rail(k, 3, [[-19.5, -20.5], [-19.5, -18.8]], { colour: '6a4a34' }); rail(k, 3, [[5.5, -20.5], [5.5, -18.8]], { colour: '6a4a34' }); rail(k, 3, [[-19.5, -16.2], [-19.5, -14]], { colour: '6a4a34' }); rail(k, 3, [[5.5, -16.2], [5.5, -14]], { colour: '6a4a34' })
  for (const [x, t] of [[-19.6, -90], [5.6, 90]]) k.within(x, 3, -17.5, t, k => steps(k, 2.3, 3, { colour: 'slabs b89a84', side: 'grain 6a4a34', low: 0.2 }))
  const up = { ...HOUSE, d: 5, high: 2.3, deep: 0.1 }, ROOF = { trim: 'grain 6a4a34', rise: 1.5, over: 0.4 }
  cottage(kits, -15, 3.06, -23, 0, { ...up, w: 6.4, out: 'plaster 7fa8a0', inner: 'plaster e8f0e0', front: [door(1.6, 1.4, 1.8, { leaf: 'planks e0a13c' }), pane(-1.2, 1.4)], roof: { ...ROOF, colour: 'tiles c85a3a', across: true }, fit(k) {
    // Somebody's home.
    bed(k, -2.4, -3.9, 0); shelf(k, 0.4, -4.55, 0, { w: 1.8, h: 1.5, of: ['books', 'toys', 'books'], rows: 3 }); sofa(k, 2.3, -3.6, -90, { w: 1.4 }); rug(k, 0.4, -2.2, 2.4, 1.6, 'cloth 3f7f86'); plant(k, -2.7, -0.8, 0, { leaf: 'glow 6ff0c0' })
    pendant(k, 0, -2.4, { from: 2.2, h: 0.4 }); glow(k, 0, 1.6, -2.4, 6); k.ware('Teddy', -2.4, 0.4, -3.6)
  } })
  cottage(kits, -6.5, 3.06, -23, 0, { ...up, w: 6, out: 'plaster e0b0a0', inner: 'plaster fbead8', front: [door(-1, 1.4, 1.8, { leaf: 'planks 8a5fb0' }), pane(1.2, 1.2)], ceiling: 'planks a07a50', fit(k) {
    // Letters come once a year, all at once.
    counter(k, 0, -3, 0, { w: 2.8 }); shelf(k, -1, -4.55, 0, { w: 2.6, h: 1.6, of: ['boxes', 'books', 'boxes'], rows: 3 }); for (let i = 0; i < 7; i++) k.ware('Letter', -0.9 + i * 0.28, 0.575, -3 + 0.05 * sin(i * 3), { turn: i * 40 })
    picture(k, 1.6, 1.5, -4.75, 1.1, 0.6, 'POST\nlast stone: 9:00', { paper: '#e8d0a0', ink: '#7a3a2a' }); pendant(k, 0, -1.8, { from: 2.2, h: 0.4 }); glow(k, 0, 1.6, -2, 6)
    k.dog(0.3, -3.7, 0, { name: 'Pigeon', look: look('silver', { hat: 'cap', hatColour: 'navy', top: 'vest', topColour: 'navy' }), doing: { wave: 1 }, lines: ['A letter for the temple. Return to sender, it says, tunnel too small.', 'You reach the temple from the Big Echo: look low, on the side away from the lake.', 'Up the rope is the lookout. One can wave at the sun from there.'] })
  } })
  k.box(-6.5, 5.36, -25.5, 6.3, 0.16, 5.3, 'slabs c8a888', { bevel: 0.03 }).solid(-9.65, -28.15, -3.35, -22.85, 5.2, 5.52)
  rail(k, 5.5, [[-9.5, -28], [-9.5, -23], [-5.4, -23]], { colour: '6a4a34' }); rail(k, 5.5, [[-3.5, -23], [-3.5, -28]], { colour: '6a4a34' })
  k.bar([-4.4, 5.4, -23.4], [-4.4, 8.1, -23.4], 0.07, 'grain 6a4a34').bar([-4.4, 7.9, -23.4], [-4.4, 7.9, -22.2], 0.05, 'grain 6a4a34').vine(-4.4, -22.5, 3.0, 5.52, 7.9, [0, 1], 1)
  k.ware(BINOCULARS, -7, 5.6, -25); bench(k, -8.6, -25.5, 90, { y: 5.52 }); k.within(-6, 5.52, -26.8, 0, k => k.box(0, 0, 0, 1.5, 0.5, 0.1, 'planks 8a5a3a').sign(0, 0.27, 0.056, 1.4, 0.4, 'LOOKOUT. Please look out.', { as: 'burnt', font: 'cave', paper: '#8a5a3a', ink: '#fff0c8' }))
  cottage(kits, 1.8, 3.06, -23, 0, { ...up, w: 6.4, out: 'plaster b898c0', inner: 'plaster f0e4f0', front: [door(-1.6, 1.4, 1.8, { leaf: 'planks 3f7a86' }), pane(1.2, 1.4)], roof: { ...ROOF, colour: 'tiles 4f7a86', across: true }, fit(k) {
    // The map room: everything down here was measured in tails.
    table(k, 0.4, -2.8, 0, { w: 2.2, d: 1.2 }); k.ware('Globe', 1.1, 0.49, -2.8).ware('Pencil', 0.3, 0.49, -2.5).ware('Book', -0.3, 0.49, -2.9, { turn: 20 }); shelf(k, 2, -4.55, 0, { w: 1.7, h: 1.6, of: ['books'], rows: 4 })
    k.within(-0.7, 1.35, -4.75, 0, k => k.box(0, -0.62, 0.012, 2.5, 1.24, 0.024, 'grain 6b4229').sign(0, 0, 0.027, 2.4, 1.14, 'UNDERPAW  -  you are here\nBIG ECHO  south-east, big\nDEEP ROAD  east, to the OLD MINE\nTHE TANGLE  north, sorry\nSHROOMWOOD  far east\n???  behind the barrels', { as: 'note', paper: '#ecd8a8', ink: '#5a3a24', size: 0.8 }))
    pendant(k, 0, -2.2, { from: 2.2, h: 0.4 }); glow(k, 0, 1.6, -2.4, 6)
    k.dog(-1.9, -3.4, 60, { name: 'Compass', look: look('ginger', { glasses: 'round', beard: 'goatee', hat: 'beanie', hatColour: 'leaf' }), doing: { loop: 'look' }, lines: ['Five roads leave this town. I have drawn four of them. The fifth keeps moving.', 'The glitter hides behind the mine. You will have to go down on your belly.', 'North is that way. Or it was, before lunch.'] })
  } })

  // ---- South: baths, a grocer, and the guild of those who dig ----
  const south = { ...HOUSE, trim: 'e8d4b0' }, STEEP = { trim: 'grain 6a4a34', rise: 2.3, over: 0.5 }
  cottage(kits, -14, 0.12, 14, 180, { ...south, w: 8, out: 'plaster 6f9fb0', inner: 'tiles bfe4e8', floor: 'tiles e8f4f0', front: [door(-2.2, 1.6, 1.9, { leaf: 'planks f0e0c0' }), pane(1.2, 2.4)], ...sideways, roof: { ...STEEP, colour: 'tiles 3f6f9a' }, fit(k) {
    k.box(0.9, 0, -4.4, 4.2, 0.4, 3.2, 'tiles 8fc8d8').box(0.9, 0.36, -4.4, 3.8, 0.05, 2.8, 'wet 7fe0e8', { bevel: 0 }); k.solid(-1.2, -6, -1, -2.8, 0, 0.42).solid(2.8, -6, 3, -2.8, 0, 0.42).solid(-1.2, -3, 3, -2.8, 0, 0.42).solid(-1.2, -6, 3, -5.8, 0, 0.42)
    for (let i = 0; i < 14; i++) k.ball(0.9 + 1.7 * sin(i * 2.4), 0.43, -4.4 + 1.2 * cos(i * 1.7), 0.1 + 0.08 * (i % 3), 'f4fcff', { sides: 7, tall: 0.6 })
    for (let i = 0; i < 4; i++) k.box(-3.2, 0.9, -5.4 + i * 0.9, 0.05, 0.5, 0.5, ['cloth f3a0c0', 'cloth fff3dc', 'cloth 6fa8d6', 'cloth f6c945'][i]); bench(k, -3.1, -2.4, 90)
    pendant(k, 0, -2, { from: 2.5, h: 0.5 }); glow(k, 0.6, 1.7, -3.4, 8, [0.7, 0.95, 1])
    k.dog(1.4, -4.6, 0, { name: 'Bubbles', look: look('pink', { hair: 'bun', eyes: 'happy' }), doing: { sit: 0 }, lines: ['The water comes out of the rock already warm. We do not ask the rock why.', 'Miners in first, then everybody else, then new water.'] })
  } })
  cottage(kits, -4.5, 0.12, 14, 180, { ...south, w: 7, out: 'plaster 9fb870', inner: 'plaster f0f0d0', front: [door(1.8, 1.6, 1.9, { leaf: 'planks c8693a' }), pane(-1, 2.2, 0.5, 1.9, { shut: 'planks c8693a' })], roof: { ...STEEP, colour: 'tiles 7a5a9a' }, fit(k) {
    counter(k, 0, -4, 0, { w: 3, till: -1 }); shelf(k, -1.6, -6.5, 0, { w: 2.4, h: 1.8, of: ['jars', 'tins', 'fruit', 'boxes'], rows: 4 }); shelf(k, 1.6, -6.5, 0, { w: 2.4, h: 1.8, of: ['bottles', 'jars', 'tins', 'fruit'], rows: 4 })
    for (let i = 0; i < 5; i++) mushroom(k, -2.9 + i * 0.28, 0.32, -1.1, 0.12, 0.16, [BLUE, PINK, GOLDEN][i % 3], i); k.box(-2.4, 0, -1.1, 1.6, 0.32, 0.5, 'planks a8743f', { solid: true })
    pendant(k, 0, -2.6, { from: 2.5 }); glow(k, 0, 1.8, -3, 7)
    k.dog(0, -4.9, 0, { name: 'Truffle', look: look('choco', { hat: 'straw', top: 'vest', topColour: 'leaf', mouth: 'grin' }), doing: { wave: 1 }, lines: ['Fresh mushrooms! Grown in the dark, sold in the dark, eaten in the dark.', 'Blue ones glow. Orange ones bounce. Brown ones are just honest.', 'The big ones are in Shroomwood, far to the east. There is a hole in the sky there.'] })
  } })
  cottage(kits, 5.6, 0.12, 14, 180, { ...south, w: 7.6, out: 'planks b07a4a', inner: 'planks c89460', front: [door(0, 1.8, 1.9, { leaf: 'planks 5a4a80' }), pane(-2.4, 1.3), pane(2.4, 1.3)], ...sideways, roof: { ...STEEP, colour: 'tiles b8503a' }, fit(k) {
    counter(k, 1.4, -5.2, 0, { w: 3.6 }); shelf(k, 1.4, -6.5, 0, { w: 3.4, h: 1.7, of: ['bottles', 'mugs', 'cups', 'bottles'], rows: 4 }); for (const x of [0.2, 1.1, 2]) stool(k, x, -4.6)
    for (const [x, z] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, -5]]) { table(k, x, z, 0, { round: true, w: 1 }); for (const t of [45, 165, 285]) stool(k, x + 0.75 * sin(t * PI / 180), z + 0.75 * cos(t * PI / 180)); k.ware('Mug', x, 0.49, z).ware('Mug', x + 0.2, 0.49, z - 0.15, { hue: 'e6b23a' }) }
    k.within(-3.45, 1.2, -5, 90, k => k.box(0, 0, 0.02, 1.2, 0.05, 0.05, 'grain 6b4229').ware('Hammer', -0.3, 0.06, 0.08).ware('Helmet', 0.25, 0.06, 0.1, { hue: 'f6c945' }))
    picture(k, -1, 1.6, -6.76, 1.3, 0.7, 'DAYS WITHOUT\na cave-in:  2', { paper: '#f0d060', ink: '#3a2a24' }); pendant(k, -1.6, -3.4, { from: 2.5 }); pendant(k, 1.6, -3.4, { from: 2.5 }); glow(k, 0, 1.8, -3.6, 8)
    k.dog(1.4, -5.9, 0, { name: 'Foreman Gruff', look: look('silver', { beard: 'beard', brows: 'bushy', hat: 'cap', hatColour: 'sun', top: 'vest', topColour: 'coral' }), doing: { wave: 1 }, lines: ['The Old Barkley Mine is at the far end of the Deep Road. We stopped when the gold ran out. Or when we ran out.', 'There is a vein behind the mine that nobody wrote down. I just told you, so now somebody did.', 'Rule one: bring a light. Rule two: bring a second light.'] })
  } })

  // ---- West: the hall ----
  cottage(kits, -30, 0.6, 0, 90, { ...HOUSE, w: 12, d: 7, high: 3.6, deep: 1, out: 'slabs d0b89a', inner: 'plaster f4e4c4', trim: 'f0e0c0', floor: 'checks d8c0a0', front: [door(0, 2.4, 2.4), pane(-3.6, 1.4, 0.7, 2.4), pane(3.6, 1.4, 0.7, 2.4)], ...sideways, roof: { colour: 'tiles 3f7a6a', trim: 'f0e0c0', rise: 2.4, over: 0.7, front: 1.9 }, fit(k, out) {
    for (const x of [-5.4, -2.2, 2.2, 5.4]) { column(out, x, -0.1, 1.5, 3.65, 0.24, 'f0e4cc'); out.solid(x - 0.26, 1.24, x + 0.26, 1.76, -0.6, 3.6) }
    out.box(0, -0.6, 0.95, 12.6, 0.56, 1.9, 'slabs c8b49a', { bevel: 0.03, solid: true }).box(0, -0.6, 2.1, 7, 0.3, 0.6, 'slabs c8b49a', { bevel: 0.03, solid: true })
    out.sign(0, 4.4, 1.94, 3.4, 0.66, 'UNDERPAW HALL', { as: 'stone', paper: '#e8d8b8', ink: '#7a3a2a' }); for (const s of [-1, 1]) torch(out, s * 1.5, 1.7, 0.02)
    // The seat of the mayor, on a step, and rows of benches.
    k.box(0, 0, -5.7, 4.4, 0.26, 1.9, 'cloth a8384a', { solid: true }).box(0, 0.26, -6.1, 0.9, 1.7, 0.16, GOLD).box(0, 0.26, -5.8, 0.9, 0.3, 0.6, 'cloth 8a2f5a', { solid: true })
    for (const x of [-2.6, 2.6]) for (const z of [-1.8, -3]) bench(k, x, z, 180); rug(k, 0, -2.8, 1.8, 4.4, 'cloth a8384a')
    k.within(4.2, 0, -6.1, 0, k => { k.box(0, 0, 0, 1.6, 0.9, 0.6, 'planks 8a5a3a', { solid: true }); bone(k, 0, 1.15, 0, 0.7, GOLD, 0) }); picture(k, 4.2, 1.9, -6.76, 1.8, 0.4, 'THE BONE (a copy. the real one was eaten)', { paper: '#fff0d0', ink: '#6a3a24' })
    glow(k, 0, 2.4, -3.4, 11); for (const x of [-3, 3]) pendant(k, x, -3.4, { from: 3.5, h: 0.8, r: 0.26 })
    k.dog(0, -5.75, 0, { name: 'Mayor Mole', look: look('ginger', { glasses: 'shades', hat: 'crown', neck: 'scarf', neckColour: 'plum', weight: 0.7 }), doing: { sit: 0.3 }, lines: ['Welcome to Underpaw! Our founder buried a bone. Then he looked for it. For eleven years.', 'He never found it, but he left us five kilometres of streets.', 'I have not seen the sky since spring. I am told it is still up.'] }, 0.56)
  } })

  // ---- The market along the road in ----
  const stall = (x, z, hue, name, wares, who) => k.within(x, F(x, z), z, 0, k => {
    counter(k, 0, 0, 0, { w: 3, d: 0.6, h: 0.52, colour: 'planks b0793f' })
    for (const s of [-1, 1]) for (const [b, y] of [[-0.7, 2.1], [0.6, 1.8]]) k.bar([s * 1.6, 0, b], [s * 1.6, y, b], 0.04, 'grain 8a5a3a').solid(s * 1.6 - 0.05, b - 0.05, s * 1.6 + 0.05, b + 0.05, 0, y)
    k.within(0, 1.96, -0.04, 0, k => { for (let i = 0; i < 9; i++) k.box((i - 4) * 0.4, 0, 0, 0.4, 0.04, 1.7, 'cloth ' + (i % 2 ? 'fff3dc' : hue), { bevel: 0 }).box((i - 4) * 0.4, -0.15, 0.86, 0.4, 0.18, 0.02, 'cloth ' + (i % 2 ? 'fff3dc' : hue), { bevel: 0 }) }, { tip: 12 })
    k.box(0, 2.16, 0.1, 2.3, 0.4, 0.05, 'planks 5a4a80').sign(0, 2.36, 0.13, 2.2, 0.32, name, { as: 'enamel', font: 'farm', paper: '#5a4a80', ink: '#ffe9b0' })
    wares.forEach(([w, more], i) => k.ware(w, (i - (wares.length - 1) / 2) * 2.6 / wares.length, 0.535, 0.02, more)); k.ball(0, 1.68, 0.2, 0.07, 'glow ffe6a8', { sides: 8 })
    glow(k, 0, 1.6, 0.6, 7); if (who) k.dog(0, -0.95, 0, who)
  })
  stall(15.5, -10.5, 'e8602a', 'LIGHT YOUR WAY', [[LIGHTER], [LIGHTER], ['Candle'], [ROPE], [LIGHTER], ['Candle']], { name: 'Flicker', look: look('blue', { hair: 'mohawk', hairColour: 'coral', top: 'tee', topColour: 'sun' }), doing: { wave: 1 }, lines: ['Going out into the dark? Take a lighter. Going twice? Take two.', 'East road: up to the sun. South road: the Big Echo. North: the Tangle. I would not.'] })
  stall(21.5, -10.5, '3f8a86', 'SNACKS & ROCKS', [['Donut'], ['Cookie'], ['Rock'], ['Bun'], ['Rock', {}], ['Popcorn'], ['Apple']])
  stall(27.5, -10.5, '8a5fb0', 'LOST THINGS (yours?)', [['Hat', { hue: 'd9483f' }], ['Teddy'], ['Trophy'], ['Ball', { hue: '3f7fbf' }], ['Book'], ['Vase']], { name: 'Finders', look: look('mint', { hat: 'beanie', hatColour: 'plum', eyes: 'happy' }), doing: { loop: 'talk' }, lines: ['Lost things! If it is yours, prove it. If it is not, pretend.', 'Somebody lost a whole lake in the Big Echo.'] })

  // ---- North-east: the farm. Rows of what grows without a sun. ----
  k.within(24, 0, -21, 0, k => {
    for (let r = 0; r < 3; r++) { const z = r * 2.3 - 2.4; k.box(0, -0.2, z, 9.5 - r * 0.4, 0.44, 1.1, 'planks 7a5236', { bevel: 0.03, solid: true }).box(0, 0.2, z, 9.3 - r * 0.4, 0.06, 0.95, '5a4038'); for (let i = 0; i < 9; i++) mushroom(k, (i - 4) * 1.02, 0.24, z + 0.12 * sin(i * 5), 0.24 + 0.07 * (i * 7 % 3), 0.4 + 0.12 * (i * 5 % 4), [BLUE, PINK, GOLDEN][r], i + r * 9); glow(k, 0, 0.8, z, 7, [[0.3, 0.9, 0.85], [0.95, 0.4, 0.75], [1, 0.65, 0.3]][r]) }
    k.within(-5.8, 0, 2.6, 25, k => k.bar([0, -0.1, 0], [0, 1.1, 0], 0.05, 'grain 6b4229').box(0, 0.8, 0.05, 1.7, 0.6, 0.04, 'planks b98a55').sign(0, 1.1, 0.075, 1.6, 0.52, 'NIGHT FARM\n(it is always night)', { as: 'burnt', font: 'farm', paper: '#b98a55', ink: '#3a2418' }))
    k.dog(-5.4, -0.6, 90, { name: 'Sprout', look: look('mint', { hat: 'straw', top: 'vest', topColour: 'bark' }), doing: { loop: 'look' }, lines: ['We water them with the lights off. We do everything with the lights off.', 'They grow a tail a week. Talk to them, but not about soup.'] }, 0)
  })
  // ---- South-west: the glowing garden, with a pond ----
  k.within(-29, 0, 17, 0, k => {
    water(k, 0, 0.12, 0, 2.6, '4fd0d8'); for (let i = 0; i < 15; i++) { const a = i / 15 * 2 * PI, r = 0.42 + 0.14 * sin(i * 5); boulder(k, 2.8 * sin(a), 0.1, 2.8 * cos(a), r, () => rgb(i % 2 ? '8a7a70' : '9c8c7c'), i) }
    for (const [x, z, r, h, c, s] of [[-4.4, 0.6, 1.3, 2.9, BLUE, 1], [-1.8, 4.2, 0.9, 1.8, PINK, 2], [3.4, 3.8, 1.05, 2.2, LILAC, 3], [4.2, -2.4, 0.6, 1.1, BLUE, 4], [-3.6, -3.4, 0.7, 1.3, GOLDEN, 5]]) if (W(-29 + x, 17 + z) > 0.8) mushroom(k, x, F(-29 + x, 17 + z), z, r, h, c, s)
    glow(k, 0, 1.4, 0, 13, [0.4, 0.95, 0.9]); glow(k, 3, 1.4, 3, 8, [0.8, 0.5, 0.95]); bench(k, 3.9, 0.4, -90, { y: F(-25.1, 17.4) })
    k.dog(1.6, -3.8, 200, { name: 'Luna', look: look('silver', { hair: 'long', hairColour: 'plum', eyes: 'starry', top: 'stripes', topColour: 'plum', bottom: 'skirt' }), doing: { loop: 'look' }, lines: ['We come here to see the stars. They are worms. Do not tell the children.', 'Listen. Drip. That is the only clock we have.'] }, F(-27.4, 13.2))
  })

  // ---- Lamps along the streets, strings of bulbs, washing, flags ----
  for (const [x, z, arms] of [[30, -7.6, 1], [30, 7.8, 1], [20, 7.4, 1], [12, -7.6, 1], [11, 9.4, 2], [-11, 9.4, 2], [-11, -9, 2], [-22, 8, 1], [-21, -6.4, 1], [10, -24, 1], [26, 15.6, 1], [-24.5, -20, 1]]) lamppost(k, x, F(x, z), z, { arms, turn: Math.atan2(-x, -z) * 180 / PI })
  for (const x of [-18.6, -10, -2, 5]) lantern(k, x, 2.1, -13.94)
  for (const [x, z] of [[-18, -21.6], [-2.4, -21.6], [4.8, -21.6]]) lamppost(k, x, 3, z, { reach: 9, h: 1.9 })
  bulbs(k, [-10, 5.3, -23], [-2, 5.3, -23], { sag: 0.5 }); bulbs(k, [-12, 3.6, -14], [-11, 2.4, 9.4], { sag: 1.1, step: 0.55 }); bulbs(k, [4, 3.6, -14], [11, 2.4, 9.4], { sag: 1.1, step: 0.55 }); bulbs(k, [-14, 4.6, 14.6], [-4.5, 4.7, 14.6], { sag: 0.6 }); bulbs(k, [-4.5, 4.7, 14.6], [5.6, 4.7, 14.6], { sag: 0.6 })
  flags(k, [-19.5, 5.2, -14.5], [-22, 5, -11], 0.3, ['d9483f', 'e6b23a', '3f7fbf']); flags(k, [12, 3.4, -10.5], [31, 3.4, -10.5], 0.5, ['d9483f', 'fff3dc', '3f8a86', 'e6b23a'])
  for (const [t, x, z, words] of [[0, -16.4, -13.95, 'THE LONG NAP\ninn'], [0, -8.2, -13.95, 'WICK\nlamps'], [0, 4.8, -13.95, 'CRUMB\nbakery'], [180, -11.6, 13.95, 'BATHS'], [180, -3.1, 13.95, 'TRUFFLE\ngrocer'], [180, 7.8, 13.95, 'GUILD OF\nDIGGERS']]) k.within(x, 2.5, z, t, k => hanging(k, 0, 0, 0, k => k.sign(0, 0, 0, 0.78, 0.44, words, { as: 'burnt', font: 'cave', paper: '#8a5a3a', ink: '#fff0c8' }), { w: 0.82, reach: 1, h: 0.48 }))
  // Behind these barrels there is nothing at all.
  for (const [x, z] of [[-25.9, -23.4], [-25.1, -24], [-28.5, -22.4], [-29.2, -23]]) barrel(k, x, F(x, z), z)
  barrel(k, -25.9, F(-25.9, -23.4) + 0.72, -23.4); k.within(-24.4, F(-24.4, -22), -22, 60, k => k.bar([0, 0, 0], [0, 1.2, 0], 0.04, 'grain 6b4229').box(0, 0.85, 0.04, 1.2, 0.4, 0.03, 'planks b98a55').sign(0, 1.05, 0.06, 1.1, 0.34, 'NOTHING HERE', { as: 'burnt', paper: '#b98a55', ink: '#3a2418' }))
  // Posts where the roads leave.
  const [cx, cz, , , cy] = CITY, posts = (x, z, arms) => k.within(-cx, -cy, -cz, 0, k => post(k, cx + x, cy + F(x, z), cz + z, arms))
  posts(33, 9.4, [['UP TO THE SUN', 18, 374], ['BIG ECHO', -48, 440], ['UNDERPAW', cx, cz]]); posts(13.4, -27, [['THE TANGLE', -85, 344], ['UNDERPAW', cx, cz]])
  k.dog(-3.6, 9.6, 20, { name: 'Echo', look: look('yellow', { cheeks: 'freckles', neck: 'bandana', neckColour: 'leaf' }), doing: { wave: 1 }, lines: ['Hello! Hello! Hello! Sorry. Habit.', 'My record is a plane. Somebody flew a plane in here. We had to repaint.', 'If your lighter goes out in the Tangle, sit down and sing. Somebody comes. Mostly.'] }, F(-3.6, 9.6))

  // Windows in the rock, all round: whoever has no house has a hole, and a flower box.
  const roll = dice(41), hues = ['d9483f', '3f7a86', 'e0a13c', '8a5fb0', '4f7a52']
  for (let i = 0; i < 34; i++) {
    const a = (i + 0.35 * roll()) / 34 * 2 * PI, y = 2.6 + 4.6 * roll(), ux = sin(a), uz = cos(a)
    let d = 12
    while (d < 60 && W(ux * d, uz * d) > 0.75 && at.c - cy > y + 1.6) d += 0.25
    const x = ux * d, z = uz * d
    // Not where a road leaves.
    if (WAYS.some(way => way.slice(1).some(([p, q, , r], n) => { const [u, w] = way[n], s = p - u, t = q - w, e = max(0, min(1, ((cx + x - u) * s + (cz + z - w) * t) / (s * s + t * t))); return hypot(cx + x - u - s * e, cz + z - w - t * e) < r + 3 }))) continue
    k.within(x, y, z, Math.atan2(-ux, -uz) * 180 / PI, k => {
      k.box(0, 0, -0.75, 1.3, 1.5, 1.5, 'grain 6a4a34').box(0, 0.12, 0.01, 1.02, 1.2, 0.03, 'glow ' + (i % 4 ? 'ffcf80' : 'ffe9b8'), { bevel: 0 }).box(0, 0.12, 0.03, 0.06, 1.2, 0.04, 'grain 6a4a34').box(0, 0.7, 0.03, 1.02, 0.06, 0.04, 'grain 6a4a34')
      for (const s of [-1, 1]) k.box(s * 0.86, 0.1, 0.02, 0.4, 1.24, 0.05, 'planks ' + hues[i % 5]); k.box(0, -0.12, 0.16, 1.3, 0.2, 0.3, 'planks 8a5a3a'); for (let n = 0; n < 5; n++) k.ball((n - 2) * 0.24, 0.13, 0.18, 0.1, n % 2 ? 'glow ff9ac8' : 'leaf 5c9a45', { sides: 6 })
    })
    if (i % 2) glow(k, x - ux * 1.4, y, z - uz * 1.4, 8)
  }
  worms(k, CITY, 240, 17, undefined, 4, 0.1)

  // The tower clock. Nobody here has seen the sun go down, so it only says what is certain.
  k.within(13.5, F(13.5, 1.5), 1.5, 0, k => {
    k.box(0, -0.3, 0, 1.5, 0.9, 1.5, 'slabs b8a898', { bevel: 0.05, solid: true }).box(0, 0.6, 0, 0.9, 3.4, 0.9, 'planks 8a5a3a', { bevel: 0.03, solid: true }).box(0, 4.0, 0, 1.5, 1.4, 1.5, 'planks a8743f', { bevel: 0.05 }).lathe(0, 5.4, 0, [[1.25, 0], [0.5, 0.7], [0, 1.5]], 'tiles b8503a', { sides: 4, turn: 45 })
    for (const t of [0, 90, 180, 270]) k.within(0, 4.7, 0, t, k => k.lathe(0, 0, 0.75, [[0, 0], [0.58, 0], [0.58, 0.05], [0, 0.05]], 'glow fff0cc', { sides: 24, tip: 90 }).sign(0, 0, 0.815, 0.76, 0.42, 'NOW', { as: 'burnt', font: 'cave', paper: '#fff0cc', ink: '#5a3a24' })); glow(k, 0, 4, 0, 12)
  })
  // Planters round the square, tables before the bakery, and what always stands about in a town.
  for (const [x, z, c, n] of [[-7.6, -6.2, BLUE, 1], [7.8, -6.4, PINK, 2], [-7.4, 7, GOLDEN, 3], [7.6, 7.2, LILAC, 4]]) { const y = F(x, z); k.lathe(x, y, z, [[0, -0.2], [0.8, -0.2], [0.95, 0.5], [0.8, 0.5], [0.76, 0.4], [0, 0.42]], 'plaster c8a888', { sides: 12 }).solid(x - 0.75, z - 0.75, x + 0.75, z + 0.75, y - 0.2, y + 0.5); for (let i = 0; i < 6; i++) mushroom(k, x + (i ? 0.45 : 0) * sin(i * 1.26 + n), y + 0.42, z + (i ? 0.45 : 0) * cos(i * 1.26 + n), i ? 0.2 : 0.36, i ? 0.3 + 0.05 * i : 0.95, c, n + i); glow(k, x, y + 1.6, z, 6, c === BLUE ? [0.3, 0.9, 0.85] : c === PINK ? [0.95, 0.4, 0.75] : c === LILAC ? [0.62, 0.42, 1] : [1, 0.66, 0.3]) }
  for (const [x, z, n] of [[3.1, -11, 1], [6.4, -10.4, 2]]) { const y = F(x, z); table(k, x, z, 0, { y, round: true, w: 0.9, cloth: n > 1 ? 'cloth 3f8a86' : 'cloth d9483f' }); for (const t of [30, 150, 270]) stool(k, x + 0.8 * sin(t * PI / 180), z + 0.8 * cos(t * PI / 180), t, { y }); k.ware('Mug', x + 0.1, y + 0.49, z).ware(n > 1 ? 'Donut' : 'Cookie', x - 0.15, y + 0.49, z + 0.1); k.bar([x, y, z], [x, y + 2.1, z], 0.03, 'grain e0c8a0').lathe(x, y + 1.75, z, [[1.15, 0], [0.6, 0.3], [0, 0.48]], n > 1 ? 'cloth 3f8a86' : 'cloth d9483f', { sides: 10 }) }
  k.dog(4.3, -9.7, 200, { name: 'Dozer', look: look('yellow', { hat: 'cap', hatColour: 'coral', top: 'tee', topColour: 'sky', weight: 0.8 }), doing: { loop: 'talk' }, lines: ['I drove a truck down the ramp once. Lights on, elbow out. The rock moved over.', 'Best coffee under the valley. Also the only one.'] }, F(4.3, -9.7))
  cart(k, 24.5, 10.5, 110, { y: F(24.5, 10.5) }); for (const [x, z, h] of [[21.6, 11.6, 0.7], [22.5, 11.9, 0.6], [22, 12.6, 0.8], [11.4, 12.6, 0.7], [11.6, 13.5, 0.6]]) { const y = F(x, z); k.box(x, y - 0.1, z, 0.8, h + 0.1, 0.78, 'planks 9a6a40', { solid: true, bevel: 0.03 }) } k.box(22, F(22, 12) + 0.68, 12, 0.66, 0.55, 0.66, 'planks a8743f', { solid: true, bevel: 0.03, turn: 0 }); for (const [x, z] of [[10.6, 12.8], [-19.2, 12], [-19, 12.9]]) barrel(k, x, F(x, z), z)
}

// ---- The passages: a little light here and there, so one knows that they go on ----------------
const NAMES = ['ramp', 'runway', 'neck', 'stairway', 'deep road', 'gallery', 'vein way', 'crawl', 'squeeze', 'tangle', 'loop', 'chute', 'nook way', 'bone way', 'secret', 'hush', 'shrine east', 'shrine west', 'gem way', 'root way', 'ice south', 'ice north', 'den way', 'slide', 'heart lock', 'heart neck', 'heart roar', 'heart nook west', 'heart nook east']
function* along(way, step, from = step / 2) {
  let left = from
  for (let i = 1; i < way.length; i++) { const [ax, az, ay, ar] = way[i - 1], [bx, bz, by, br] = way[i], l = hypot(bx - ax, bz - az); for (; left < l; left += step) { const t = left / l; yield [ax + (bx - ax) * t, az + (bz - az) * t, ay + (by - ay) * t, ar + (br - ar) * t, (bx - ax) / l, (bz - az) / l] } left -= l }
}
const passage = (way, n) => (shell) => {
  const cold = way[0][1] < -300, roll = dice(n * 7 + 3), k = shell, wide = way[1][3], hue = cold ? [BLUE, LILAC, BLUE, BLUE] : [GOLDEN, BLUE, LILAC, PINK], [root, tip] = (cold ? ['8fd0f6', 'f0fbff'] : ['7c7886', 'b0a8b4']).map(rgb)
  let i = 0
  if (!way.dark) for (const [x, z, , r, ux, uz] of along(way, wide > 5 ? 17 : 21, 9)) {
    i++
    // Out to the wall on one side, by turns.
    const s = i % 2 ? 1 : -1
    let d = r * 0.5
    while (d < r + 4 && cave(x - uz * s * d, z + ux * s * d) > 0.45) d += 0.15
    const p = x - uz * s * d, q = z + ux * s * d
    if (cave(p, q) < 0.1 || at.v > -3 || (n < WAYS.length ? at.c > 5 : hole(p, q) > -1.5)) continue
    const c = hue[(n + i) % 4], tint = rgb(c[1]).map(v => v / 255 * 0.55)
    for (let e = 0; e < 4; e++) { const a = e * 2.2 + n, m = 0.1 + 0.13 * roll(), u = p + (e ? 0.32 : 0) * sin(a), w = q + (e ? 0.32 : 0) * cos(a); if (cave(u, w) > 0) mushroom(k, u, at.f, w, m, 0.12 + m * (1 + roll()), c, a) }
    cave(p, q); glow(k, p, at.f + 0.5, q, 5.5, tint)
  }
  // Teeth under the ceiling, never where wings or heads go.
  for (const [x, z, , r, ux, uz] of along(way, 3.4)) for (const s of [-1, 1]) {
    const d = r * (0.62 + 0.3 * roll()), p = x - uz * s * d, q = z + ux * s * d
    if (roll() < 0.45 || cave(p, q) < 0.3 || at.v > -4) continue
    const c = at.c, room = c - at.f - 1.9; if (n < WAYS.length && c > 7 || room < 0.25 || hole(p, q) > -1) continue
    tooth(k, p, c + 0.1, q, 0.1 + 0.14 * roll(), -min(room, 0.3 + 1.1 * roll()), root, tip, roll() * 9, 0.6)
  }
  // Loose stones lie at the foot of the walls of what is wide enough, but not where one has to get a truck through.
  if (wide > 3 && way !== ROAR) for (const [x, z, , r, ux, uz] of along(way, 6)) for (const s of [-1, 1]) {
    const d = r * 0.95, p = x - uz * s * d, q = z + ux * s * d
    if (roll() < 0.4 || cave(p, q) < 0.2) continue
    boulder(k, p, at.f + 0.1, q, 0.25 + 0.4 * roll(), (up, h) => { const v = 0.8 + 0.2 * up; return [128 * v, 120 * v, 134 * v] }, roll() * 90, { kind: 26 })
  }
}
const passages = [...WAYS, ...HILLWAYS].map((way, n) => {
  const xs = way.map(p => p[0]), zs = way.map(p => p[1]), a = (min(...xs) + max(...xs)) / 2, b = (min(...zs) + max(...zs)) / 2
  return { name: NAMES[n], site: [0, 0, 0, 0], middle: [a, b], wide: hypot(max(...xs) - a, max(...zs) - b), build: passage(way, n) }
})

export const DEPTHS = [
  { name: 'underpaw', site: [CITY[0], CITY[1], CITY[2], CITY[4]], wide: CITY[2], build: city },
  ...HALLS, ...KNOLLS, ...HEART, ...passages, ...mouths()
].map(o => ({ rooms: [], lamps: [], under: !o.open && (['ramp', 'runway', 'neck', 'shroomwood', 'old shrine', 'ice hall', 'shrine east', 'shrine west', 'ice south', 'ice north', 'slide', 'heart roar', 'heart way out'].includes(o.name) ? 'seen' : true), ...o }))
