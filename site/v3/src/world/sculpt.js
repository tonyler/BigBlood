// The same dog in stone, five times: as a pup, young, in love, as a king, and old. It looks along +z.
// Each age can be told by its shape alone, for one sees it by the light of a lighter.
const { sin, cos, PI } = Math
const BODY = 'slabs 8d96ab', PALE = 'slabs b3bccd', INK = '3a4256', GOLD = 'metal d8a84a', ROSE = 'slabs b98a92'
export const STAGES = [
  'FIVE AGES OF THE OLD KING', 'Small: the night was big.', 'He held a soft friend tight.', 'Young: he ran after', 'what never waited for him.', 'In love: what he picked for her', 'was gone in a week.',
  'King: he won what shines', 'and feeds nobody.', 'Old: a small light.', 'Like him, it grew shorter.', 'GIVE EACH OF THEM WHAT WAS HIS'
]
const TOP = 0.75, EYE = { r: 0.055, colour: INK }

// A dog that sits: how big it is, how big its head is for that, and how far its head hangs.
function sitting(k, size, { head = 1, bow = 0, ears = 1, tail = 40, round = 1 } = {}) {
  k.within(0, TOP, -0.25, 0, k => {
    k.lathe(0, 0, 0, [[0.36 * round, 0], [0.44 * round, 0.16], [0.4 * round, 0.5], [0.27, 0.95], [0.2, 1.2], [0, 1.26]], BODY, { sides: 12, smooth: true })
    for (const s of [-1, 1]) k.ball(s * 0.32, 0.2, 0.16, 0.25, BODY, { sides: 10, tall: 0.95 }).box(s * 0.32, 0, 0.44, 0.2, 0.15, 0.36, PALE, { bevel: 0.05 }).bar([s * 0.15, 0.85, 0.2], [s * 0.15, 0.05, 0.42], 0.085, BODY, 8).box(s * 0.15, 0, 0.5, 0.18, 0.12, 0.26, PALE, { bevel: 0.05 })
    k.within(0, 0.12, -0.38, 0, k => k.bar([0, 0, 0], [0, 0.5 * sin(tail * PI / 180), -0.5 * cos(tail * PI / 180)], 0.07, BODY, 7))
    k.within(0, 1.3, 0.1, 0, k => {
      k.ball(0, 0.16 * head, 0, 0.36, BODY, { sides: 14, tall: 0.92 }).ball(0, 0.04, 0.3, 0.17, PALE, { sides: 10, tall: 0.8 }).ball(0, 0.11, 0.45, 0.055, INK, { sides: 7 })
      for (const s of [-1, 1]) {
        k.ball(s * 0.15, 0.24 * head, 0.29, EYE.r, EYE.colour, { sides: 7 })
        if (ears > 0) k.within(s * 0.22, 0.4 * head, -0.02, 0, k => k.board([[-0.15, 0], [0.15, 0], [s * 0.1, 0.48]], -0.045, 0.045, BODY), { roll: -s * 22 })
        else k.within(s * 0.34, 0.34 * head, 0, 0, k => k.board([[-0.09, 0], [-0.13, -0.42], [0.1, -0.46], [0.09, 0]], -0.05, 0.05, BODY), { roll: s * 8 })
      }
    }, { size: head, tip: bow })
  }, { size })
}
const DRAWN = [
  // Tiny, all head, one ear not up yet.
  k => { sitting(k, 0.62, { head: 1.35, tail: 10, round: 1.15 }); k.box(0, TOP, -0.25, 1.1, 0.06, 1.1, 'cloth 7d6f86', { bevel: 0.02 }) },
  // In the middle of a leap, seen from its side: the leg of its basin stands before it.
  k => k.within(0.1, TOP + 0.62, -0.1, 62, k => {
    k.lathe(0, 0, -0.55, [[0.16, 0], [0.27, 0.12], [0.26, 0.75], [0.3, 1.0], [0.18, 1.2], [0, 1.24]], BODY, { sides: 11, smooth: true, tip: 90 })
    for (const s of [-1, 1]) k.bar([s * 0.17, -0.05, 0.4], [s * 0.2, 0.1, 1.05], 0.075, BODY, 8).bar([s * 0.17, -0.05, -0.4], [s * 0.2, -0.42, -0.95], 0.085, BODY, 8)
    k.bar([0, 0.1, -0.5], [0, 0.5, -0.85], 0.06, BODY, 7).bar([0, -0.7, 0], [0, 0, 0], 0.09, 'slabs 5f677c', 7)
    k.ball(0, 0.42, 0.72, 0.31, BODY, { sides: 14, tall: 0.92 }).ball(0, 0.36, 0.99, 0.15, PALE, { sides: 10, tall: 0.8 }).ball(0, 0.42, 1.12, 0.05, INK, { sides: 7 }).box(0.05, 0.16, 1.02, 0.12, 0.17, 0.03, ROSE, { bevel: 0.01, tip: -20 })
    for (const s of [-1, 1]) { k.ball(s * 0.13, 0.5, 0.97, EYE.r, EYE.colour, { sides: 7 }); k.within(s * 0.17, 0.62, 0.62, 0, k => k.board([[-0.12, 0], [0.12, 0], [s * 0.06, 0.42]], -0.04, 0.04, BODY), { tip: -50 }) }
  }, { tip: -16 }),
  // It sits up straight, and somebody leans on it.
  k => {
    k.within(-0.36, 0, 0, 12, k => sitting(k, 0.82, { tail: 60 })); k.within(0.38, 0, 0.02, -14, k => sitting(k, 0.7, { tail: 60 }))
    k.within(0, 2.05, -0.1, 0, k => { for (const s of [-1, 1]) k.ball(s * 0.1, 0, 0, 0.13, ROSE, { sides: 10 }); k.board([[-0.215, -0.04], [0, -0.32], [0.215, -0.04]], -0.09, 0.09, ROSE) })
  },
  // Big, broad, and with what goes on such a head.
  k => {
    sitting(k, 1.12, { tail: 50, round: 1.12 })
    k.within(0, TOP + 2.06, -0.14, 0, k => { k.lathe(0, 0, 0, [[0.26, 0], [0.3, 0.16], [0.26, 0.16], [0.23, 0.03]], GOLD, { sides: 12 }); for (let i = 0; i < 6; i++) { const a = i * PI / 3; k.within(0.28 * sin(a), 0.15, 0.28 * cos(a), i * 60, k => k.board([[-0.1, 0], [0.1, 0], [0, 0.2]], -0.02, 0.02, GOLD)) } })
    for (const s of [-1, 1]) k.box(s * 0.52, TOP, -0.35, 0.1, 1.15, 0.7, 'slabs 6d5a72', { bevel: 0.03, roll: s * 6 })
  },
  // It lies, its ears hang, and its stick lies beside it.
  k => {
    k.within(0, TOP, -0.15, 0, k => {
      k.ball(0, 0.3, -0.3, 0.44, BODY, { sides: 12, tall: 0.78 }).ball(0, 0.27, 0.15, 0.36, BODY, { sides: 12, tall: 0.8 }).bar([0.2, 0.1, -0.6], [0.62, 0.06, -0.35], 0.07, BODY, 7)
      for (const s of [-1, 1]) k.box(s * 0.2, 0, 0.55, 0.17, 0.14, 0.6, PALE, { bevel: 0.05 })
      k.ball(0, 0.38, 0.55, 0.3, BODY, { sides: 14, tall: 0.88 }).ball(0, 0.27, 0.8, 0.16, PALE, { sides: 10, tall: 0.8 }).ball(0, 0.33, 0.94, 0.05, INK, { sides: 7 }).lathe(0, 0.2, 0.8, [[0.13, 0], [0.09, -0.12], [0, -0.26]].reverse(), 'cfd8e6', { sides: 8 })
      for (const s of [-1, 1]) { k.ball(s * 0.12, 0.44, 0.78, EYE.r, EYE.colour, { sides: 7 }).box(s * 0.12, 0.49, 0.81, 0.15, 0.05, 0.06, 'cfd8e6', { bevel: 0.015, roll: s * 12 }); k.within(s * 0.27, 0.56, 0.5, 0, k => k.board([[-0.08, 0], [-0.13, -0.4], [0.1, -0.44], [0.08, 0]], -0.05, 0.05, BODY), { roll: s * 10 }) }
    })
    k.bar([0.72, TOP + 0.04, -0.6], [0.6, TOP + 0.04, 0.55], 0.035, 'grain 7a5638', 7)
  }
]
// Only its eyes, a little bigger and lit: a kit that lets nothing else through.
export function eyes(k, stage) {
  const was = { ...EYE }, only = Object.create(k)
  for (const f of ['box', 'lathe', 'bar', 'board']) only[f] = () => only
  only.within = (x, y, z, turn, make, more) => { k.within(x, y, z, turn, () => make(only), more); return only }
  only.ball = (x, y, z, r, colour, more) => { if (colour === EYE.colour) k.ball(x, y, z, r, colour, more); return only }
  Object.assign(EYE, { r: 0.068, colour: 'glow ffd27a' })
  DRAWN[stage](only); Object.assign(EYE, was)
}
export function sculpt(k, stage) { DRAWN[stage](k) }
