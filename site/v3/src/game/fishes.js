// The fish of Sunvale. What is caught is kept by its place in this list, so new ones only ever come at the end.
//
// where   the water it lives in: lake, river, sea or cave
// rare    how seldom: common, uncommon, rare, legend
// cm      how long it can be
// looks   the fish from its side, one long, its nose towards +x: what it is put together from. The book shows it flat,
//         out of the water the same parts have a depth, see graphics/fish.js
const { cos, sin, PI } = Math
// A ball pressed flat: its middle, half its length and height, half its depth, turned by so many degrees.
const o = (x, y, rx, ry, colour, deep, roll = 0) => ({ is: 'ball', x, y, rx, ry, colour, deep, roll })
// A piece cut from a board, `deep` to each side of the middle.
const p = (points, colour, deep) => ({ is: 'board', points, colour, deep })
// On both sides, or on `one` of them: a round mark on the body, a thin piece so far out, and a round mark that shines.
const m = (x, y, rx, ry, colour, roll = 0) => ({ is: 'mark', x, y, rx, ry, colour, roll })
const side = (points, colour, out, one) => ({ is: 'side', points, colour, out, one })
const glow = (x, y, r, colour, out) => ({ is: 'mark', x, y, rx: r, ry: r, colour, roll: 0, glows: true, out })
const eye = (x, y, r, out, one) => ({ is: 'eye', x, y, r, out, one })
// On its back, seen from above.
const top = (points, colour, high) => ({ is: 'top', points, colour, high })
const stripe = (x, h, colour, wide = .035) => m(x, 0, wide, h * .92, colour)
const flower = (x, y, colour) => ({ is: 'flower', x, y, colour })
const ring = (x, y, r, colour) => ({ is: 'ring', x, y, r, colour })
const swirl = (x, y, r, colour) => ({ is: 'swirl', x, y, r, colour })

