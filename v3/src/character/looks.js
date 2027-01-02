// What a Huahua can look like: one entry for each thing a player may choose. The wardrobe
// draws its buttons from this list, the model and its paint read the choices from it. To add
// a colour, a hairstyle or a hat, add an entry here. See "Dress the Huahua" in v3/README.md.
//
// A look is a plain object of short words, such as { coat: 'yellow', hat: 'cap' }, so it can
// be saved, or one day sent to other players. `tidy` turns anything at all into a good look.

import { STYLE } from '../game/shelf.js'

const rgb = hex => [16, 8, 0].map(s => (parseInt(hex, 16) >> s & 255) / 255)

// Colours for hair and clothes.
export const DYES = {
  coral: ['Coral', 'f26a4f'], sun: ['Yellow', 'fed62e'], leaf: ['Green', '6fa04c'], sky: ['Blue', '4d9fd6'], navy: ['Navy', '3d4f86'],
  plum: ['Purple', '8a5fb0'], rose: ['Pink', 'f08bb0'], bark: ['Brown', '84553a'], ink: ['Black', '3d3a42'], ash: ['Grey', '9a98a6'], cream: ['Cream', 'fff3d6']
}
const dye = (tab, label, part) => ({ tab, label, part, colours: DYES })

export const CHOICES = {
  // ---- Colour ----
  // coat, its shaded side, and the rim of the ears and eyes. The first is the logo turned yellow.
  coat: {
    tab: 'Colour', label: 'Coat', colours: {
      yellow: ['Huahua yellow', 'fed62e', 'f0a841', 'f0a841'], logo: ['Logo black', '47444c', '2f2c36', 'fed62e'], gold: ['Golden', 'f7b266', 'bd7450', 'c97a45'],
      cream: ['Cream', 'fbe7bd', 'd6b38f', 'e0a35c'], choco: ['Chocolate', '8d5a3c', '5d3730', 'e8b06a'], ginger: ['Ginger', 'ee8a3c', 'b4532f', 'fed62e'],
      silver: ['Silver', 'b9b8c4', '827f98', '6d6a80'], blue: ['Sky blue', '7cc4ea', '4b87bd', '3f6fa8'], pink: ['Pink', 'f8a9c2', 'c8708f', 'd65f86'], mint: ['Mint', '93d9ac', '55a184', '3c8a6c']
    }
  },
  marks: {
    tab: 'Colour', label: 'Markings', options: {
      logo: ['Logo', { blaze: 1, belly: 1, socks: 1 }], socks: ['Socks', { socks: 1 }], patch: ['Eye patch', { blaze: 1, belly: 1, socks: 1, patch: 1 }],
      spots: ['Spots', { blaze: 1, belly: 1, socks: 1, spots: 1 }], plain: ['Plain', {}]
    }
  },
  // ---- Hair ----  the shapes are in wardrobe.js, under the same words
  hair: { tab: 'Hair', label: 'Style', options: { none: ['None'], tuft: ['Tuft'], quiff: ['Quiff'], mohawk: ['Mohawk'], curls: ['Curls'], long: ['Long'], bun: ['Bun'] } },
  hairColour: dye('Hair', 'Hair colour', 'hair'),
  // ---- Face ----
  eyes: { tab: 'Face', label: 'Eyes', options: { logo: ['Logo', 0], sleepy: ['Sleepy', 1], happy: ['Happy', 2], fierce: ['Fierce', 3], starry: ['Starry', 4] } },
  eyeColour: {
    tab: 'Face', label: 'Eye colour', colours: { ink: ['Black', '373636'], brown: ['Brown', '7a4527'], blue: ['Blue', '2f78b8'], green: ['Green', '3d8a4e'], violet: ['Violet', '7a4fa8'], amber: ['Amber', 'c06a1c'] }
  },
  ears: { tab: 'Face', label: 'Ears', options: { up: ['Up', [0, 0]], half: ['One folded', [0, 1]], floppy: ['Floppy', [1, 1]] } },
  brows: { tab: 'Face', label: 'Eyebrows', options: { none: ['None'], soft: ['Soft'], cross: ['Cross'], worried: ['Worried'], bushy: ['Bushy'] } },
  mouth: { tab: 'Face', label: 'Mouth', options: { smile: ['Smile', 1], grin: ['Fangs', 2], grumpy: ['Grumpy', 3] } },
  beard: { tab: 'Face', label: 'Whiskers', options: { none: ['None'], moustache: ['Moustache'], goatee: ['Goatee'], beard: ['Beard'] } },
  nose: { tab: 'Face', label: 'Nose', colours: { ink: ['Black', '373636'], brown: ['Brown', '7d4a38'], pink: ['Pink', 'ec7f86'] } },
  cheeks: { tab: 'Face', label: 'Cheeks', options: { none: ['Plain', 0], blush: ['Blush', 1], freckles: ['Freckles', 2] } },
  // ---- Clothes ----  the shapes are in wardrobe.js, under the same words
  hat: { tab: 'Clothes', label: 'Hat', options: { none: ['None'], cap: ['Cap'], beanie: ['Beanie'], band: ['Headband'], straw: ['Straw hat'], crown: ['Crown'], beret: ['Beret'], daisies: ['Daisy chain'], wizard: ['Wizard hat'] } },
  hatColour: dye('Clothes', 'Hat colour', 'hat'),
  glasses: { tab: 'Clothes', label: 'Glasses', options: { none: ['None'], shades: ['Shades'], round: ['Round'], hearts: ['Hearts'] } },
  neck: { tab: 'Clothes', label: 'Neck', options: { none: ['None'], tag: ['Dog tag'], scarf: ['Scarf'], bandana: ['Bandana'], bow: ['Bow tie'] } },
  neckColour: dye('Clothes', 'Neck colour', 'neck'),
  top: { tab: 'Clothes', label: 'Top', options: { none: ['None'], tee: ['T-shirt'], stripes: ['Stripes'], hoodie: ['Hoodie'], vest: ['Puffer vest'], jumper: ['Jumper'], flowery: ['Flower shirt'] } },
  topColour: dye('Clothes', 'Top colour', 'top'),
  bottom: { tab: 'Clothes', label: 'Bottoms', options: { none: ['None'], shorts: ['Shorts'], trousers: ['Trousers'], skirt: ['Skirt'] } },
  bottomColour: dye('Clothes', 'Bottoms colour', 'bottom'),
  shoes: { tab: 'Clothes', label: 'Shoes', options: { none: ['None'], boots: ['Boots'], sneakers: ['Sneakers'], slippers: ['Bunny slippers'] } },
  shoesColour: dye('Clothes', 'Shoe colour', 'shoes'),
  back: { tab: 'Clothes', label: 'Back', options: { none: ['None'], cape: ['Cape'], satchel: ['Rucksack'], wings: ['Wings'] } },
  backColour: dye('Clothes', 'Back colour', 'back'),
  // ---- Weight ----  a number: -1 skinny, 0 the logo, 1 very round
  weight: { tab: 'Weight', label: 'Weight', range: [-1, 1], ends: ['Slim', 'Round'] }
}
export const TABS = [...new Set(Object.values(CHOICES).map(c => c.tab))]

