import { CustomBlending, GLSL3, Group, Mesh, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, SrcAlphaFactor, Vector3, ZeroFactor } from 'three'
import { Kit, paint } from '../world/kit.js'
import { ground, pool, shore, slope } from '../world/terrain.js'
import { TYRE } from '../game/rides.js'
import { geometry, none, painted } from './built.js'
import { CLOD } from './traces.js'

// The steel truck and the red biplane: drawn from bricks and boards, like the village. They are
// built looking along z with their left at x, then turned round to look the way a ride does.
const { sin, cos, abs, min, max, hypot, random, floor, PI, atan2 } = Math
const A = new Vector3(), B = new Vector3(), N = new Vector3()

// A flat sheet with any number of corners, given anticlockwise as seen from outside.
function slab(kit, points, thick, colour) {
  const p = paint(colour), n = points.length
  N.set(0, 0, 0)
  for (let i = 0; i < n; i++) { A.set(...points[i]); B.set(...points[(i + 1) % n]); N.add(A.cross(B)) }
  N.normalize()
  const { x, y, z } = N, inner = points.map(q => [q[0] - x * thick, q[1] - y * thick, q[2] - z * thick])
  for (const [list, s] of [[points, 1], [inner, -1]]) {
    const ids = list.map(q => kit.corner(...q, x * s, y * s, z * s, p))
    for (let i = 1; i + 1 < n; i++) s > 0 ? kit.index.push(ids[0], ids[i], ids[i + 1]) : kit.index.push(ids[0], ids[i + 1], ids[i])
  }
  for (let i = 0; i < n; i++) {
    const a = points[i], b = points[(i + 1) % n], c = inner[(i + 1) % n], d = inner[i]
    const e = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new Vector3(x, y, z)).normalize()
    const q = [a, d, c, b].map(k => kit.corner(...k, e.x, e.y, e.z, p))
    kit.index.push(q[0], q[1], q[2], q[0], q[2], q[3])
  }
}
const made = (draw, turn = 180) => { const kit = new Kit(); kit.within(0, 0, 0, turn, () => draw(kit)); return geometry(kit) }