export const FISH = [
  { name: 'Toastfin', where: 'lake', rare: 'common', cm: [8, 16],
    line: "It always lands butter side up. Please don't tell the toast.",
    looks: [o(0,0,.34,.33,'b8783a',.1), p([[-.27,-.25],[.27,-.25],[.3,0],[.27,.26],[0,.3],[-.27,.26],[-.3,0]],'e9b65c',.115), p([[-.3,.0],[-.52,.2],[-.46,0],[-.52,-.2]],'b8783a',.03), p([[-.12,.28],[.12,.28],[.1,.44],[-.1,.44]],'ffe066',.06), eye(.18,.07,.055)] },
  { name: 'Puddle Pup', where: 'lake', rare: 'common', cm: [12, 26],
    line: "Throw a stick and it brings back a much nicer stick.",
    looks: [o(0,0,.4,.26,'8a5a36',.2), o(.04,-.07,.33,.19,'f6e6c4',.19), p([[-.34,.03],[-.56,.22],[-.5,0],[-.56,-.18],[-.34,-.05]],'8a5a36',.03), m(.16,.02,.07,.18,'5e3a22',24), o(.4,.0,.05,.04,'3a2a26',.05), eye(.27,.09,.045)] },
  { name: 'Pea Squeeze', where: 'lake', rare: 'common', cm: [3, 6],
    line: "It sleeps in a pea pod. The peas have to move over.",
    looks: [o(.06,0,.34,.33,'74b84a',.3), o(.1,-.08,.28,.24,'dff0b4',.27), p([[-.24,.05],[-.42,.2],[-.6,.16],[-.48,.02],[-.6,-.14],[-.42,-.18],[-.24,-.05]],'4f9438',.05), o(-.38,.09,.05,.05,'b6e07a',.07), o(-.48,.11,.04,.04,'b6e07a',.06), o(-.38,-.08,.05,.05,'b6e07a',.07), eye(.25,.09,.055)] },
  { name: 'Sock Perch', where: 'lake', rare: 'uncommon', cm: [18, 32],
    line: "Catch a whole basket and you still won't have a matching pair.",
    looks: [o(.1,.02,.4,.14,'4a7ec4',.12), o(-.24,-.03,.14,.15,'f08aa8',.12), o(-.3,-.19,.11,.22,'4a7ec4',.1), p([[-.38,-.34],[-.5,-.46],[-.3,-.42],[-.1,-.46],[-.22,-.34]],'f08aa8',.04), stripe(.02,.14,'f08aa8'), stripe(.18,.13,'f08aa8'), stripe(-.12,.13,'f08aa8'), p([[-.1,.13],[.16,.14],[.02,.24]],'f08aa8',.03), eye(.36,.05,.04)] },
  { name: 'Teacup Tipper', where: 'lake', rare: 'rare', cm: [7, 13],
    line: "It pours lake water into the lake, one cup at a time.",
    looks: [o(.08,0,.34,.3,'fbfaf4',.26), p([[-.22,.16],[-.46,.2],[-.54,.02],[-.44,-.16],[-.22,-.14],[-.24,-.06],[-.4,-.07],[-.45,.03],[-.38,.11],[-.22,.08]],'fbfaf4',.04), p([[-.16,.26],[.3,.26],[.26,.32],[-.12,.32]],'4f78c4',.14), flower(.02,.02,'4f78c4'), flower(-.1,-.1,'4f78c4'), flower(.12,-.13,'4f78c4'), eye(.29,.06,.045)] },
  { name: 'Grandpa Dock', where: 'lake', rare: 'legend', cm: [180, 260],
    line: "Three dogs once sat on his back for an hour before he sneezed.",
    looks: [o(0,0,.48,.2,'8a6240',.26), p([[-.42,.05],[-.62,.17],[-.57,0],[-.62,-.15],[-.42,-.05]],'6b4a30',.04), stripe(-.24,.17,'c89a66'), stripe(-.08,.19,'c89a66'), stripe(.08,.19,'c89a66'), p([[-.2,.18],[.16,.19],[.1,.29],[-.16,.27]],'6b4a30',.04), p([[.44,-.02],[.4,-.12],[.22,-.34],[.3,-.1]],'fbfaf4',.16), p([[.44,-.02],[.52,-.14],[.46,-.3],[.38,-.1]],'fbfaf4',.14), eye(.34,.06,.03)] },
  { name: 'Skip Chip', where: 'river', rare: 'common', cm: [5, 11],
    line: "It skips across the water. The frogs hold up scorecards.",
    looks: [o(0,0,.4,.2,'fbfaf4',.07), o(0,0,.36,.165,'8e979f',.09), p([[-.34,.03],[-.54,.16],[-.48,0],[-.54,-.14],[-.34,-.03]],'8e979f',.03), p([[-.08,.17],[.1,.17],[.1,.21],[-.04,.23],[.1,.26],[.1,.3],[-.04,.32],[.06,.35],[-.1,.37],[-.1,.33],[.04,.29],[-.1,.27],[-.1,.23],[.02,.2]],'e2483f',.03), eye(.24,.05,.045)] },
  { name: 'Bootnose', where: 'river', rare: 'common', cm: [14, 29],
    line: "It kicks pebbles all the way home with its face.",
    looks: [o(-.06,0,.38,.13,'7f8a3c',.11), p([[-.4,.03],[-.6,.15],[-.54,0],[-.6,-.14],[-.4,-.03]],'f0c93c',.03), p([[-.12,.11],[.08,.11],[-.06,.22]],'f0c93c',.03), p([[.24,.14],[.38,.15],[.4,.0],[.54,-.03],[.56,-.15],[.26,-.15]],'2f2c33',.1), p([[.24,-.15],[.57,-.15],[.57,-.19],[.24,-.19]],'6b4a32',.11), eye(.19,.05,.04)] },
  { name: 'Little Oars', where: 'river', rare: 'common', cm: [9, 18],
    line: "Both fins want to steer. So far they agree on circles.",
    looks: [o(.02,0,.38,.24,'d8453c',.18), p([[-.3,.04],[-.52,.18],[-.46,0],[-.52,-.16],[-.3,-.04]],'d8453c',.03), stripe(.04,.235,'fbfaf4',.06), side([[.06,-.06],[-.16,-.24],[-.2,-.22],[-.36,-.42],[-.5,-.34],[-.3,-.16],[-.24,-.18],[.0,.0]],'c89a5c',.2), eye(.26,.07,.045)] },
  { name: 'Ribbon Noodle', where: 'river', rare: 'uncommon', cm: [35, 65],
    line: "It tied itself in a bow for your birthday. Please help.",
    looks: [o(.16,.06,.36,.07,'f4cf3c',.05), o(-.16,-.01,.16,.08,'f4cf3c',.05,24), p([[.44,.12],[.1,.13],[-.1,.08],[-.28,-.06],[-.26,-.1],[-.06,.04],[.1,.1],[.44,.09]],'e2483f',.055), ring(-.4,.06,.13,'f4cf3c'), ring(-.38,-.2,.12,'e2483f'), eye(.42,.07,.03)] },
  { name: 'Postcard Pike', where: 'river', rare: 'rare', cm: [27, 49],
    line: "It sends a postcard from every bend. They all say \"Still wet.\"",
    looks: [o(0,0,.42,.1,'35b5b0',.09), p([[.34,.06],[.6,0],[.34,-.05]],'35b5b0',.05), p([[-.38,.03],[-.58,.14],[-.52,0],[-.58,-.13],[-.38,-.03]],'238a8c',.03), p([[-.26,.08],[-.06,.09],[-.2,.19]],'238a8c',.03), side([[-.08,-.055],[.08,-.055],[.08,.065],[-.08,.065]],'fbf6ea',.093), side([[-.062,-.04],[.062,-.04],[.062,.05],[-.062,.05]],'d9483f',.097), eye(.3,.035,.03)] },
  { name: 'Wrong Way Ray', where: 'river', rare: 'legend', cm: [46, 82],
    line: "It swims backwards to see where it's been.",
    looks: [o(.02,0,.36,.09,'4f86c8',.36), o(.04,-.03,.32,.08,'fbfaf4',.33), p([[-.3,.03],[-.62,.03],[-.62,-.0],[-.3,-.03]],'4f86c8',.02), top([[.16,.03],[-.06,.03],[-.06,.1],[-.24,0],[-.06,-.1],[-.06,-.03],[.16,-.03]],'f4cf3c',.092), eye(.3,.05,.04,.14)] },
  { name: 'Sand Crumb', where: 'sea', rare: 'common', cm: [4, 9],
    line: "It hides on the beach until somebody opens a picnic basket.",
    looks: [o(.02,-.03,.38,.22,'e6c98a',.17), p([[-.3,0],[-.52,.13],[-.46,-.03],[-.52,-.2],[-.3,-.07]],'d8b46c',.03), p([[-.16,.14],[.14,.14],[.14,.3],[.19,.36],[.12,.43],[0,.42],[-.13,.43],[-.2,.36],[-.16,.3]],'c98a44',.05), p([[-.12,.14],[.1,.14],[.1,.31],[.13,.37],[-.13,.37],[-.12,.31]],'f6e0b0',.056), m(-.1,.02,.04,.03,'9a6a3a'), m(.04,-.08,.035,.03,'9a6a3a'), m(.1,.06,.03,.025,'9a6a3a'), eye(.27,.03,.045)] },
  { name: 'Belly Bell', where: 'sea', rare: 'common', cm: [10, 21],
    line: "When it gets hungry, the whole bay hears the dinner bell.",
    looks: [o(.2,.03,.22,.2,'fbf1e0',.17), o(-.06,-.04,.32,.29,'f08a3c',.24), p([[-.32,.02],[-.54,.16],[-.48,-.04],[-.54,-.24],[-.32,-.1]],'d86f28',.03), p([[-.16,.22],[.06,.25],[-.08,.36]],'d86f28',.03), p([[-.14,-.33],[.02,-.33],[.04,-.43],[.08,-.47],[-.2,-.47],[-.16,-.43]],'e8b53c',.08), o(-.06,-.49,.03,.03,'8a6420',.03), eye(.29,.08,.05)] },
  { name: 'Sail Snail', where: 'sea', rare: 'uncommon', cm: [16, 33],
    line: "It once lost a race to a floating sandwich.",
    looks: [o(.03,-.1,.38,.2,'7a4fa0',.16), p([[-.3,-.08],[-.5,.03],[-.45,-.1],[-.5,-.24],[-.3,-.14]],'7a4fa0',.03), swirl(-.02,-.1,.14,'f6ead0'), p([[-.04,.06],[-.01,.06],[-.01,.5],[-.04,.5]],'8a6440',.02), p([[.02,.12],[.3,.14],[.02,.48]],'fbfaf4',.02), p([[-.07,.14],[-.07,.44],[-.26,.16]],'fbfaf4',.02), eye(.28,-.04,.045)] },
  { name: 'Pocket Pirate', where: 'sea', rare: 'uncommon', cm: [11, 20],
    line: "It buried a shiny shell and marked the spot on a wave.",
    looks: [o(.06,0,.34,.31,'d8453c',.25), p([[-.24,.04],[-.4,.04],[-.4,.14],[-.56,.12],[-.62,0],[-.56,-.12],[-.4,-.14],[-.4,-.04],[-.24,-.04]],'9aa3ac',.03), p([[-.06,.28],[.2,.29],[.06,.4]],'a8322c',.03), eye(.24,.09,.06,undefined,-1), side([[.16,.0],[.34,.02],[.34,.15],[.18,.18]],'26242c',.24,1), side([[-.16,.16],[.2,.2],[.2,.23],[-.16,.2]],'26242c',.22), m(.16,-.12,.08,.018,'26242c',14)] },
  { name: 'Cloudbelly', where: 'sea', rare: 'rare', cm: [55, 98],
    line: "It tried to hide in a cloud. The jump fell a little short.",
    looks: [o(.03,.03,.44,.2,'6fb6ea',.26), o(-.14,-.1,.13,.12,'fbfdff',.2), o(.02,-.13,.15,.14,'fbfdff',.24), o(.19,-.1,.13,.12,'fbfdff',.2), p([[-.34,.06],[-.48,.24],[-.45,.09],[-.64,.1],[-.46,-.06],[-.49,-.22],[-.34,-.02]],'f8d23c',.03), p([[-.1,.21],[.14,.22],[.0,.34]],'4f9ad4',.03), eye(.33,.07,.04)] },
  { name: 'The Long Wag', where: 'sea', rare: 'legend', cm: [320, 510],
    line: "When it sees a dog, the waves get bigger.",
    looks: [o(.02,0,.44,.1,'eab43c',.1), o(.0,.035,.42,.075,'2c3c74',.085), p([[-.36,.02],[-.5,.3],[-.56,.2],[-.63,.24],[-.64,.11],[-.71,.08],[-.66,0],[-.71,-.08],[-.64,-.11],[-.63,-.24],[-.56,-.2],[-.5,-.3],[-.36,-.03]],'f6d88a',.02), p([[-.2,.09],[.2,.1],[.1,.19],[-.14,.17]],'2c3c74',.02), side([[.14,-.02],[-.04,-.14],[.04,-.02]],'f6d88a',.1), eye(.36,.0,.028)] },
  { name: 'Blink Bean', where: 'cave', rare: 'common', cm: [3, 7],
    line: "It blinks to turn off the light, then bumps into the same rock.",
    looks: [o(.14,.03,.24,.22,'8a5ac8',.2), o(-.14,-.03,.24,.19,'8a5ac8',.18), p([[-.32,0],[-.52,.14],[-.48,-.04],[-.52,-.2],[-.32,-.08]],'cbb2ec',.03), p([[-.1,.14],[.1,.22],[-.06,.32]],'cbb2ec',.03), m(.2,.06,.11,.11,'eafff0'), glow(.215,.06,.075,'58e06a'), m(.23,.06,.03,.04,'1d2a22')] },
  { name: 'Drip Lip', where: 'cave', rare: 'common', cm: [6, 14],
    line: "It waits under a drip with its mouth open. The pool is full of water.",
    looks: [o(.02,-.06,.34,.31,'f29ab4',.27), p([[-.28,-.03],[-.5,.12],[-.45,-.06],[-.5,-.26],[-.28,-.12]],'a8d4ec',.03), o(.05,.25,.19,.06,'d8607e',.17), o(.05,.28,.13,.045,'7a2f46',.11), p([[-.2,-.3],[.02,-.36],[-.14,-.46]],'a8d4ec',.03), eye(.23,.06,.05)] },
  { name: 'Echo Puff', where: 'cave', rare: 'uncommon', cm: [12, 23],
    line: "It said hello once. The cave is still saying it back.",
    looks: [o(-.02,0,.33,.32,'4f8fd8',.31), p([[-.32,.05],[-.5,.15],[-.46,0],[-.5,-.15],[-.32,-.05]],'2f66ac',.03), p([[.28,.07],[.44,.09],[.56,.19],[.56,-.19],[.44,-.09],[.28,-.07]],'f2b53c',.1), o(.56,0,.03,.17,'8a5a1e',.13), m(.14,-.08,.08,.07,'f08a3c'), m(-.08,.16,.04,.04,'a8d0f4'), m(-.16,.02,.03,.03,'a8d0f4'), eye(.17,.12,.05)] },
  { name: 'Blanket Batfish', where: 'cave', rare: 'uncommon', cm: [19, 34],
    line: "It sleeps with just its nose sticking out. The nose gets up first.",
    looks: [o(.02,-.03,.38,.13,'6a4a9a',.26), p([[-.32,0],[-.56,.08],[-.56,-.1],[-.32,-.06]],'4f3478',.03), side([[.16,-.1],[.2,.12],[.06,.24],[-.14,.22],[-.3,.08],[-.24,-.12]],'8a68c0',.2), side([[.0,.0],[.05,.0],[.05,.05],[.0,.05]],'f4cf3c',.205), side([[-.14,.06],[-.09,.06],[-.09,.11],[-.14,.11]],'f4cf3c',.205), side([[.05,.12],[.1,.12],[.1,.17],[.05,.17]],'f4cf3c',.205), side([[-.19,-.05],[-.14,-.05],[-.14,.0],[-.19,.0]],'f4cf3c',.205), eye(.3,.02,.04)] },
  { name: 'Star Freckle', where: 'cave', rare: 'legend', cm: [8, 15],
    line: "It spins in circles trying to count the stars on its tail.",
    looks: [o(.06,0,.4,.11,'23222c',.09), p([[-.28,.05],[-.6,.1],[-.54,0],[-.6,-.1],[-.28,-.05]],'23222c',.03), p([[-.08,.09],[.2,.1],[.02,.24]],'c4ccd6',.02), p([[-.04,-.09],[.14,-.1],[-.04,-.22]],'c4ccd6',.02), glow(.02,.0,.028,'f4fbff'), glow(-.1,.025,.026,'f4fbff'), glow(-.2,-.015,.024,'f4fbff'), glow(-.3,.02,.022,'f4fbff',.035), glow(-.4,-.02,.02,'f4fbff',.035), glow(-.5,.03,.018,'f4fbff',.035), eye(.34,.025,.03)] },
  { name: 'Keytail Kipper', where: 'cave', rare: 'rare', cm: [24, 42],
    line: "It has checked every rock in the cave. Still no door.",
    looks: [o(.24,0,.22,.2,'2f6a48',.17), o(-.02,0,.24,.12,'2f6a48',.1), p([[-.2,.03],[-.66,.03],[-.66,-.03],[-.2,-.03]],'e8b53c',.03), p([[-.5,-.02],[-.44,-.02],[-.44,-.16],[-.5,-.16]],'e8b53c',.03), p([[-.66,-.02],[-.6,-.02],[-.6,-.2],[-.66,-.2]],'e8b53c',.03), p([[.02,.14],[.2,.19],[.04,.28]],'4f9a6a',.03), m(.05,-.02,.08,.04,'4f9a6a'), eye(.33,.06,.045)] }
]
