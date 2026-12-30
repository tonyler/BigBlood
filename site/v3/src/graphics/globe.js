import { BufferGeometry, Vector3 } from '../../vendor/three.core.js'
import { ROUND, smooth } from '../world/lands.js'

// The world is a ball (see game/round.js), and from high enough up one sees that: the higher the eye, the
// more everything curves down and away around the spot below it, until the whole thing hangs there with
// the night around it. Down on the ground and as high as the sky village it is as flat as ever, and
// everything but the picture stays flat all the time.
const { acos, asin, cos, hypot, min, max, sin } = Math
export const RADIUS = ROUND / (2 * Math.PI)
const FROM = 170, TO = 480             // metres up: there it starts to curve, there it is a ball
export const curve = high => smooth((high - FROM) / (TO - FROM)) / RADIUS

// `ball`: one over the radius in metres, 0 while everything is flat. Needs `eye`.
export const rounded = /* glsl */`
uniform float ball;
vec3 rounded(vec3 p){
 if(ball<=0.)return p;
 vec2 out_=p.xz-eye.xz;
 float d=length(out_),a=min(d*ball,3.1),s=sin(.5*a);
 return vec3(eye.xz+out_/max(d,.001)*sin(a)*(1./ball+p.y),p.y*cos(a)-2.*s*s/ball).xzy;
}
`
export class Globe {
  constructor(uniform) { this.uniform = uniform; this.k = 0; this.high = 0; this.at = [0, 0, 0] }
  from(high) { this.high = high; this.uniform.value = this.k = curve(high); return this.k }
  // Where a place is drawn, given and returned from the eye. The list it returns is used again.
  place(x, y, z) {
    const { k, high, at } = this
    if (!k) { at[0] = x; at[1] = y; at[2] = z; return at }
    const d = hypot(x, z), a = min(d * k, 3.1), s = sin(a / 2), up = y + high, out = sin(a) * (1 / k + up) / max(d, 0.001)
    at[0] = x * out; at[1] = up * cos(a) - 2 * s * s / k - high; at[2] = z * out
    return at
  }
  // How far along the ground something can be whose top is so high, before the ball itself hides it.
  reach(top) { const { k, high } = this; return k ? (acos(1 / (1 + high * k)) + acos(1 / (1 + max(0, top) * k))) / k : Infinity }
  // three.js looks for things where they would be on flat ground. While it is not, this leaves out what cannot be
  // seen, and gives back what puts everything as it was.
  look(scene, inView, scale) {
    const gone = [], held = [], c = new Vector3(), { x: ex, y: ey, z: ez } = this.eye
    scene.traverseVisible(o => {
      if (!o.isMesh || !o.frustumCulled || !(o.geometry instanceof BufferGeometry)) return
      const ball = o.geometry.boundingSphere
      if (!ball) return
      c.copy(ball.center).applyMatrix4(o.matrixWorld)
      if (c.distanceTo(this.eye) < 30) return
      if (hypot(c.x - ex, c.z - ez) - ball.radius > this.reach(c.y + ball.radius) || !inView(c.x - ex, c.y - ey, c.z - ez, ball.radius * scale)) gone.push(o); else held.push(o)
    })
    for (const o of gone) o.visible = false
    for (const o of held) o.frustumCulled = false
    return () => { for (const o of gone) o.visible = true; for (const o of held) o.frustumCulled = true }
  }
}