// ---- The truck: a few big sheets of steel, folded ---------------------------------
const STEEL = 'dirty c3c9ce', DARK = 'dirty 34343c', INSIDE = 'cloth 4a4652', BLACK = '26262d'
const belt = z => 1.01 - 0.05 * z, wide = y => y < 1 ? 0.9 + 0.08 * (y - 0.42) : 0.946 - 0.36 * (y - 1)
function truck(k) {
  // One side, as pairs of z and y; the other is its mirror image.
  const side = (list, thick = 0.035, colour = STEEL) => {
    const left = list.map(([z, y]) => [wide(y), y, z])
    slab(k, left, thick, colour)
    slab(k, left.map(([x, y, z]) => [-x, y, z]).reverse(), thick, colour)
  }
  const top = z => [z, belt(z)], arch = c => [[c + 0.56, 0.42], [c + 0.38, 0.87], [c - 0.38, 0.87], [c - 0.56, 0.42]], F = arch(1.38), R = arch(-1.38)
  side([F[0], [2.16, 0.42], top(2.2), top(1.76), F[1]].reverse())
  side([F[1], top(1.76), top(1.0), F[2]].reverse())
  side([F[3], F[2], top(1.0), top(0.15), [0.15, 0.42]])
  side([R[1], top(-1.0), top(-1.76), R[2]].reverse())
  side([R[3], R[2], top(-1.76), top(-2.2), [-2.16, 0.42]])
  // Dark plastic round the wheels, and a sill.
  for (const s of [-1, 1]) for (const q of [F, R]) for (let i = 0; i < 3; i++) {
    const [a, b] = [q[i], q[i + 1]]
    k.bar([s * (wide(a[1]) - 0.005), a[1], a[0]], [s * (wide(b[1]) - 0.005), b[1], b[0]], 0.034, DARK, 6)
  }
  for (const s of [-1, 1]) k.box(s * 0.86, 0.36, 0, 0.13, 0.1, 1.64, DARK)
  // From the nose straight up to the peak of the roof, and down to the tail.
  const high = z => z > 0.15 ? 1.62 - (z - 0.15) * 0.3512 : 1.62 + (z - 0.15) * 0.151
  const over = (z0, z1, thick = 0.035, colour = STEEL) => slab(k, [[wide(high(z0)), high(z0), z0], [wide(high(z1)), high(z1), z1], [-wide(high(z1)), high(z1), z1], [-wide(high(z0)), high(z0), z0]], thick, colour)
  over(2.2, 1.45); over(0.15, -0.78)
  side([top(2.2), [1.45, high(1.45)], top(1.45)].reverse())
  // Behind the cab the sides climb up to the roof.
  side([top(-0.62), [-0.80, high(-0.8)], [-2.2, high(-2.2)], top(-2.2)].reverse().reverse(), 0.05)
  for (const s of [-1, 1]) {
    k.bar([s * wide(high(1.45)) * 0.985, high(1.45) - 0.015, 1.45], [s * wide(1.62) * 0.985, 1.605, 0.15], 0.026, STEEL, 6)
    k.bar([s * wide(1.62) * 0.985, 1.605, 0.15], [s * wide(high(-0.8)) * 0.985, high(-0.8) - 0.015, -0.8], 0.026, STEEL, 6)
    k.box(s * 1.02, 1.05, 0.98, 0.16, 0.10, 0.05, BLACK); k.box(s * 1.02, 1.06, 0.95, 0.13, 0.08, 0.012, 'glass a9cbd6')
  }
  // Nose and tail, each with one long light.
  slab(k, [[0.93, 0.6, 2.21], [0.94, 0.9, 2.2], [-0.94, 0.9, 2.2], [-0.93, 0.6, 2.21]], 0.04, STEEL)
  k.box(0, 0.36, 2.15, 1.84, 0.26, 0.2, DARK); k.box(0, 0.4, 2.23, 0.9, 0.1, 0.06, BLACK)
  k.box(0, 0.80, 2.215, 1.8, 0.042, 0.03, 'glow fffbe8')
  for (const s of [-1, 1]) k.box(s * 0.68, 0.655, 2.215, 0.3, 0.06, 0.03, 'glow fff3c4')
  slab(k, [[-0.93, 0.6, -2.2], [-0.94, 1.1, -2.2], [0.94, 1.1, -2.2], [0.93, 0.6, -2.2]], 0.05, STEEL)
  k.box(0, 0.36, -2.15, 1.84, 0.26, 0.2, DARK); k.box(0, 0.97, -2.21, 1.8, 0.05, 0.03, 'glow ff3a2c')
  // The tray underneath, the cab, the bed.
  k.box(0, 0.32, 0, 1.2, 0.22, 4.1, BLACK)
  for (const z of [1.38, -1.38]) for (const s of [-1, 1]) k.box(s * 0.74, 0.86, z, 0.32, 0.03, 0.8, BLACK)
  k.box(0, 0.44, 0.1, 1.74, 0.06, 1.74, INSIDE); k.box(0, 0.44, -0.83, 1.76, 0.62, 0.07, INSIDE)
  k.box(0, 0.44, 0.97, 1.76, 0.5, 0.06, INSIDE)
  for (const s of [-1, 1]) {
    k.box(s * 0.42, 0.48, -0.16, 0.52, 0.13, 0.5, 'cloth d8d3cc', { bevel: 0.04 })
    k.box(s * 0.42, 0.56, -0.5, 0.5, 0.56, 0.12, 'cloth d8d3cc', { bevel: 0.04, tip: -9 })
  }
  k.box(0, 0.84, 0.78, 1.76, 0.12, 0.42, INSIDE, { bevel: 0.03 }); k.box(0, 0.93, 0.585, 0.4, 0.22, 0.025, BLACK); k.box(0, 0.945, 0.57, 0.36, 0.19, 0.012, 'screen 60d0b0 2 0')
  k.bar([0.42, 0.93, 0.62], [0.42, 1.05, 0.16], 0.024, BLACK)
  k.box(0, 0.56, -1.5, 1.72, 0.06, 1.32, DARK)
  for (let i = -4; i < 5; i++) k.box(i * 0.17, 0.615, -1.5, 0.05, 0.015, 1.28, BLACK)
  for (const s of [-1, 1]) { k.box(s * 0.78, 0.6, -1.38, 0.24, 0.29, 0.92, DARK); k.box(s * 0.42, 0.6, -1.45, 0.4, 0.1, 0.36, 'planks b98a55') }
}
// A door hangs on its front edge and has its handle at the back.
const HINGE = [0.95, 0.13]
const door = s => k => {
  const list = [[0.13, 0.42], [0.13, belt(0.13)], [-1.0, belt(-1.0)], [-1.0, 0.87], [-0.82, 0.42]].map(([z, y]) => [s * wide(y), y, z])
  slab(k, s > 0 ? list : list.reverse(), 0.035, STEEL)
  slab(k, list.map(([x, y, z]) => [x - s * 0.036, y, z]), 0.02, INSIDE)
  k.box(s * 0.955, 0.955, -0.84, 0.02, 0.022, 0.15, DARK)
}
function wheel(k) {
  k.within(0, 0, 0, 0, () => {
    k.lathe(0, 0, 0, [[0.1, -0.13], [0.33, -0.14], [0.385, -0.1], [0.385, 0.1], [0.33, 0.14], [0.1, 0.13]], 'dirty 2b2b31', { sides: 20 })
    for (let i = 0; i < 18; i++) k.within(0, 0, 0, i * 20, () => { for (const s of [-1, 1]) k.box(0.385, s * 0.065 - 0.05, s * 0.022, 0.03, 0.1, 0.055, 'dirty 232329', { bevel: 0 }) })
    for (const s of [-1, 1]) {
      k.lathe(0, s * 0.128 - 0.008, 0, [[0, 0], [0.25, 0], [0.235, 0.022], [0, 0.022]].map(([r, h]) => [r, s > 0 ? h : 0.016 - h]), 'metal 6f737b', { sides: 7 })
      k.drum(0, s * 0.148 - 0.01, 0, 0.09, 0.02, 'metal c3c9ce', { sides: 7, bevel: 0 })
    }
  }, { roll: 90 })
}
// Drawn round its own middle, looking back at the driver.
function steering(k) {
  const r = 0.125
  for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI, b = (i + 1) / 14 * 2 * PI; k.bar([r * cos(a), r * sin(a), 0], [r * cos(b), r * sin(b), 0], 0.015, '2c2b33', 6) }
  k.box(0, -0.018, 0, 0.23, 0.036, 0.016, 'metal 8a8f98'); k.box(0, -0.1, 0, 0.03, 0.1, 0.016, 'metal 8a8f98')
}

