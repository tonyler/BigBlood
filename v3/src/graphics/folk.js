import { Dog } from './dogs.js'
import { sewn } from '../character/wardrobe.js'
import { tidy } from '../character/looks.js'
import { houseAt } from '../world/plan.js'

// The dogs who live in the village. Only the few nearest are on stage: they get a body when
// somebody comes near, and keep it for the next visit.
const { hypot, atan2, max, min, sin, cos, abs } = Math
const FAR = 42, NEXT = 15            // on the street, and in a house one looks into

export class Folk {
  constructor(scene, valley, village, most) {
    this.scene = scene; this.valley = valley; this.most = most
    this.people = village.folk.map(who => ({ ...who, wears: who.look, house: who.house?.key ?? who.house ?? null, dog: null, on: false, look: 0, nod: 0, says: 0, face: 0 }))
    this.wait = 0
  }
  // Say something: the mouth moves for this many seconds.
  speak(who, seconds) { const p = this.people.find(p => p.name === who.name); if (p) p.says = seconds }
  choose(eye, yaw) {
    const here = houseAt(eye.x, eye.z, eye.y - 0.6)?.key ?? null, s = sin(yaw), c = -cos(yaw), list = []
    for (const p of this.people) {
      const dx = p.at[0] - eye.x, dz = p.at[2] - eye.z, d = hypot(dx, dz)
      p.on = false
      if (d > (p.house === here ? FAR : p.house && here ? 6 : p.house ? NEXT : FAR)) continue
      if (d > 3 && dx * s + dz * c < -0.1 * d) continue
      list.push([d, p])
    }
    list.sort((a, b) => a[0] - b[0])
    for (const [, p] of list.slice(0, this.most)) p.on = true
  }
  // The mirror of the lake does without them.
  hide(away) { for (const p of this.people) if (p.dog && p.on) p.dog.show(!away) }
  // Those who hold something, for Small to draw.
  get busy() { return this.people.filter(p => p.on && p.dog?.things.length).map(p => p.dog) }
  update(dt, camera, yaw, walker, pen) {
    const eye = camera.position
    this.wait -= dt
    if (this.wait <= 0) { this.wait = 0.2; this.choose(eye, yaw) }
    let made = false
    for (const p of this.people) {
      p.says = max(0, p.says - dt)
      if (p.on && !p.dog) {
        // One piece of clothing in a frame, then the body, so nothing stutters.
        if (made) continue
        made = true
        if (!sewn(p.wears = tidy(p.wears))) continue
        p.dog = new Dog(this.scene, this.valley); p.dog.wear(p.wears)
        if (p.statue) p.dog.uniforms.lit.value.forEach((v, i) => { if (i !== 1) v.set(0.93, 0.76, 0.36) })
      }
      if (!p.dog) continue
      if (p.dog.shown !== p.on) p.dog.show(p.on)
      if (!p.on) continue
      const [x, y, z] = p.at, dx = walker.x - x, dz = walker.z - z, d = hypot(dx, dz), s = sin(p.yaw), c = cos(p.yaw), doing = { ...p.doing, yaw: p.yaw }
      if (p.statue) { p.dog.stand(x, y, z, p.yaw); if (!p.posed || p.posed < 60) { p.posed = (p.posed ?? 0) + 1; p.dog.update(1 / 30, { ...doing, calm: true }, pen, eye) } else p.dog.update(0, { ...doing, calm: true }, pen, eye); continue }
      // Whoever comes close is looked at; the busy ones stay with what they do.
      const side = atan2(-(dx * c + dz * s), dx * s - dz * c), sees = d < 3.2 && abs(side) < 1.9 && !p.doing.spot && !(p.doing.dance > 0.9)
      const k = 1 - Math.exp(-dt * 7)
      p.face += ((sees ? 1 : 0) - p.face) * k
      if (sees) { p.look += (max(-1.05, min(1.05, side)) - p.look) * k; p.nod += (max(-0.5, min(0.6, atan2((y + 0.8) - walker.eye, max(0.4, d)))) - p.nod) * k }
      if (p.face > 0.02) {
        if (doing.loop === 'talk' || doing.loop === 'look') doing.loop = ''
        doing.look = p.look * p.face; doing.nod = (p.doing.nod ?? 0) * (1 - p.face) + p.nod * p.face
        if (p.doing.wave) doing.wave = d < 3.2 ? 0 : 1
      }
      if (p.says) doing.talk = 0.35 + 0.65 * abs(sin(p.says * 5.3) * cos(p.says * 1.9))
      p.dog.stand(x, y, z, p.yaw)
      p.dog.update(dt, doing, pen, eye)
    }
  }
}
