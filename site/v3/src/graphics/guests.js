import { Dog, rest } from './dogs.js'
import { sewn } from '../character/wardrobe.js'
import { attend } from '../game/friends.js'
import { ground } from '../world/terrain.js'

// The Huahuas of the other players. Each with its own look; far away they rest
// from being drawn, but never from being there.
const { hypot } = Math
const FAR = 260, FINE = [3, 8]

// Limp, it lies any which way over the ground below.
export const lie = (dog, { tumble, dive, support }, { at: [x, y, z], turn } = tumble ?? dive) => dog.stand(x, y, z, Math.PI, Math.min(y, support > -50 ? support : ground(x, z, y)), turn)

export class Guests {
  // `fine`: how many at once are of the finest, and how many at least fine.
  constructor(scene, valley, fine = FINE) {
    this.scene = scene; this.valley = valley; this.fine = fine
    this.list = new Map()            // friend -> { dog, wears }
    this.spare = []                  // bodies of those who left, for the next ones
    this.talkers = []                // everybody who can be heard, the walker as well
  }
  // Whoever was there and is gone gives the body back.
  keep(friends) {
    for (const [f, g] of this.list) if (!friends.includes(f)) { if (g.dog) { g.dog.clear(); this.spare.push(g.dog) } this.list.delete(f) }
    for (const f of friends) if (!this.list.has(f)) this.list.set(f, { dog: null, wears: '' })
  }
  hide(away) { for (const g of this.list.values()) if (g.dog && g.on) g.dog.hide(away) }
  behind(off) { for (const [f, { dog, on }] of this.list) if (dog && on) off.dog(dog, f.x, f.foot, f.z) }
  // The dog of one of them, while it is drawn.
  of(id) { for (const [f, g] of this.list) if (f.id === id) return g.dog && g.on ? g.dog : null; return null }
  get busy() { return [...this.list.values()].filter(g => g.dog && g.on && (g.dog.things.length || g.dog.body.doing.climb % 3 || g.dog.body.doing.out)).map(g => g.dog) }
  // `lens`: how many times nearer things look than with the usual one.
  update(dt, pen, eye, traces, lens = 1) {
    // However many stand around one: a few are of the finest, some more are fine, all others plain.
    this.wait = (this.wait ?? 0) - 1
    if (this.wait <= 0 && this.list.size) { this.wait = 10; let k = 0; for (const [, g] of [...this.list].map(([f, g]) => [f.here ? hypot(f.x - eye.x, f.foot - eye.y, f.z - eye.z) : Infinity, g]).sort((a, b) => a[0] - b[0])) { g.least = k < this.fine[0] ? 0 : k < this.fine[1] ? 1 : 2; k++ } }
    let made = false; const until = performance.now() + 3 * (this.valley.quality?.prep ?? 1)
    for (const [f, g] of this.list) {
      const want = f.look && JSON.stringify(f.look) + (f.pack ?? '')
      if (f.here && want && want !== g.wears) {
        if (!g.dog) { g.dog = this.spare.pop() ?? new Dog(this.scene, this.valley); g.dog.wear(f.look, f.pack, true) }
        if (!made) { made = true; if (sewn({ ...f.look, pack: f.pack })) { g.dog.wear(f.look, f.pack, true); g.wears = want } }
      }
      if (!g.dog) continue
      const d = hypot(f.x - eye.x, f.foot - eye.y, f.z - eye.z) / lens, near = f.here && d < FAR
      if (near && (g.dog.ready || g.dog.bares(until)) && g.wears) g.dog.sharpen(d, until, g.least)
      const on = g.on = near && g.dog.ready
      if (g.dog.shown !== on) g.dog.show(on)
      if (!on) continue
      // Far away the limbs move in fewer steps; where it is, is always right.
      g.late = (g.late ?? 0) + dt; g.turn = (g.turn ?? 0) + 1
      const { ride } = f
      if (f.tumble || f.dive) lie(g.dog, f)
      else g.dog.stand(f.x, f.foot, f.z, ride ? ride.yaw : f.yaw, f.foot - f.lift, ride?.lean, f.borne)
      if (g.turn % rest(d)) g.dog.follow()
      else { g.dog.update(g.late, attend(f, f.doing, this.talkers), pen, eye); g.late = 0 }
      traces.dog(f.id, f, dt)
    }
  }
}