// ---- The plane --------------------------------------------------------------------
const RED = 'dirty c93a2e', CREAM = 'f8e8c4', WOOD = 'grain b9793f', WIRE = '3b3540'
const wing = (chord, thick) => [[0.5, 0], [0.42, 0.55], [0.22, 0.95], [-0.05, 0.9], [-0.5, 0.08], [-0.5, -0.05], [0.1, -0.12], [0.45, -0.1]].map(([a, b]) => [a * chord, b * thick])
// A wing from x0 to x1: its outline is cut from a board, and the board lies across.
function plane(k) {
  const span = (x0, x1, y, z, chord, colour, thick = 0.085) => k.within(0, y, z, 90, () => k.board(wing(chord, thick).map(([a, b]) => [-a, b]).reverse(), x0, x1, colour))
  // The body is turned on a lathe and lies down; its nose is short and round.
  k.within(0, 0.95, -2.75, 0, () => {
    k.lathe(0, 0, 0, [[0.05, 0], [0.12, 0.15], [0.24, 1], [0.38, 2], [0.45, 2.9], [0.46, 3.8]], RED, { sides: 20, smooth: true })
    k.lathe(0, 0, 0, [[0.465, 3.78], [0.465, 3.9]], CREAM, { sides: 20 })
    k.lathe(0, 0, 0, [[0.46, 3.9], [0.455, 4.35], [0.40, 4.55], [0.26, 4.66], [0.1, 4.68]], 'metal d9b45a', { sides: 20, smooth: true })
    for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI + 0.2; k.drum(0.3 * sin(a), 4.5, 0.3 * cos(a), 0.075, 0.16, '4a4550', { sides: 8 }) }
  }, { tip: 90 })
  // Two holes to sit in, each with a rim of leather and a little windscreen.
  for (const [z, y] of [[0.42, 1.395], [-0.62, 1.352]]) {
    k.within(0, y, z, 0, () => {
      k.lathe(0, 0, 0, [[0, 0.02], [0.245, 0.02]], '2a2430', { sides: 18, flat: 1.25 })
      k.lathe(0, -0.05, 0, [[0.235, 0.05], [0.25, 0.085], [0.285, 0.085], [0.30, 0]], 'cloth 7a4a2c', { sides: 18, flat: 1.25, smooth: true })
    }, { tip: z > 0 ? 0 : -5 })
    for (const s of [-1, 1]) k.bar([s * 0.2, y + 0.02, z + 0.33], [s * 0.15, y + 0.23, z + 0.27], 0.011, WIRE, 5)
    k.bar([-0.15, y + 0.23, z + 0.27], [0.15, y + 0.23, z + 0.27], 0.011, WIRE, 5)
  }
  // Wings, struts and wires.
  span(-3.3, 3.3, 1.98, 0.55, 1.05, RED); span(-2.8, -0.3, 0.72, 0.35, 0.95, RED); span(0.3, 2.8, 0.72, 0.35, 0.95, RED)
  for (const s of [-1, 1]) {
    span(s > 0 ? 3.28 : -3.42, s > 0 ? 3.42 : -3.28, 1.985, 0.55, 0.86, CREAM, 0.075); span(s > 0 ? 2.78 : -2.92, s > 0 ? 2.92 : -2.78, 0.725, 0.35, 0.78, CREAM, 0.075)
    span(s > 0 ? 1.95 : -2.2, s > 0 ? 2.2 : -1.95, 1.982, 0.55, 1.07, CREAM, 0.09)
    for (const z of [0.85, 0.2]) { k.bar([s * 2.35, 0.75, z - 0.12], [s * 2.45, 2, z], 0.028, WOOD, 6); k.bar([s * 0.3, 1.27, z - 0.06], [s * 0.45, 2, z], 0.022, WOOD, 6) }
    k.bar([s * 0.45, 1.98, 0.5], [s * 2.36, 0.77, 0.4], 0.006, WIRE, 4); k.bar([s * 0.4, 0.80, 0.42], [s * 2.44, 1.98, 0.52], 0.006, WIRE, 4)
    // Legs with wheels.
    for (const z of [1.22, 0.7]) k.bar([s * 0.28, 0.6, z], [s * 0.6, 0.27, 0.95], 0.026, WIRE, 6)
    k.within(s * 0.62, 0.26, 0.95, 0, () => { k.lathe(0, 0, 0, [[0, -0.06], [0.2, -0.06], [0.26, -0.03], [0.26, 0.03], [0.2, 0.06], [0, 0.06]], '2c2a31', { sides: 16 }); k.drum(0, s * 0.055 - 0.01, 0, 0.13, 0.02, CREAM, { sides: 14 }) }, { roll: 90 })
    // A round mark with a paw on either side.
    k.within(s * 0.335, 0.98, -1.25, s * 90, () => {
      k.drum(0, 0, 0, 0.2, 0.03, CREAM, { sides: 20, bevel: 0 })
      k.drum(0, 0.03, 0.045, 0.075, 0.008, RED, { sides: 12, bevel: 0 })
      for (const [u, w] of [[-0.1, -0.02], [-0.04, -0.09], [0.04, -0.09], [0.1, -0.02]]) k.drum(u, 0.03, w, 0.034, 0.008, RED, { sides: 10, bevel: 0 })
    }, { tip: 90, roll: 0 })
  }
  k.bar([-0.62, 0.27, 0.95], [0.62, 0.27, 0.95], 0.02, WIRE, 6)
  // The tail: fixed planes, a fin, a small wheel.
  span(-1.15, 1.15, 1.02, -2.32, 0.5, RED, 0.06)
  k.within(0, 0, 0, -90, () => k.board([[-2.05, 1.08], [-2.35, 1.55], [-2.55, 1.66], [-2.62, 1.66], [-2.62, 1.0]].reverse(), -0.022, 0.022, CREAM))
  k.bar([0, 0.86, -2.5], [0, 0.60, -2.72], 0.02, WIRE, 6)
  k.within(0, 0.60, -2.74, 0, () => k.drum(0, -0.02, 0, 0.075, 0.04, '2c2a31', { sides: 12 }), { roll: 90 })
}
const rudder = k => k.within(0, 0, 0, -90, () => k.board([[0, 0.05], [0, 0.72], [-0.16, 0.74], [-0.3, 0.6], [-0.32, 0.2], [-0.2, 0.05]].reverse(), -0.02, 0.02, RED))
const flap = k => k.box(0, -0.018, -0.13, 2.3, 0.036, 0.26, CREAM)
const aileron = k => k.box(0, -0.018, -0.11, 1.2, 0.036, 0.22, CREAM)
function propeller(k) {
  k.within(0, 0, 0, 0, () => k.lathe(0, 0, 0, [[0.13, -0.05], [0.12, 0.06], [0.07, 0.17], [0, 0.21]], CREAM, { sides: 14, smooth: true }), { tip: 90 })
  for (const s of [0, 180]) k.within(0, 0, 0.02, 0, () => { k.board([[-0.045, 0.05], [0.045, 0.05], [0.085, 0.35], [0.075, 0.72], [0.03, 0.86], [-0.03, 0.86], [-0.075, 0.72], [-0.07, 0.35]], -0.014, 0.014, WOOD); k.board([[-0.066, 0.74], [0.066, 0.74], [0.03, 0.865], [-0.03, 0.865]], -0.016, 0.016, 'f2b632') }, { roll: s })
}

