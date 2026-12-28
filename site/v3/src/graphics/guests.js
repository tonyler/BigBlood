import { Dog } from './dogs.js'
import { sewn } from '../character/wardrobe.js'
import { attend } from '../game/friends.js'
import { ground } from '../world/terrain.js'

// The Huahuas of the other players. Nine at most, each with its own look; far away they rest
// from being drawn, but never from being there.
const { hypot } = Math
const FAR = 110

// Limp, it lies any which way over the ground below.
export const lie = (dog, { tumble, dive, support }, { at: [x, y, z], turn } = tumble ?? dive) => dog.stand(x, y, z, Math.PI, Math.min(y, support > -50 ? support : ground(x, z)), turn)

export class Guests {
  constructor(scene, valley) {
    this.scene = scene; this.valley = valley
    this.list = new Map()            // friend -> { dog, wears }
    this.spare = []                  // bodies of those who left, for the next ones
    this.talkers = []                // everybody who can be heard, the walker as well
  }
  // Whoever was there and is gone gives the body back.
  keep(friends) {
    for (const [f, g] of this.list) if (!friends.includes(f)) { if (g.dog) { g.dog.show(false); g.dog.place = null; this.spare.push(g.dog) } this.list.delete(f) }
    for (const f of friends) if (!this.list.has(f)) this.list.set(f, { dog: null, wears: '' })
  }
  hide(away) { for (const g of this.list.values()) if (g.dog && g.on) g.dog.show(!away) }
  get busy() { return [...this.list.values()].filter(g => g.dog && g.on && (g.dog.things.length || g.dog.body.doing.climb % 3)).map(g => g.dog) }
  update(dt, pen, eye, traces) {
    let made = false
    for (const [f, g] of this.list) {
      const want = f.look && JSON.stringify(f.look) + (f.pack ?? '')
      if (f.here && want && want !== g.wears && !made) {
        made = true
        if (sewn({ ...f.look, pack: f.pack })) { g.dog ??= this.spare.pop() ?? new Dog(this.scene, this.valley); g.dog.wear(f.look, f.pack); g.wears = want }
      }
      if (!g.dog) continue
      const on = g.on = f.here && hypot(f.x - eye.x, f.z - eye.z) < FAR
      if (g.dog.shown !== on) g.dog.show(on)
      if (!on) continue
      const { ride } = f
      if (f.tumble || f.dive) lie(g.dog, f)
      else g.dog.stand(f.x, f.foot, f.z, ride ? ride.yaw : f.yaw, f.foot - f.lift, ride?.lean, f.borne)
      g.dog.update(dt, attend(f, f.doing, this.talkers), pen, eye)
      traces.dog(f.id, f, dt)
    }
  }
}