// The Huahua of the logo, in yellow. Everybody starts as this one.
export const LOGO = {
  coat: 'yellow', marks: 'logo', hair: 'none', hairColour: 'bark', eyes: 'logo', eyeColour: 'ink', ears: 'up', brows: 'none', mouth: 'smile', beard: 'none', nose: 'ink', cheeks: 'none',
  hat: 'none', hatColour: 'coral', glasses: 'none', neck: 'none', neckColour: 'coral', top: 'none', topColour: 'sky', bottom: 'none', bottomColour: 'navy', shoes: 'none', shoesColour: 'coral', back: 'none', backColour: 'coral', weight: 0
}

// The special pieces of Fur & Thread: where each is worn and what it is called. They are for show and help nobody in any
// game. Who owns one is written on Solana, see contracts/style, and the referee asks there before anybody else sees it. The
// place in this list is the number of the piece in the contract, so one may be added at the end, and none may ever move.
export const SPECIAL = { astronaut: ['hat', 'Space helmet'], pilot: ['hat', 'Pilot cap'], medal: ['neck', 'Gold medal'], parade: ['top', 'Parade coat'], royal: ['back', 'Royal cloak'], dragon: ['back', 'Dragon wings'] }
// While they are not for sale no look knows their words. This puts them among the others, or takes them out.
export function opens(on = true) { for (const [word, [key, name]] of Object.entries(SPECIAL)) if (on) CHOICES[key].options[word] = [name]; else delete CHOICES[key].options[word] }
if (STYLE) opens()
// The special pieces in a look, and the same look without those that `owns` says no to.
export const special = look => Object.keys(SPECIAL).filter(word => look?.[SPECIAL[word][0]] === word)
export const without = (look, owns = () => false) => { const off = special(look).filter(word => !owns(word)); return off.length ? { ...look, ...Object.fromEntries(off.map(word => [SPECIAL[word][0], 'none'])) } : look }