const soft = { transparent: true, depthWrite: false, side: 2, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneMinusSrcAlphaFactor }
// The soft shadow underneath; it lies on the slope.
const shadeVert = `uniform vec4 lie;uniform vec2 lean;uniform vec3 spot;out vec2 at;void main(){at=position.xy;vec2 q=position.xy*lie.xy;q=vec2(q.x*lie.z-q.y*lie.w,q.x*lie.w+q.y*lie.z);vec4 p=viewMatrix*vec4(spot+vec3(q.x,dot(q,lean),q.y),1.);p.xyz*=.985;gl_Position=projectionMatrix*p;}`
const shadeFrag = `uniform float weight,square;in vec2 at;out vec4 color;void main(){vec2 q=abs(at);float d=mix(length(at),max(q.x,q.y)*.7+.3*length(at),square);color=vec4(.13,.10,.18,weight*(1.-smoothstep(.45,1.,d)));}`
const blurFrag = `uniform float weight;in vec2 at;out vec4 color;void main(){float r=length(at);color=vec4(mix(vec3(.80,.62,.40),vec3(.98,.80,.3),smoothstep(.86,.9,r)),weight*(1.-smoothstep(.95,1.,r))*smoothstep(.1,.25,r));}`
const blurVert = 'out vec2 at;void main(){at=position.xy;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position*.87,1.);}'

