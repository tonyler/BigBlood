import { DoubleSide, DynamicDrawUsage, Euler, Frustum, GLSL3, InstancedMesh, Matrix4, PlaneGeometry, Quaternion, ShaderMaterial, Sphere, Vector3 } from '../../vendor/three.core.js'
import { Kit } from '../world/kit.js'
import { chair, plant, stool } from '../world/furniture.js'
import { barrel, sack } from '../world/craft.js'
import { crate } from '../world/farmstead.js'
import { SHAPES } from '../game/hideaway.js'
import { houseAt } from '../world/plan.js'
import { geometry, none, painted } from './built.js'

// What stands around in the village while Hide & Sniff is played: dozens of things, of which some are dogs. They are
// the very same furniture as in the houses, and all of one kind are painted in one go, so nobody can tell from
// anything which of them is a dog.
const MOST = 64, SEES = 48
const DRAWN = {
  chair: k => chair(k, 0, 0, 0, 0, { sit: false }),
  stool: k => stool(k, 0, 0, 0, 0),
  plant: k => plant(k, 0, 0, 0, 0),
  barrel: k => barrel(k, 0, 0, 0, 0, { h: 0.62, r: 0.24, solid: false }),
  sack: k => sack(k, 0, 0, 0, 0),
  crate: k => crate(k, 0, 0, 0, 0, (k, y) => {
    for (let i = 0; i < 8; i++) k.ball((i % 4 - 1.5) * 0.115, y - 0.01 + 0.012 * (i % 3), ((i >> 2) - 0.5) * 0.17 + (i % 2) * 0.02, 0.066, i % 3 ? 'd9483f' : 'e8a83a', { sides: 9 })
  }, { w: 0.54, d: 0.42, h: 0.36 }),
  // The large tin a kitchen buys: ribs, a rim above and below, a paper band and on it a plate of beans.
  beans(k) {
    const r = 0.15, tin = 'metal c3c9cf'
    k.lathe(0, 0, 0, [[0, 0.008], [r - 0.01, 0.008], [r, 0], [r + 0.006, 0.006], [r + 0.006, 0.018], [r - 0.002, 0.024], [r - 0.002, 0.34], [r + 0.006, 0.346], [r + 0.006, 0.358], [r, 0.364], [r - 0.01, 0.35], [0.1, 0.35], [0.096, 0.354], [0, 0.354]], tin, { sides: 28 })
    k.lathe(0, 0.05, 0, [[r - 0.002, 0], [r + 0.003, 0.002], [r + 0.003, 0.238], [r - 0.002, 0.24]], 'c8443a', { sides: 28 })
    for (const y of [0.066, 0.262]) k.lathe(0, y, 0, [[r + 0.003, 0], [r + 0.0055, 0.002], [r + 0.0055, 0.01], [r + 0.003, 0.012]], 'f3d58a', { sides: 28 })
    for (const turn of [0, 180]) k.within(0, 0, 0, turn, k => {
      k.ball(0, 0.17, r - 0.012, 0.068, 'fbf1da', { sides: 18, flat: 0.36 })
      for (const [x, y, tip] of [[-0.026, 0.186, 20], [0.024, 0.188, -28], [-0.002, 0.158, 4], [-0.034, 0.152, -50], [0.034, 0.154, 50]]) k.within(x, y, r + 0.012, 0, k => k.ball(0, 0, 0, 0.0155, 'a85a2c', { sides: 9, tall: 0.72 }), { roll: tip })
    })
  }
}
const ROUND = { chair: 0.34, stool: 0.24, plant: 0.25, barrel: 0.36, sack: 0.32, crate: 0.42, beans: 0.25 }     // how far the shade beneath reaches
const disc = {
  glslVersion: GLSL3, transparent: true, depthWrite: false, side: DoubleSide,
  vertexShader: 'out vec2 at;void main(){at=position.xz;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}',
  fragmentShader: 'in vec2 at;out vec4 color;void main(){color=vec4(.16,.12,.21,.5*(1.-smoothstep(.25,1.,length(at))));}'
}
const place = new Matrix4(), at = new Vector3(), way = new Quaternion(), lean = new Euler(0, 0, 0, 'YXZ'), size = new Vector3(), lens = new Matrix4(), sight = new Frustum(), ball = new Sphere()

export class Decoys {
  constructor(valley, signs, houses) {
    // Of its own only the lamps: those of a dark house, while one is in there.
    this.own = none(); this.dark = none(); this.houses = houses
    const paint = painted(valley, signs, this.own, false, null, true), many = (g, m) => {
      const o = new InstancedMesh(g, m, MOST)
      o.instanceMatrix.setUsage(DynamicDrawUsage); o.count = 0; o.visible = o.frustumCulled = o.matrixAutoUpdate = false
      valley.scene.add(o); valley.lowly.push(o)
      return o
    }
    this.kinds = Object.fromEntries(SHAPES.map(kind => { const k = new Kit(); DRAWN[kind](k); return [kind, many(geometry(k), paint)] }))
    this.shades = many(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new ShaderMaterial(disc))
  }
  // `sniff`: what the page knows of the round, see hide.js. `mine`: whether this dog's own thing shows, for it is
  // looked at from outside; it stands where the dog stands now.
  update(sniff, walker, camera, mine) {
    const { kinds, shades } = this, all = [...Object.values(kinds), shades], eye = camera.position
    for (const o of all) o.count = 0
    if (sniff?.things.size) {
      sight.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      const { own } = sniff, here = houseAt(eye.x, eye.z, eye.y - 0.6)?.key, { lamps, lampTint } = this.houses.find(({ h }) => h.key === here)?.own ?? this.dark
      this.own.lamps.value = lamps.value; this.own.lampTint.value = lampTint.value
      for (const t of sniff.things.values()) {
        const o = kinds[t.kind], [x, y, z] = t === own ? [walker.x, walker.foot, walker.z] : [t.x, t.y, t.z]
        if (t === own && !mine || o.count === MOST || Math.hypot(x - eye.x, y - eye.y, z - eye.z) > SEES || !sight.intersectsSphere(ball.set(at.set(x, y + 0.35, z), 0.8))) continue
        o.setMatrixAt(o.count++, place.compose(at.set(x, y + t.up, z), way.setFromEuler(lean.set(0, t.yaw, t.tip)), size.setScalar(t.size ?? 1)))
        const r = ROUND[t.kind] * (1 - 1.5 * t.up)
        if (shades.count < MOST) shades.setMatrixAt(shades.count++, place.compose(at.set(x, y + 0.012, z), way.identity(), size.set(r, 1, r)))
      }
    }
    for (const o of all) if (o.visible = o.count > 0) o.instanceMatrix.needsUpdate = true
  }
}
