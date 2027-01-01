import { Frustum, Matrix4, Sphere } from '../../vendor/three.core.js'
import { Dog, rest } from './dogs.js'
import { sewn } from '../character/wardrobe.js'
import { tidy } from '../character/looks.js'
import { houseAt } from '../world/plan.js'

// The dogs who live in the village. Everybody within sight is there: far away as a plain body
// that costs little, up close as a fine one. Nobody appears or goes where it could be noticed:
// bodies are made before they are needed, and at the very end of sight, a few dots tall, they
// shrink to nothing. What lies outside the picture is not drawn.
const { hypot, atan2, max, min, sin, cos, abs } = Math
const INDOORS = 0.3                  // people in a house are seen through its windows only, so less far
const frustum = new Frustum(), lens = new Matrix4(), ball = new Sphere()

export class Folk {
  // `far`: metres at which they are no more than dots with the usual lens.
  constructor(scene, valley, village, far) {
    this.scene = scene; this.valley = valley; this.far = far
    this.people = village.folk.map((who, turn) => ({ ...who, wears: who.look, house: who.house?.key ?? who.house ?? null, dog: null, on: false, d: Infinity, late: 0, turn, look: 0, nod: 0, says: 0, face: 0 }))
    this.near = []; this.wait = 0; this.hold = 0
  }
  // Say something: the mouth moves for this many seconds.
  speak(who, seconds) { const p = this.people.find(p => p.name === who.name); if (p) p.says = seconds }
  end(p, here) { return p.house && p.house !== here ? this.far * INDOORS : this.far }
  // Whoever may soon be in sight needs a body: the nearest first, whichever way one looks.
  prepare(eye, zoom, here) {
    this.wait--
    if (this.wait <= 0) {
      this.wait = 12
      this.near = this.people.filter(p => p.d < this.end(p, here) * 1.4 + 20).sort((a, b) => a.d - b.d)
    }
    const { prep = 1 } = this.valley.quality, start = performance.now(), until = start + 3 * prep
    if (this.hold > 0) this.hold--
    for (const p of this.near) {
      if (!p.dog) {
        // One piece of clothing at a time, then the body, so nothing stutters. A phone rests after
        // each for as many frames as it was too long for one, less so for who is close already.
        if (this.hold > 0) continue
        if (!sewn(p.wears = tidy(p.wears))) {
          if (prep < 1) this.hold = min(20, (performance.now() - start) / (3 * prep)) * (p.d < 30 ? 0.3 : 1)
          return
        }
        p.dog = new Dog(this.scene, this.valley); p.dog.wear(p.wears, '', true)
        if (p.statue) p.dog.uniforms.lit.value.forEach((v, i) => { if (i !== 1) v.set(0.93, 0.76, 0.36) })
      }
      p.dog.sharpen(p.d, until)
      if (performance.now() > until) return
    }
  }
  // How many within sight are still being made; check/browser.mjs waits for them.
  get late() { return this.near.filter(p => p.d < (p.house ? this.far * INDOORS : this.far) && !p.dog?.sharp(p.d)).length }
  // The mirror of the lake does without them.
  hide(away) { for (const p of this.people) if (p.dog && p.on) p.dog.hide(away) }
  behind(off) { for (const { dog, on, at: [x, y, z] } of this.people) if (dog && on) off.dog(dog, x, y, z) }
  // Those who hold something, for Small to draw.
  get busy() { return this.people.filter(p => p.on && p.d < 45 * (this.valley.quality.close ?? 1) && p.dog.things.length).map(p => p.dog) }
  update(dt, camera, walker, pen, zoom = 1) {
    const eye = camera.position, here = houseAt(eye.x, eye.z, eye.y - 0.6)?.key ?? null
    frustum.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    for (const p of this.people) p.d = hypot(p.at[0] - eye.x, p.at[1] - eye.y, p.at[2] - eye.z) / zoom
    this.prepare(eye, zoom, here)
    for (const p of this.people) {
      p.says = max(0, p.says - dt)
      if (!p.dog) continue
      const [x, y, z] = p.at, end = this.end(p, here), before = p.on
      ball.center.set(x, y + 0.5, z); ball.radius = 1.4
      p.on = p.d < end && p.dog.ready && frustum.intersectsSphere(ball)
      if (p.dog.shown !== p.on) p.dog.show(p.on)
      p.late += dt
      // Far away it moves in fewer steps, each dog in a frame of its own.
      if (!p.on || before && ++p.turn % rest(p.d)) continue
      const step = min(p.late, 0.1), tall = max(0.01, min(1, (end - p.d) / (end * 0.12)))
      p.late = 0
      const dx = walker.x - x, dz = walker.z - z, d = hypot(dx, dz), s = sin(p.yaw), c = cos(p.yaw), doing = { ...p.doing, yaw: p.yaw }
      p.dog.stand(x, y, z, p.yaw, y, null, [0, 0], tall)
      if (p.statue) { p.posed = (p.posed ?? 0) + 1; p.dog.update(p.posed < 60 ? 1 / 30 : 0, { ...doing, calm: true }, pen, eye); continue }
      // Whoever comes close is looked at; the busy ones stay with what they do.
      const side = atan2(-(dx * c + dz * s), dx * s - dz * c), sees = d < 3.2 && abs(side) < 1.9 && !p.doing.spot && !(p.doing.dance > 0.9)
      const k = 1 - Math.exp(-step * 7)
      p.face += ((sees ? 1 : 0) - p.face) * k
      if (sees) { p.look += (max(-1.05, min(1.05, side)) - p.look) * k; p.nod += (max(-0.5, min(0.6, atan2((y + 0.8) - walker.eye, max(0.4, d)))) - p.nod) * k }
      if (p.face > 0.02) {
        if (doing.loop === 'talk' || doing.loop === 'look') doing.loop = ''
        doing.look = p.look * p.face; doing.nod = (p.doing.nod ?? 0) * (1 - p.face) + p.nod * p.face
        if (p.doing.wave) doing.wave = d < 3.2 ? 0 : 1
      }
      if (p.says) doing.talk = 0.35 + 0.65 * abs(sin(p.says * 5.3) * cos(p.says * 1.9))
      p.dog.update(step, doing, pen, eye)
    }
  }
}