// Any object in, a complete look out: unknown words fall back to the logo's.
export function tidy(wish) {
  const look = {}
  for (const [key, choice] of Object.entries(CHOICES)) {
    const want = wish?.[key]
    if (choice.range) look[key] = Number.isFinite(want) ? Math.round(Math.min(choice.range[1], Math.max(choice.range[0], want)) * 100) / 100 : LOGO[key]
    else look[key] = typeof want === 'string' && Object.hasOwn(choice.colours ?? choice.options, want) ? want : LOGO[key]
  }
  return look
}
// It never picks what has to be bought.
export function surprise(random = Math.random) {
  const pick = list => list[Math.floor(random() * list.length)]
  const look = Object.fromEntries(Object.entries(CHOICES).map(([key, c]) => [key, c.range ? random() * 2 - 1 : pick(Object.keys(c.colours ?? c.options).filter(word => !SPECIAL[word]))]))
  // Half of everything stays off, so the dog can still be seen under it.
  for (const key of ['hair', 'brows', 'beard', 'hat', 'glasses', 'neck', 'bottom', 'shoes', 'back']) if (random() < 0.5) look[key] = 'none'
  return tidy(look)
}

// The paint pots of a look. Each has a lit and a shaded colour.
export const POTS = ['coat', 'light', 'rim', 'nose', 'eye', 'hair', 'top', 'bottom', 'hat', 'neck', 'shoes', 'dark', 'brass', 'straw', 'pack', 'flap', 'leather', 'chute', 'sash', 'back', 'ruby', 'stem']
export const POT = Object.fromEntries(POTS.map((name, i) => [name, i]))
const under = c => [c[0] * 0.66, c[1] * 0.56, c[2] * 0.68]
export function colours(look) {
  const [, coat, shade, rim] = CHOICES.coat.colours[look.coat], of = key => rgb(CHOICES[key].colours[look[key]][1])
  const lit = {
    coat: rgb(coat), light: [1, 1, 0.97], rim: rgb(rim), nose: of('nose'), eye: of('eyeColour'), hair: of('hairColour'), top: of('topColour'),
    bottom: of('bottomColour'), hat: of('hatColour'), neck: of('neckColour'), shoes: of('shoesColour'), dark: rgb('3a3740'), brass: rgb('f2b84a'), straw: rgb('f0cf83'), pack: rgb('e0704a'), flap: rgb('9e4a3d'), leather: rgb('80503a'), chute: rgb('2b8d94'), sash: rgb('ffc83c'), back: of('backColour'), ruby: rgb('e8465f'), stem: rgb('6fa04c')
  }
  const dim = { coat: rgb(shade), light: rgb('d9cbd6') }
  return { lit: POTS.map(p => lit[p]), dim: POTS.map(p => dim[p] ?? under(lit[p])) }
}