export class Machines {
  constructor(valley, signs, rides) {
    this.rides = rides; this.valley = valley
    this.sets = rides.list.map(ride => {
      const own = none(), skin = painted(valley, signs, own), body = new Group(), add = (g, parent = body) => { const m = new Mesh(g, skin); parent.add(m); return m }
      body.matrixAutoUpdate = true
      valley.scene.add(body)
      const shade = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ glslVersion: GLSL3, vertexShader: shadeVert, fragmentShader: shadeFrag, ...soft, uniforms: { lie: { value: [1, 1, 1, 0] }, lean: { value: [0, 0] }, spot: { value: new Vector3() }, weight: { value: 0.5 }, square: { value: 0 } } }))
      shade.frustumCulled = false; shade.renderOrder = 5
      valley.scene.add(shade); valley.lowly.push(shade)
      const set = { ride, own, body, shade, marks: 0, throws: 0, turn: 0 }
      if (ride.kind === 'truck') {
        add(made(truck))
        const g = made(wheel), s = made(steering, 0)
        set.doors = [1, -1].map(s => add(made(door(s)))); set.ajar = [0, 0]
        set.wheels = [0, 1, 2, 3].map(() => { const m = add(g); m.rotation.order = 'YXZ'; return m })
        set.helm = add(s); set.helm.position.set(-0.42, 1.06, -0.135)
      } else {
        add(made(plane))
        set.blade = add(made(propeller)); set.blade.position.set(0, 0.95, -1.97)
        set.blur = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ glslVersion: GLSL3, vertexShader: blurVert, fragmentShader: blurFrag, ...soft, uniforms: { weight: { value: 0 } } }))
        set.blur.position.set(0, 0.95, -1.99); set.blur.renderOrder = 11; body.add(set.blur)
        set.rudder = add(made(rudder)); set.rudder.position.set(0, 0.95, 2.62)
        set.lift = add(made(flap)); set.lift.position.set(0, 1.03, 2.55)
        set.lean = [-1, 1].map(s => { const m = add(made(aileron)); m.position.set(s * 2.62, 1.985, -0.04); return m })
      }
      return set
    })
  }
  update(dt, traces, clock) {
    for (const set of this.sets) {
      const { ride: r, body, shade, own } = set, u = shade.material.uniforms
      body.position.set(r.x, r.y, r.z); body.quaternion.copy(r.turn)
      own.mud.value = r.mud ?? [0, 0.56, 0.67, 0.78][r.dents]
      // The shadow stays on the ground, or on the water, and grows pale when the plane climbs.
      const under = max(ground(r.x, r.z), shore(r.x, r.z) < 1 ? pool(r.x, r.z) : -99), high = max(0, r.y - under), [a, b] = high < 0.5 || r.kind === 'plane' ? slope(r.x, r.z) : [0, 0]
      u.spot.value.set(r.x, under + 0.03, r.z); u.lean.value = shore(r.x, r.z) < 1 ? [0, 0] : [a, b]
      const [w, l] = r.kind === 'truck' ? [1.22, 2.6] : [2.4, 2.1]
      u.lie.value = [w * (1 + high * 0.02), l * (1 + high * 0.02), cos(r.yaw), sin(r.yaw)]
      u.weight.value = (r.kind === 'truck' ? 0.62 : 0.42) / (1 + high * 0.05); u.square.value = r.kind === 'truck' ? 1 : 0
      if (r.kind === 'truck') this.truck(set, dt, traces); else this.plane(set, dt, traces, clock)
      body.updateMatrixWorld(true)            // the valley's scene leaves this to whoever moves
    }
  }
  truck({ ride: r, wheels, helm, doors }, dt, traces) {
    const s = sin(r.yaw), c = cos(r.yaw), speed = r.speed, lively = traces.calm ? 0.4 : 1, own = this.sets[0]
    // It swings open for whoever climbs in or out: the left one first, its hinge in front.
    doors.forEach((m, i) => {
      const k = own.ajar[i] += ((r.ajar?.[i] ?? 0) - own.ajar[i]) * (1 - Math.exp(-dt * 11)), side = i ? 1 : -1, a = side * k * 1.32, x = side * HINGE[0], z = -HINGE[1]
      m.rotation.y = a; m.position.set(x - x * cos(a) - z * sin(a), 0, z + x * sin(a) - z * cos(a))
    })
    helm.rotation.set(-0.35, 0, -(r.wheel ?? 0) * 1.2)
    ;[[-0.8, -1.38], [0.8, -1.38], [-0.8, 1.38], [0.8, 1.38]].forEach(([a, b], i) => {
      const w = wheels[i]
      w.position.set(a, TYRE + max(-0.28, min(0.26, r.sag[i])), b)
      w.rotation.set(-r.rolled[i < 2 ? 0 : 1], i < 2 ? -r.wheel : -(r.aft ?? 0), 0)
    })
    if (hypot(r.x - traces.eye.x, r.z - traces.eye.z) > 70) return
    const went = hypot(r.vx, r.vz) * dt, spun = r.slip * r.whirl * dt, drift = max(0, (r.drift ?? 0) - 1.2)
    own.marks += went; own.throws += (spun * 5 + abs(speed) * dt * 0.8 + drift * dt * 9) * lively
    const press = own.marks > 0.34, n = min(7, floor(own.throws))
    if (press) own.marks = 0
    own.throws -= floor(own.throws)
    for (let i = 0; i < 4; i++) {
      const [a, b] = [[-0.8, -1.38], [0.8, -1.38], [-0.8, 1.38], [0.8, 1.38]][i], what = r.floor[i], [x, y, z] = r.spot(a, 0.04, b)
      if (r.sag[i] <= -0.27) continue
      const hard = what === 'road' || what === 'paving' || what === 'rock'
      // Tyres press into soft ground, and paint the road when they slide.
      if (press && (!hard || r.slip > 0.4 || drift > 0.4) && what !== 'water' && abs(y - ground(x, z)) < 0.3) this.mark(traces, what, x, z, r, hard)
      for (let j = 0; j < n; j++) if (i > 1 || random() < 0.35) this.throw(traces, what, x, y, z, r, s, c, hard, drift)
    }
  }
  mark(traces, what, x, z, r, hard) {
    traces.mark(1, x, z, hypot(r.vx, r.vz) > 0.5 ? atan2(r.vx, -r.vz) : r.yaw, 0.13, 0.2, hard ? 0.5 : what === 'grass' ? 0.42 + 0.4 * min(1, r.slip + (r.drift ?? 0) * 0.2) : what === 'snow' ? 0.85 : 0.5)
  }
  throw(traces, what, x, y, z, r, s, c, hard, drift) {
    const back = r.slip > 0.1 ? 2.5 + 3 * r.slip : abs(r.speed) * 0.12, way = r.gas < 0 ? 1 : -1, side = (random() - 0.5) * 1.6 + (r.drift > 1 ? 0.6 : 0), v = [way * s * back + c * side + r.vx * 0.3, 1.2 + random() * (0.6 + back * 0.6), -way * c * back + s * side + r.vz * 0.3]
    const fast = r.slip > 0.25 || drift > 0.3 || abs(r.speed) > 7
    if (!fast && random() < 0.7) return
    if (what === 'water') traces.spray('water', x, pool(x, z), z, 2, 1.5 + abs(r.speed) * 0.25, { v: [r.vx * 0.4, 0.6, r.vz * 0.4], size: 0.035, floor: pool(x, z) - 0.05 })
    else if (what === 'snow') traces.cloud('snow', x, y, z, 1, { v, wide: 0.12, size: 0.16, rise: 0.8, life: 0.9 })
    else if (hard) { if (r.slip > 0.4 || drift > 0.5) traces.cloud('pale', x, y, z, 1, { v: [v[0] * 0.2, 0.3, v[2] * 0.2], wide: 0.1, size: 0.16, rise: 0.5, life: 0.9 }) }
    else {
      const soil = what === 'sand' ? 'sand' : what === 'grass' && random() < 0.45 ? 'grass' : 'mud'
      traces.add(CLOD, soil, x + (random() - 0.5) * 0.2, y + 0.06, z + (random() - 0.5) * 0.2, { v: [v[0], v[1] * 1.25, v[2]], size: 0.02 + 0.035 * random(), life: 1.1, pull: -9.8, drag: 0.2, floor: y - 0.15 })
      if (random() < 0.3) traces.cloud(what === 'sand' ? 'sand' : 'dust', x, y, z, 1, { v: [v[0] * 0.25, 0.4, v[2] * 0.25], wide: 0.12, size: 0.15, rise: 0.5, life: 0.9 })
    }
  }
  plane({ ride: r, blade, blur, rudder, lift, lean }, dt, traces, clock) {
    const set = this.sets.find(q => q.ride === r)
    set.turn += r.blades * dt * 55
    blade.rotation.z = set.turn; blade.visible = r.blades < 0.55
    blur.visible = r.blades > 0.2; blur.material.uniforms.weight.value = 0.42 * min(1, (r.blades - 0.2) * 2) * (0.85 + 0.15 * sin(clock * 47))
    const [roll, up, yaw] = r.flaps
    rudder.rotation.y = -yaw; lift.rotation.x = -up; lean[0].rotation.x = -roll; lean[1].rotation.x = roll
    // Every crash leaves something hanging: a flap, the rudder, then a blade.
    lean[1].rotation.z = r.dents > 0 ? -0.16 : 0; rudder.rotation.z = r.dents > 1 ? 0.22 : 0; if (r.dents > 1) lift.rotation.x += 0.5
    blade.rotation.x = r.wreck ? 0.3 : 0
    set.burnt = r.wreck ? (set.burnt ?? 0) + dt : 0
    if (hypot(r.x - traces.eye.x, r.z - traces.eye.z) > 110) return
    set.throws += dt
    if (r.wreck) { if (set.throws > (set.burnt < 12 ? 0.07 : 0.22)) { set.throws = 0; const at = r.spot(0, 1, -1.6); traces.cloud('smoke', ...at, 1, { wide: 0.25, size: 0.34, rise: 1.5, life: 1.8 }); if (set.burnt < 12 && random() < 0.5) traces.cloud('fire', ...at, 1, { wide: 0.2, size: 0.16, rise: 1.2, life: 0.5 }) } return }
    // A dented engine smokes, more after the second crash.
    if (r.dents && r.blades > 0.1 && set.throws > (r.dents > 1 ? 0.06 : 0.12)) { set.throws = 0; traces.cloud(r.dents > 1 ? 'smoke' : 'pale', ...r.spot(0.1, 1.2, -1.5), 1, { v: [-r.vx * 0.05, 0.3, -r.vz * 0.05], wide: 0.12, size: r.dents > 1 ? 0.24 : 0.16, rise: 0.8, life: 1.3 }) }
    const low = r.y - ground(r.x, r.z)
    if (r.blades > 0.5 && low < 0.2 && set.throws > 0.09) { set.throws = 0; if (random() < abs(r.speed) / 9 + 0.15) traces.cloud('dust', ...r.spot((random() - 0.5) * 1.2, 0.1, 1), 1, { v: [-r.vx * 0.1, 0.2, -r.vz * 0.1], wide: 0.25, size: 0.16, rise: 0.5, life: 0.9 }) }
    // Engine starting coughs a little smoke; in a tight turn the tips draw lines in the air.
    if (r.power > 0.05 && r.blades < 0.4 && set.throws > 0.1) { set.throws = 0; traces.cloud('smoke', ...r.spot(0.35, 0.85, -1.5), 1, { v: [0, 0.1, 0], wide: 0.05, size: 0.09, rise: 0.4, life: 0.8 }) }
    if (r.flying && abs(r.roll) > 0.75 && set.throws > 0.04) { set.throws = 0; for (const s of [-1, 1]) traces.add(0, 'pale', ...r.spot(s * 3.35, 2, -0.3), { size: 0.045, grow: 0.05, life: 1.1, drag: 1 }) }
  }
  // Something happened: a bump, a splash, a hard landing.
  event(traces, r, [name, x, y, z, hard]) {
    if (name === 'splash') { const top = pool(x, z); traces.spray('water', x, top, z, 60, 6, { size: 0.06, wide: 0.8, floor: top - 0.1 }); traces.cloud('water', x, top, z, 14, { wide: 0.9, size: 0.45, rise: 2, life: 1.1 }) }
    if (name === 'wreck') { traces.cloud('smoke', x, y, z, 14, { wide: 0.6, size: 0.4, rise: 2, life: 1.6 }); traces.cloud('fire', x, y, z, 6, { wide: 0.4, size: 0.3, rise: 1.8, life: 0.5 }); traces.spray([0.79, 0.23, 0.18], x, y, z, 22, 5, { kind: CLOD, size: 0.07, wide: 0.5, floor: y - 1 }) }
    if (name === 'crash' && r.kind === 'plane' && hard > 0.8) { traces.spray([0.79, 0.23, 0.18], x, y, z, 14, 4, { kind: CLOD, size: 0.06, wide: 0.4, floor: y - 1 }); traces.cloud('dust', x, y, z, 8, { wide: 0.8, size: 0.32, rise: 1, life: 1 }) }
    if (name === 'leaves') traces.spray('grass', x, y, z, floor(3 + hard * 6), 2.5, { kind: CLOD, size: 0.05, wide: 1.4, floor: y - 6 })
    if (name === 'crash') traces.spray([0.95, 0.85, 0.5], x, y, z, floor(5 + hard * 8), 2 + hard * 2, { size: 0.02, floor: y - 0.7 })
    if (name === 'land' || name === 'touch') traces.cloud(ground(x, z) > 26 ? 'snow' : 'dust', x, y - 0.5, z, floor(4 + hard * 7), { wide: 0.9, size: 0.2, rise: 0.8, life: 0.8 })
    if (name === 'fresh') traces.cloud('pale', x, y, z, 12, { wide: 1.2, size: 0.4, rise: 0.9, life: 0.9 })
  }
}
