import { ground } from './world/terrain.js'
import { START } from './world/plan.js'

// The picture of the title: the player's own Huahua on the roof of the post office, by the clock, and the town below it.
// What one can do there is the form #name, see first.js. title.webp is this view without the dog, for the time until it is ready.
const ROOF = { x: 64.6, z: 72.4, yaw: 0.95, foot: 7 }, EYE = [68.5, 8.75, 68.5], AIM = [60.2, 9.5, 93.3]
const { sin, cos, atan2, hypot } = Math

export class Title {
  constructor(walker) { Object.assign(this, { walker, on: true, t: 0 }); Object.assign(walker, ROOF) }
  // Into the valley, where everybody begins.
  leaves() { this.on = false; Object.assign(this.walker, { ...START, pitch: -0.1, foot: ground(START.x, START.z), rise: 0 }) }
  // The picture drifts a little, as if somebody held it.
  update(watch, dt, calm) {
    if (!this.on) return
    this.t += calm ? 0 : Math.min(dt, 0.1)
    // The list is in the middle and the dog stands right of it, near enough for a picture of 4:3 and far enough for a phone.
    const s = sin(this.t * 0.16), u = sin(this.t * 0.11), x = EYE[0] + s * 0.7, z = EYE[2] + s * 0.55, eye = EYE[1] + u * 0.12
    Object.assign(watch, { x, z, eye, over: 1, yaw: atan2(AIM[0] - x, z - AIM[2]) + s * 0.03, pitch: atan2(AIM[1] - eye, hypot(AIM[0] - x, AIM[2] - z)), roll: 0 })
  }
}
