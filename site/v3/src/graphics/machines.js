import { BufferAttribute, BufferGeometry, GLSL3, Group, InstancedMesh, Matrix3, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from '../../vendor/three.core.js'
import { rounded } from './globe.js'
import { Kit } from '../world/kit.js'
import { ground, pool, shore, snow } from '../world/terrain.js'
import { TYRE } from '../game/rides.js'
import { geometry, none, painted, shaped } from './built.js'
import { plain } from './plain.js'
import { STEPS, WRITTEN, joined } from './plainer.js'
import { CLOD } from './traces.js'
import { AERIAL, DICE, HINGE, NOD, aerial, backing, braking, dice, door, doorglass, dyed, glass, nod, pillars, soft, steering, truck, wheel, windows } from './truck.js'
import { FLAG, buggy, stopping, tyre } from './buggy.js'
import { FLAG as PENNANT, MOTOR, bars, boat, jet, motor, screen } from './boats.js'

// Everything one can ride in: the cars (drawn in truck.js and buggy.js), the boats (boats.js) and the red biplane, made
// from bricks and boards like the village. They are built looking along z with their left at x, then turned round to look the way a ride does.
const { sin, cos, abs, min, max, hypot, random, floor, sqrt, PI, atan2 } = Math

const made = (draw, turn = 180) => { const kit = new Kit(); kit.within(0, 0, 0, turn, () => draw(kit)); return geometry(kit) }

// ---- The plane --------------------------------------------------------------------
let RED = 'dirty c93a2e'                 // the coat; every plane has its own
const CREAM = 'f8e8c4', WOOD = 'grain b9793f', WIRE = '3b3540', STEEL = 'metal b9b6b4', BRASS = 'metal d9b45a', PIPE = 'metal 8c6a58', HIDE = 'cloth 7a4a2c'
let SEAM = 'dirty a42f25', NUMBER = 1    // the coat where it is sewn and folded, and what is painted on the side
// How thick the body is so many metres from its tail.
const HULL = [[0.05, 0], [0.12, 0.15], [0.24, 1], [0.38, 2], [0.45, 2.9], [0.46, 3.8]]
const stout = l => { const i = max(1, HULL.findIndex(q => q[1] >= l)), [a, u] = HULL[i - 1], [b, w] = HULL[i]; return a + (b - a) * (l - u) / (w - u) }
// Digits of seven strokes: top, top right, bottom right, bottom, bottom left, top left, middle.
const DIGITS = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000', '1111111', '1111011']
function digit(k, n, w, h, z, colour) {
  const t = 0.024, u = w / 2, m = h / 2
  ;[[-u, m, u, m], [u, m, u, 0], [u, 0, u, -m], [-u, -m, u, -m], [-u, -m, -u, 0], [-u, 0, -u, m], [-u, 0, u, 0]].forEach(([a, b, c, d], i) => {
    if (DIGITS[n][i] === '1') k.board([[min(a, c) - t, min(b, d) - t], [max(a, c) + t, min(b, d) - t], [max(a, c) + t, max(b, d) + t], [min(a, c) - t, max(b, d) + t]], -0.03, z, colour)
  })
}
const wing = (chord, thick) => [[0.5, 0], [0.42, 0.55], [0.22, 0.95], [-0.05, 0.9], [-0.5, 0.08], [-0.5, -0.05], [0.1, -0.12], [0.45, -0.1]].map(([a, b]) => [a * chord, b * thick])
// A wing from x0 to x1: its outline is cut from a board, and the board lies across.
export function plane(k) {
  const span = (x0, x1, y, z, chord, colour, thick = 0.085) => k.within(0, y, z, 90, () => k.board(wing(chord, thick).map(([a, b]) => [-a, b]).reverse(), x0, x1, colour))
  // The body is turned on a lathe and lies down; its nose is short and round.
  k.within(0, 0.95, -2.75, 0, () => {
    k.lathe(0, 0, 0, HULL, RED, { sides: 20, smooth: true })
    // Cloth over ribs: each one shows.
    for (const l of [0.55, 0.95, 1.95, 2.35, 3.35]) k.lathe(0, 0, 0, [[stout(l - 0.03) - 0.002, l - 0.03], [stout(l) + 0.007, l - 0.012], [stout(l) + 0.007, l + 0.012], [stout(l + 0.03) - 0.002, l + 0.03]], SEAM, { sides: 20 })
    k.lathe(0, 0, 0, [[0.465, 3.78], [0.465, 3.9]], CREAM, { sides: 20 })
    k.lathe(0, 0, 0, [[0.46, 3.9], [0.455, 4.35], [0.40, 4.55], [0.26, 4.66], [0.1, 4.68]], 'metal d9b45a', { sides: 20, smooth: true })
    for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI + 0.2; k.drum(0.3 * sin(a), 4.5, 0.3 * cos(a), 0.075, 0.16, '4a4550', { sides: 8 }) }
    // The engine: a ring round the opening, fins and a rod for each cylinder, bolts, and the housing of the shaft.
    k.lathe(0, 0, 0, [[0.395, 4.53], [0.425, 4.555], [0.41, 4.60], [0.355, 4.625], [0.335, 4.60]], STEEL, { sides: 20, smooth: true })
    k.lathe(0, 0, 0, [[0.462, 4.02], [0.470, 4.03], [0.470, 4.07], [0.462, 4.08]], STEEL, { sides: 20 })
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * 2 * PI + 0.2, x = sin(a), z = cos(a)
      for (const y of [4.665, 4.685]) k.drum(0.3 * x, y, 0.3 * z, 0.058, 0.010, STEEL, { sides: 8, bevel: 0 })
      k.bar([0.09 * x, 4.70, 0.09 * z], [0.29 * x, 4.67, 0.29 * z], 0.012, BRASS, 5)
    }
    k.drum(0, 4.6, 0, 0.115, 0.115, STEEL, { sides: 14 })
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * 2 * PI; k.ball(0.462 * sin(a), 4.2, 0.462 * cos(a), 0.013, STEEL, { sides: 6 }) }
    // Slits that let the heat out.
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = s * (0.75 + i * 0.17); k.within(0.452 * sin(a), 4.28, 0.452 * cos(a), a * 180 / PI, () => k.box(0, 0, 0, 0.022, 0.16, 0.022, WIRE, { bevel: 0.006 })) }
  }, { tip: 90 })
  // Two holes to sit in, each with a rim of leather and a little windscreen.
  for (const [z, y] of [[0.42, 1.395], [-0.62, 1.352]]) {
    k.within(0, y, z, 0, () => {
      k.lathe(0, 0, 0, [[0, 0.02], [0.245, 0.02]], '2a2430', { sides: 18, flat: 1.25 })
      k.lathe(0, -0.05, 0, [[0.235, 0.05], [0.25, 0.085], [0.285, 0.085], [0.30, 0]], 'cloth 7a4a2c', { sides: 18, flat: 1.25, smooth: true })
    }, { tip: z > 0 ? 0 : -5 })
    for (const s of [-1, 1]) k.bar([s * 0.2, y + 0.02, z + 0.33], [s * 0.15, y + 0.17, z + 0.285], 0.007, WIRE, 5)
    k.bar([-0.15, y + 0.17, z + 0.285], [0.15, y + 0.17, z + 0.285], 0.007, WIRE, 5)
    // What the pilot looks at: a board with three dials, two switches and a belt over the rim.
    k.within(0, y + 0.015, z + 0.262, 180, () => {
      k.box(0, 0, 0, 0.34, 0.115, 0.03, WOOD, { bevel: 0.008 })
      for (const [x, c] of [[-0.105, 'f8e8c4'], [0, 'e9f0e6'], [0.105, 'f8e8c4']]) k.within(x, 0.066, 0.012, 0, () => {
        k.drum(0, 0, 0, 0.044, 0.012, BRASS, { sides: 14, bevel: 0 }); k.drum(0, 0.012, 0, 0.036, 0.003, c, { sides: 14, bevel: 0 })
        k.within(0, 0.0155, 0, x * 500 + 30, () => k.box(0, 0, -0.012, 0.006, 0.003, 0.03, 'c93a2e', { bevel: 0 }))
      }, { tip: 90 })
      for (const x of [-0.052, 0.052]) k.bar([x, 0.028, 0.012], [x, 0.036, 0.03], 0.005, STEEL, 5)
    }, { tip: -8 })
    for (const s of [-1, 1]) { k.bar([s * 0.27, y + 0.02, z - 0.10], [s * 0.315, y - 0.10, z - 0.12], 0.016, 'cloth d8c08a', 5); k.ball(s * 0.2, y + 0.03, z + 0.33, 0.016, BRASS, { sides: 6 }) }
  }
  // Behind the rear seat the back runs on to the tail, with a cushion for the head.
  k.within(0, 0, 0, -90, () => k.board([[-0.97, 1.2], [-0.97, 1.47], [-1.03, 1.50], [-1.12, 1.49], [-2.0, 1.20], [-2.0, 1.1]].reverse(), -0.055, 0.055, RED))
  k.box(0, 1.385, -0.955, 0.15, 0.1, 0.05, HIDE, { bevel: 0.016 })
  // The cap of the tank, with its little gauge.
  k.drum(0, 1.395, 0.98, 0.055, 0.035, BRASS, { sides: 12 }); k.bar([0, 1.42, 0.98], [0, 1.49, 0.98], 0.006, STEEL, 5); k.ball(0, 1.495, 0.98, 0.012, 'c93a2e', { sides: 6 })
  for (const s of [-1, 1]) {
    // A line along the side, a number, the pipe that carries the smoke past the seats, a stirrup to climb in.
    const line = [[0.45, 0.09], [0.95, 0.10], [1.95, 0.06], [2.9, 0.04], [3.76, 0.04]].map(([l, up]) => [s * sqrt(stout(l) ** 2 - up * up), 0.95 + up, l - 2.75])
    for (let i = 0; i + 1 < line.length; i++) k.bar(line[i], line[i + 1], 0.013, CREAM, 6)
    k.within(s * 0.405, 0.86, -0.66, s * 90, () => digit(k, NUMBER, 0.085, 0.17, 0.02, CREAM))
    k.bar([s * 0.36, 0.66, 1.36], [s * 0.45, 0.65, 1.18], 0.034, PIPE, 8); k.bar([s * 0.45, 0.65, 1.19], [s * 0.455, 0.63, 0.02], 0.036, PIPE, 8); k.bar([s * 0.455, 0.63, 0.03], [s * 0.50, 0.60, -0.12], 0.030, PIPE, 8)
    k.bar([s * 0.499, 0.601, -0.115], [s * 0.503, 0.598, -0.128], 0.022, '1f1b22', 8)
    for (const z of [0.95, 0.25]) k.bar([s * 0.452, 0.645, z - 0.012], [s * 0.452, 0.645, z + 0.012], 0.045, STEEL, 8)
    for (const z of [-0.36, -0.50]) k.bar([s * 0.26, 0.62, z], [s * 0.34, 0.44, z], 0.010, WIRE, 5)
    k.box(s * 0.345, 0.428, -0.43, 0.06, 0.018, 0.18, STEEL, { bevel: 0.005 })
  }
  // Wings, struts and wires.
  span(-3.3, 3.3, 1.98, 0.55, 1.05, RED); span(-2.8, -0.3, 0.72, 0.35, 0.95, RED); span(0.3, 2.8, 0.72, 0.35, 0.95, RED)
  // The ribs under the cloth of the wings, and mats to step on.
  for (const x of [0, 0.36, 0.72, 1.08, 1.44, 1.78, 2.44, 2.72, 3.0]) for (const s of x ? [-1, 1] : [1]) {
    span(s * x - 0.011, s * x + 0.011, 1.98, 0.55, 1.056, SEAM, 0.112)
    if (x > 0.3 && x < 2.6) span(s * x + s * 0.32 - 0.011, s * x + s * 0.32 + 0.011, 0.72, 0.35, 0.956, SEAM, 0.112)
  }
  for (const s of [-1, 1]) {
    span(s > 0 ? 0.36 : -0.64, s > 0 ? 0.64 : -0.36, 0.732, 0.30, 0.62, 'cloth 4a3b34', 0.100)
    // Shoes of the struts, wires crossing between them, a lamp at each tip: red on the left, green on the right.
    for (const z of [0.85, 0.2]) { k.drum(s * 2.35, 0.765, z - 0.12, 0.05, 0.04, STEEL, { sides: 10, top: 0.034 }); k.drum(s * 2.45, 1.935, z, 0.034, 0.04, STEEL, { sides: 10, top: 0.05 }) }
    k.bar([s * 2.36, 0.82, 0.72], [s * 2.44, 1.94, 0.22], 0.006, WIRE, 4); k.bar([s * 2.36, 0.82, 0.10], [s * 2.44, 1.94, 0.83], 0.006, WIRE, 4)
    k.bar([s * 0.45, 1.96, 0.84], [s * 2.35, 0.80, 0.74], 0.006, WIRE, 4)
    k.ball(s * 3.43, 2.0, 0.72, 0.036, s > 0 ? 'glow ff5a4a' : 'glow 6fe07a', { sides: 10 })
    // Wires that hold the tail.
    k.bar([s * 0.02, 1.52, -2.42], [s * 0.92, 1.045, -2.34], 0.005, WIRE, 4); k.bar([s * 0.08, 0.86, -2.36], [s * 0.92, 1.015, -2.34], 0.005, WIRE, 4)
    for (const x of [0.4, 0.72, 1.04]) span(s * x - 0.009, s * x + 0.009, 1.02, -2.32, 0.504, SEAM, 0.074)
    // Rubber cords on the axle, and a hub on the wheel.
    k.bar([s * 0.46, 0.27, 0.95], [s * 0.53, 0.27, 0.95], 0.04, 'cloth d8c08a', 8)
  }
  // It tells how fast the air goes by.
  k.bar([-2.1, 1.95, 1.0], [-2.1, 1.95, 1.28], 0.011, STEEL, 6); k.bar([-2.1, 1.99, 1.02], [-2.1, 1.95, 1.02], 0.009, STEEL, 5)
  for (const s of [-1, 1]) {
    span(s > 0 ? 3.28 : -3.42, s > 0 ? 3.42 : -3.28, 1.985, 0.55, 0.86, CREAM, 0.075); span(s > 0 ? 2.78 : -2.92, s > 0 ? 2.92 : -2.78, 0.725, 0.35, 0.78, CREAM, 0.075)
    span(s > 0 ? 1.95 : -2.2, s > 0 ? 2.2 : -1.95, 1.982, 0.55, 1.07, CREAM, 0.09)
    for (const z of [0.85, 0.2]) { k.bar([s * 2.35, 0.75, z - 0.12], [s * 2.45, 2, z], 0.028, WOOD, 6); k.bar([s * 0.3, 1.27, z - 0.06], [s * 0.45, 2, z], 0.022, WOOD, 6) }
    k.bar([s * 0.45, 1.98, 0.5], [s * 2.36, 0.77, 0.4], 0.006, WIRE, 4); k.bar([s * 0.4, 0.80, 0.42], [s * 2.44, 1.98, 0.52], 0.006, WIRE, 4)
    // Legs with wheels.
    for (const z of [1.22, 0.7]) k.bar([s * 0.28, 0.6, z], [s * 0.6, 0.27, 0.95], 0.026, WIRE, 6)
    k.within(s * 0.62, 0.26, 0.95, 0, () => { k.lathe(0, 0, 0, [[0, -0.06], [0.2, -0.06], [0.26, -0.03], [0.26, 0.03], [0.2, 0.06], [0, 0.06]], '2c2a31', { sides: 16 }); k.drum(0, s * 0.055 - 0.01, 0, 0.15, 0.02, CREAM, { sides: 16 }); k.drum(0, s * 0.067 - 0.008, 0, 0.085, 0.016, RED, { sides: 14 }); k.drum(0, s * 0.082 - 0.012, 0, 0.035, 0.024, STEEL, { sides: 8 }) }, { roll: 90 })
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
  k.within(0, 0, 0, -90, () => { k.board([[-2.05, 1.08], [-2.35, 1.55], [-2.55, 1.66], [-2.62, 1.66], [-2.62, 1.0]].reverse(), -0.022, 0.022, CREAM); k.board([[-2.195, 1.30], [-2.262, 1.41], [-2.615, 1.41], [-2.615, 1.30]].reverse(), -0.026, 0.026, RED) })
  k.bar([0, 0.86, -2.5], [0, 0.60, -2.72], 0.02, WIRE, 6)
  k.within(0, 0.60, -2.74, 0, () => k.drum(0, -0.02, 0, 0.075, 0.04, '2c2a31', { sides: 12 }), { roll: 90 })
}
const tint = r => [0, 2, 4].map(i => parseInt((r.coat || 'c93a2e').slice(i, i + 2), 16) / 255)
export const flown = (coat, draw, number = 1) => k => { const was = RED; RED = 'dirty ' + coat; SEAM = 'dirty ' + [0, 2, 4].map(i => Math.round(parseInt(coat.slice(i, i + 2), 16) * 0.8).toString(16).padStart(2, '0')).join(''); NUMBER = number; draw(k); RED = was }
// The glass before both seats.
const panes = k => { for (const [z, y] of [[0.42, 1.395], [-0.62, 1.352]]) k.face([-0.2, y + 0.03, z + 0.33], [0.2, y + 0.03, z + 0.33], [0.15, y + 0.17, z + 0.285], [-0.15, y + 0.17, z + 0.285], 'ffffff') }
export const rudder = k => k.within(0, 0, 0, -90, () => { k.board([[0, 0.05], [0, 0.72], [-0.16, 0.74], [-0.3, 0.6], [-0.32, 0.2], [-0.2, 0.05]].reverse(), -0.02, 0.02, RED); k.board([[-0.004, 0.30], [-0.004, 0.42], [-0.300, 0.42], [-0.306, 0.30]].reverse(), -0.024, 0.024, CREAM); for (const y of [0.16, 0.56]) k.board([[0.05, y], [0.05, y + 0.03], [-0.07, y + 0.022], [-0.07, y + 0.008]].reverse(), -0.028, 0.028, STEEL) })
// What moves: cream cloth with its ribs, hinges and the horn that a wire pulls.
const hinged = (w, d, ribs) => k => {
  k.box(0, -0.018, -d / 2, w, 0.036, d, CREAM)
  for (let i = 0; i < ribs; i++) k.box((i + 0.5 - ribs / 2) * w / ribs, -0.021, -d / 2 - 0.01, 0.016, 0.042, d - 0.03, 'e2cc9c', { bevel: 0.004 })
  for (const s of [-1, 1]) { k.box(s * w * 0.36, -0.024, 0, 0.05, 0.048, 0.07, STEEL, { bevel: 0.006 }); k.bar([s * w * 0.2, -0.09, -0.04], [s * w * 0.2, 0.09, -0.04], 0.008, STEEL, 5) }
}
export const flap = hinged(2.3, 0.26, 7), aileron = hinged(1.2, 0.22, 4)
export function propeller(k) {
  k.within(0, 0, 0, 0, () => k.lathe(0, 0, 0, [[0.13, -0.05], [0.12, 0.06], [0.07, 0.17], [0, 0.21]], CREAM, { sides: 14, smooth: true }), { tip: 90 })
  k.within(0, 0, 0, 0, () => { k.drum(0, -0.055, 0, 0.142, 0.035, 'metal d9b45a', { sides: 14 }); for (let i = 0; i < 6; i++) k.ball(0.115 * sin(i / 3 * PI + 0.5), 0.065, 0.115 * cos(i / 3 * PI + 0.5), 0.011, STEEL, { sides: 6 }) }, { tip: 90 })
  for (const s of [0, 180]) k.within(0, 0, 0.02, 0, () => { k.board([[-0.045, 0.05], [0.045, 0.05], [0.085, 0.35], [0.075, 0.72], [0.03, 0.86], [-0.03, 0.86], [-0.075, 0.72], [-0.07, 0.35]], -0.014, 0.014, WOOD); k.board([[-0.012, 0.16], [0.012, 0.16], [0.02, 0.70], [-0.02, 0.70]], -0.0165, 0.0165, 'grain 8f5426'); k.board([[-0.066, 0.74], [0.066, 0.74], [0.03, 0.865], [-0.03, 0.865]], -0.016, 0.016, 'f2b632') }, { roll: s })
}

const panel = k => { windows(k); doorglass(1)(k); doorglass(-1)(k) }

// The soft shadow underneath; every corner of its net lies on the ground.
const shadeVert = 'in vec2 how;out vec2 at;flat out vec2 as;void main(){at=uv;as=how;vec4 p=viewMatrix*vec4(position,1.);p.xyz*=.985;gl_Position=projectionMatrix*p;}'
const shadeFrag = `in vec2 at;flat in vec2 as;out vec4 color;void main(){vec2 q=abs(at);float d=mix(length(at),max(q.x,q.y)*.7+.3*length(at),as.y);color=vec4(.13,.10,.18,as.x*(1.-smoothstep(.45,1.,d)));}`
const NET = 8, CORNERS = (NET + 1) ** 2, FAR = 700                 // so many metres away it is a dot
const blurFrag = `uniform float weight;in vec2 at;out vec4 color;void main(){float r=length(at);color=vec4(mix(vec3(.80,.62,.40),vec3(.98,.80,.3),smoothstep(.86,.9,r)),weight*(1.-smoothstep(.95,1.,r))*smoothstep(.1,.25,r));}`
const blurVert = `uniform vec3 eye;${rounded}out vec2 at;void main(){at=position.xy;gl_Position=seen(rounded((modelMatrix*vec4(position*.87,1.)).xyz));}`
// What one sees of a propeller that runs.
export const blurred = ({ uniforms: { eye, ball } }) => new ShaderMaterial({ glslVersion: GLSL3, vertexShader: blurVert, fragmentShader: blurFrag, ...soft, uniforms: { eye, ball, weight: { value: 0 } } })

// What is below a ride at a place: the ground, the water, or a floor that would carry it.
const below = (r, x, z) => max(r.carries(x, z, r.y, 0.5), shore(x, z, r.y) < 1 ? pool(x, z, r.y) : -99)

// The shadows of all of them, one mesh: every ride has its own net of corners in it, and only those in sight are drawn.
export class Shades {
  constructor(most) {
    const g = new BufferGeometry(), add = (name, size) => { const a = new BufferAttribute(new Float32Array(most * CORNERS * size), size); g.setAttribute(name, a); return a }
    this.at = add('position', 3); this.how = add('how', 2)
    const uv = add('uv', 2), net = this.net = []
    for (let i = 0; i < uv.count; i++) { const k = i % CORNERS; uv.setXY(i, k % (NET + 1) / NET * 2 - 1, floor(k / (NET + 1)) / NET * 2 - 1) }
    for (let v = 0; v < NET; v++) for (let u = 0; u < NET; u++) { const a = v * (NET + 1) + u, b = a + NET + 1; net.push(a, b, a + 1, b, b + 1, a + 1) }
    g.setIndex(new BufferAttribute(new Uint16Array(most * net.length), 1)); g.setDrawRange(0, 0)
    this.mesh = new Mesh(g, new ShaderMaterial({ glslVersion: GLSL3, vertexShader: shadeVert, fragmentShader: shadeFrag, ...soft }))
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.shown = ''
  }
  // How dark the one with this number is, and how square.
  tone(n, weight, square) {
    const { array } = this.how, at = n * CORNERS * 2
    if (abs(array[at] - weight) < 0.002 && array[at + 1] === square) return
    for (let i = 0; i < CORNERS; i++) { array[at + i * 2] = weight; array[at + i * 2 + 1] = square }
    this.sends(this.how, n)
  }
  // The one with this number, `w` and `l` metres each way from where `r` is: it lies on the ground, or on the water.
  lay(n, r, w, l, below) {
    const s = sin(r.yaw), c = cos(r.yaw)
    for (let i = 0; i < CORNERS; i++) {
      const a = (i % (NET + 1) / NET * 2 - 1) * w, b = (floor(i / (NET + 1)) / NET * 2 - 1) * l, x = r.x + a * c - b * s, z = r.z + a * s + b * c
      this.at.setXYZ(n * CORNERS + i, x, below(r, x, z) + 0.03, z)
    }
    this.sends(this.at, n)
  }
  sends(a, n) { a.addUpdateRange(n * CORNERS * a.itemSize, CORNERS * a.itemSize); a.needsUpdate = true }
  shows(list) {
    const key = list.join(), { index } = this.mesh.geometry
    if (key === this.shown) return
    this.shown = key
    list.forEach((n, i) => this.net.forEach((v, k) => { index.array[i * this.net.length + k] = n * CORNERS + v }))
    index.needsUpdate = true; this.mesh.geometry.setDrawRange(0, list.length * this.net.length); this.mesh.visible = list.length > 0
  }
}

// The glass of all that look alike, one mesh: windscreens, and trucks with their doors shut.
class Panes {
  constructor(g, clear, most) {
    this.mesh = new InstancedMesh(g, clear, most); this.mesh.renderOrder = 9; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false; this.many = this.mesh.count = 0; this.moved = false
  }
  add({ elements }) {
    const { array } = this.mesh.instanceMatrix, at = this.many++ * 16
    for (let i = 0; i < 16; i++) { const was = array[at + i]; array[at + i] = elements[i]; if (array[at + i] !== was) this.moved = true }
  }
  sends() {
    const { mesh } = this
    if (this.moved || mesh.count !== this.many) { mesh.count = this.many; mesh.instanceMatrix.needsUpdate = true; if (this.many) mesh.computeBoundingSphere() }
    mesh.visible = this.many > 0; this.many = 0; this.moved = false
  }
}

// Several parts of a machine in one shape, the way they stand.
const WHOLE = STEPS[1][0] + 8
function fused(all) {
  const at = new Vector3(), way = new Matrix3()
  const lists = all.map(({ lists: { position, normal, tint, look, index }, matrix }) => {
    const p = position.slice(), n = normal.slice(); way.setFromMatrix4(matrix)
    for (let i = 0; i < p.length; i += 3) { at.fromArray(p, i).applyMatrix4(matrix).toArray(p, i); at.fromArray(n, i).applyMatrix3(way).toArray(n, i) }
    return { position: p, normal: n, tint, look, index }
  })
  return joined(lists)
}
// How a wheel presses into the ground, and what it throws up; `r` is what rolls there. The karts of a race do the same, see rally.js.
export function tread(traces, what, x, z, r, hard, long = 0.2) {
  traces.mark(1, x, z, hypot(r.vx, r.vz) > 0.5 ? atan2(r.vx, -r.vz) : r.yaw, 0.13, long, hard ? 0.5 : what === 'grass' ? 0.42 + 0.4 * min(1, r.slip + (r.drift ?? 0) * 0.2) : what === 'snow' ? 0.85 : 0.5, null, 0, r.y)
}
export function flings(traces, what, x, y, z, r, s, c, hard, drift) {
  const back = r.slip > 0.1 ? 2.5 + 3 * r.slip : abs(r.speed) * 0.12, way = r.gas < 0 ? 1 : -1, side = (random() - 0.5) * 1.6 + (r.drift > 1 ? 0.6 : 0), v = [way * s * back + c * side + r.vx * 0.3, 1.2 + random() * (0.6 + back * 0.6), -way * c * back + s * side + r.vz * 0.3]
  const fast = r.slip > 0.25 || drift > 0.3 || abs(r.speed) > 7
  if (!fast && random() < 0.7) return
  if (what === 'water') traces.spray('water', x, pool(x, z, y), z, 2, 1.5 + abs(r.speed) * 0.25, { v: [r.vx * 0.4, 0.6, r.vz * 0.4], size: 0.035, floor: pool(x, z, y) - 0.05 })
  else if (what === 'snow') traces.cloud('snow', x, y, z, 1, { v, wide: 0.12, size: 0.16, rise: 0.8, life: 0.9 })
  else if (hard) { if (r.slip > 0.4 || drift > 0.5) traces.cloud('pale', x, y, z, 1, { v: [v[0] * 0.2, 0.3, v[2] * 0.2], wide: 0.1, size: 0.16, rise: 0.5, life: 0.9 }) }
  else {
    const soil = what === 'sand' ? 'sand' : what === 'grass' && random() < 0.45 ? 'grass' : 'mud'
    traces.add(CLOD, soil, x + (random() - 0.5) * 0.2, y + 0.06, z + (random() - 0.5) * 0.2, { v: [v[0], v[1] * 1.25, v[2]], size: 0.02 + 0.035 * random(), life: 1.1, pull: -9.8, drag: 0.2, floor: y - 0.15 })
    if (random() < 0.3) traces.cloud(what === 'sand' ? 'sand' : 'dust', x, y, z, 1, { v: [v[0] * 0.25, 0.4, v[2] * 0.25], wide: 0.12, size: 0.15, rise: 0.5, life: 0.9 })
  }
}
export class Machines {
  constructor(valley, signs, rides) {
    this.rides = rides; this.valley = valley; this.close = valley.quality.close ** 2
    // The same thing twice is drawn once.
    const drawn = new Map(), of = (draw, turn = 180, key = draw) => { if (!drawn.has(key)) drawn.set(key, made(draw, turn)); return drawn.get(key) }
    this.wholes = new Map(); this.stills = new Map(); this.frame = this.made = 0
    this.shades = new Shades(rides.list.length); valley.scene.add(this.shades.mesh); valley.lowly.push(this.shades.mesh)
    const clear = glass(valley.uniforms), lots = [['truck', panel], ['boat', screen], ['plane', panes]]
    this.panes = Object.fromEntries(lots.map(([kind, draw]) => { const p = new Panes(of(draw), clear, rides.list.filter(r => r.kind === kind || r.family === kind && kind === 'plane').length); valley.scene.add(p.mesh); valley.lowly.push(p.mesh); return [kind, p] }))
    this.builds = ride => {
      const same = this.same(ride), once = (name, draw) => of(draw, 180, same + name)
      const body = new Group(), own = { ...none(), stands: { value: body.matrixWorld }, size: { value: [ride.half * 0.8, ride.long * 0.8] } }, skin = painted(valley, signs, own, true), parts = [], add = (g, parent = body) => { const m = new Mesh(g, skin); parent.add(m); parts.push(m); return m }
      body.matrixAutoUpdate = true
      valley.scene.add(body)
      const set = { ride, own, body, parts, marks: 0, throws: 0, turn: 0 }, [x, y, z] = ride.seats[0]
      const loose = list => list.map(([draw, [x, y, z], pull, rub, far]) => { const m = add(of(draw)); m.position.set(-x, y, -z); return { m, pull, rub, far, a: 0, b: 0, va: 0, vb: 0 } })
      if (ride.family === 'car') {
        const steel = ride.kind === 'truck', dye = draw => steel && ride.coat ? dyed(ride.coat, draw) : draw
        add(once('body', steel ? dye(truck) : buggy(ride.coat, ride.board)))
        set.wheels = ride.make.wheels.map(() => { const m = add(of(steel ? wheel : tyre)); m.rotation.order = 'YXZ'; return m })
        set.helm = add(of(steering, 0)); set.helm.position.set(x, y + 0.44, z - 0.285)
        set.brakes = add(of(steel ? braking : stopping))
        valley.heavy.push(ride)
        // Loose things: they swing after every bump. Each is where it hangs, and how it moves.
        if (steel) {
          set.doors = [1, -1].map(s => add(once('door' + s, dye(door(s))))); set.ajar = [0, 0]
          add(of(pillars))
          const see = (draw, parent) => { const m = new Mesh(once(parent === body ? 'glass' : 'glass' + set.doors.indexOf(parent), draw), clear); m.renderOrder = 9; parent.add(m); valley.lowly.push(m) }
          see(windows, body); set.doors.forEach((d, i) => see(doorglass(i ? -1 : 1), d))
          set.clear = [body.children.at(-1), ...set.doors.map(d => d.children[0])]
          set.backs = add(of(backing))
          set.loose = loose([[nod, NOD, 330, 5, 0.5], [dice, DICE, 60, 1.6, 1], [aerial, AERIAL, 150, 2.2, 0.35]])
        } else set.loose = loose([[aerial, FLAG, 150, 2.2, 0.5]])
      } else if (ride.kind === 'jet') {
        add(once('body', jet(ride.coat)))
        const [y, z] = ride.make.bars.at
        set.bars = add(of(bars)); set.bars.position.set(0, y, z); set.loose = []
      } else if (ride.family === 'boat') {
        add(once('body', boat(ride.coat)))
        set.helm = add(of(steering, 0)); set.helm.position.set(x, y + 0.44, z - 0.285)
        set.motor = add(once('motor', motor(ride.coat))); set.motor.position.set(-MOTOR[0], MOTOR[1], -MOTOR[2])
        set.loose = loose([[aerial, PENNANT, 150, 2.2, 0.4]])
      } else {
        add(once('body', flown(ride.coat, plane, rides.list.filter(r => r.family === 'plane').findIndex(r => r.coat === ride.coat) + 1)))
        set.blade = add(of(propeller)); set.blade.position.set(0, 0.95, -1.97)
        set.blur = new Mesh(new PlaneGeometry(2, 2), blurred(valley))
        set.blur.position.set(0, 0.95, -1.99); set.blur.renderOrder = 11; body.add(set.blur)
        set.rudder = add(once('rudder', flown(ride.coat, rudder))); set.rudder.position.set(0, 0.95, 2.62)
        set.lift = add(of(flap)); set.lift.position.set(0, 1.03, 2.55)
        set.lean = [-1, 1].map(s => { const m = add(of(aileron)); m.position.set(s * 2.62, 1.985, -0.04); return m })
      }
      return set
    }
    // One that is nowhere to be seen is drawn when it is first brought out.
    this.sets = []; this.of = new Map()
    this.comes()
  }
  comes() { for (const r of this.rides.list) if (!r.away && !this.of.has(r)) { const set = this.builds(r); set.n = this.sets.length; this.of.set(r, set); this.sets.push(set) } }
  same({ kind, coat = '', board = '' }) { return kind + coat + board }
  update(dt, traces, clock) {
    const { eye, cab, cabs } = this.valley.uniforms
    let roofed = null, least = 80
    const shades = []
    this.comes(); this.frame++
    for (const set of this.sets) {
      const { ride: r, body, own } = set, away = hypot(r.x - eye.value.x, r.z - eye.value.z)
      if (r.away) { body.visible = false; continue }
      body.position.set(r.x, r.y, r.z); body.quaternion.copy(r.turn)
      body.visible = away < min(r.family === 'plane' ? FAR : FAR * this.close, this.valley.haze.reach(r.y))
      // Their full shapes lie pressed together while nobody is near, see stowed.js.
      const { plainer } = this.valley, { stowed } = plainer, there = m => stowed.ready(m.geometry)
      // Asked before any of them is made plainer: from then on it is not the full shape that hangs there.
      set.full ??= set.parts.map(m => stowed.keep(m.geometry, { stays: !plainer.on }))
      // Parked, with nobody in it, nothing on it moves: then it is one shape and one call however near, and its parts are
      // only fetched for whoever could get in. Far off nobody sees a wheel turn: there phones always draw one shape.
      const still = body.visible && this.rests(set), far = away > WHOLE - (set.one && set.one === set.whole ? 3 : 0)
      if (still && !set.still) this.stands(set)
      const parked = still && !!set.still && there(set.still)
      if (body.visible && (!plainer.on || away < (parked ? 6 : STEPS[0][0]) + this.valley.ahead)) for (const g of set.full) stowed.ready(g)
      const one = !body.visible ? null : parked ? set.still : set.whole && (far || !set.parts.every(there)) ? set.whole : null
      if (body.visible && !(one ? one === set.still || !set.blade || there(set.blade) : set.parts.every(there))) body.visible = false
      if (set.one !== one) {
        set.one = one
        for (const m of [set.whole, set.still]) if (m) m.visible = m === one
        for (const m of set.parts) m.layers.mask = one && (m !== set.blade || one === set.still) ? 0 : 1
        if (set.clear) for (const m of set.clear) m.layers.mask = one ? 0 : 1      // its doors are shut then
      }
      if (body.visible) if (parked) plainer.suit(set.still, away); else for (const m of set.parts) if (!one || !far || m === set.blade) plainer.suit(m, away)
      own.mud.value = r.mud ?? [0, 0.56, 0.67, 0.78][r.dents]
      if (r.cab && away < least) { least = away; roofed = body }
      const under = below(r, r.x, r.z), high = max(0, r.y - under), plane = r.family === 'plane', [w, l] = plane ? [2.4, 2.1] : [r.half * 1.28, r.long * 1.155]
      if (away < 260) { shades.push(set.n); this.lay(set, w * (1 + high * 0.02), l * (1 + high * 0.02)); this.shades.tone(set.n, (plane ? 0.42 : 0.62) / (1 + high * 0.05), plane ? 0 : 1) }
      if (plane) this.plane(set, dt, traces, clock); else if (r.family === 'boat') this.boat(set, dt, traces, clock); else this.car(set, dt, traces)
      body.updateMatrixWorld(true)            // the valley's scene leaves this to whoever moves
      if (body.visible && (!set.clear || set.one)) this.panes[r.family === 'plane' ? 'plane' : r.kind]?.add(body.matrixWorld)
      if (set.whole === undefined) { set.whole = plainer.on ? this.plain(set) : null; if (set.whole) { set.whole.visible = false; body.add(set.whole) } }
    }
    this.shades.shows(shades); for (const p of Object.values(this.panes)) p.sends()
    // Nothing that grows shows inside a roofed car. There is one such room at a time: the nearest.
    cabs.value = roofed ? 1 : 0
    if (roofed) cab.value.copy(roofed.matrixWorld).invert()
    this.tramples(traces)
  }
  // Blades fly from whatever was just driven over.
  tramples(traces) {
    for (const [x, y, z] of this.valley.crushed.splice(0)) traces.spray('grass', x, y + 0.25, z, 3, 1.6, { v: [0, 0.8, 0], kind: CLOD, size: 0.035, wide: 0.25, floor: y })
  }
  // Out of the way, while a race goes through where they stand.
  hides(traces) {
    this.tramples(traces)
    for (const { body } of this.sets) body.visible = false
    this.shades.shows([]); this.valley.uniforms.cabs.value = 0
    for (const p of Object.values(this.panes)) { p.many = 0; p.sends() }
  }
  // Whether it stands there the way it was left, with nothing about it that could move.
  rests({ ride: r, turn, loose, ajar }) {
    return r.who.every(w => w === null) && !r.dents && !r.wreck && !r.flying && r.lit !== 1 && abs(r.vx) + abs(r.vz) < 0.05 && !(abs(r.wheel ?? 0) > 0.02) && !(r.blades > 0) && abs(sin(turn)) < 0.01 &&
      !r.sag?.some(v => abs(v) > 0.05) && !r.flaps?.some(v => abs(v) > 0.02) && !ajar?.some(v => v > 0.01) && !loose?.some(q => abs(q.a) + abs(q.b) > 0.01)
  }
  // Those that look the same share a shape, one is made at a time. What it shares with others may lie pressed already, and then takes a moment.
  fuses(all, set, parts, shape) {
    const same = this.same(set.ride)
    if (!all.has(same)) {
      const { stowed } = this.valley.plainer, some = set.parts.map((m, i) => [m, set.full[i]]).filter(([m]) => parts(m) && m.visible), got = []
      let left = some.length
      all.set(same, null)
      some.forEach(([m, g], i) => {
        const matrix = m.matrix.clone()
        stowed.lists(g, (lists, own) => {
          got[i] = { matrix, lists: own ? lists : Object.fromEntries(Object.entries(lists).map(([k, l]) => [k, l.slice()])) }
          if (!--left) all.set(same, shaped(shape(fused(got))))
        })
      })
    }
    return all.get(same)
  }
  plain(set) {
    const g = this.fuses(this.wholes, set, m => m !== set.blade, lists => plain(lists, STEPS[1][1], WRITTEN))
    return g ? new Mesh(g, set.parts[0].material) : undefined
  }
  stands(set) {
    // It has been drawn in parts at least once, so that all of them are where they belong; and never two of these in one go.
    if (set.whole === undefined || !this.stills.has(this.same(set.ride)) && this.frame - this.made < 10) return
    if (!this.stills.has(this.same(set.ride))) this.made = this.frame
    const g = this.fuses(this.stills, set, () => true, lists => lists), { plainer } = this.valley
    if (!g) return
    plainer.stowed.keep(g, { stays: !plainer.on })
    set.still = new Mesh(g, set.parts[0].material); set.still.visible = false; set.body.add(set.still)
  }
  behind(off) {
    for (const { ride: r, body } of this.sets) {
      if (r.away) continue
      const w = r.family === 'plane' ? 5 : 3.6
      off.bounds(body, r.x - w, r.y - 1.2, r.z - w, r.x + w, r.y + 3.6, r.z + w)
    }
  }
  // The shadow stays on the ground, or on the water, and grows pale when the plane climbs.
  lay(set, w, l) {
    const { ride: r } = set, key = r.x + r.z * 3 + r.yaw * 7 + w
    if (set.laid === key) return
    set.laid = key; this.shades.lay(set.n, r, w, l, below)
  }
  car(set, dt, traces) {
    const { ride: r, wheels, helm, doors, brakes, backs, loose } = set, { droop, bump, wheels: axles } = r.make
    brakes.visible = r.lit === 1; if (backs) backs.visible = r.speed < -0.4 && r.gas < 0
    this.swing(set, dt)
    const s = sin(r.yaw), c = cos(r.yaw), speed = r.speed, lively = traces.calm ? 0.4 : 1
    // It swings open for whoever climbs in or out: the left one first, its hinge in front.
    doors?.forEach((m, i) => {
      const k = set.ajar[i] += ((r.ajar?.[i] ?? 0) - set.ajar[i]) * (1 - Math.exp(-dt * 11)), side = i ? 1 : -1, a = side * k * 1.32, x = side * HINGE[0], z = -HINGE[1]
      m.rotation.y = a; m.position.set(x - x * cos(a) - z * sin(a), 0, z + x * sin(a) - z * cos(a))
    })
    helm.rotation.set(-0.35, 0, -(r.wheel ?? 0) * 1.2)
    axles.forEach(([a, b], i) => {
      const w = wheels[i]
      w.position.set(a, TYRE + max(-droop, min(bump, r.sag[i])), b)
      w.rotation.set(-r.rolled[i < 2 ? 0 : 1], i < 2 ? -r.wheel : -(r.aft ?? 0), 0)
    })
    if (hypot(r.x - traces.eye.x, r.z - traces.eye.z) > 70) return
    const went = hypot(r.vx, r.vz) * dt, spun = r.slip * r.whirl * dt, drift = max(0, (r.drift ?? 0) - 1.2)
    set.marks += went; set.throws += (spun * 5 + abs(speed) * dt * 0.8 + drift * dt * 9) * lively
    const press = set.marks > 0.34, n = min(7, floor(set.throws))
    if (press) set.marks = 0
    set.throws -= floor(set.throws)
    for (let i = 0; i < 4; i++) {
      const [a, b] = axles[i], what = r.floor[i], [x, y, z] = r.spot(a, 0.04, b)
      if (r.sag[i] <= -droop + 0.01) continue
      const hard = what === 'road' || what === 'paving' || what === 'rock'
      // Tyres press into soft ground, and paint the road when they slide.
      if (press && (!hard || r.slip > 0.4 || drift > 0.4) && what !== 'water' && abs(y - ground(x, z, y)) < 0.3) tread(traces, what, x, z, r, hard)
      for (let j = 0; j < n; j++) if (i > 1 || random() < 0.35) flings(traces, what, x, y, z, r, s, c, hard, drift)
    }
  }
  // Foam where the bow cuts, a wake behind, and spray to the outside of every turn.
  boat(set, dt, traces, clock) {
    const { ride: r, body } = set
    if (set.helm) set.helm.rotation.set(-0.35, 0, -r.wheel * 1.2)
    if (set.bars) set.bars.rotation.set(0, -r.wheel * r.make.bars.turns, 0)
    if (set.motor) set.motor.rotation.y = r.wheel * 0.8
    this.swing(set, dt)
    // With nobody in it, it rocks a little; only the picture does.
    const alone = r.who.every(w => w === null) && !r.aground && !r.air
    set.rocks = (set.rocks ?? 1) + ((alone ? 1 : 0) - (set.rocks ?? 1)) * min(1, dt * 4)
    if (set.rocks > 0.01) { const t = clock + r.home[0]; body.position.y += 0.022 * sin(t * 1.4) * set.rocks; body.rotateZ(0.03 * sin(t * 1.1) * set.rocks); body.rotateX(0.014 * sin(t * 0.8 + 1) * set.rocks) }
    if (hypot(r.x - traces.eye.x, r.z - traces.eye.z) > 90 || shore(r.x, r.z, r.y) >= 1.25) return
    const fast = hypot(r.vx, r.vz), level = pool(r.x, r.z, r.y), way = fast > 0.5 ? atan2(r.vx, -r.vz) : r.yaw, big = r.kind === 'boat' ? 1.6 : 1
    if (r.air || r.y > level + 0.1) { set.marks = 1; return }
    set.marks += fast * dt; set.throws += fast * dt * (traces.calm ? 0.4 : 1)
    if (fast > 1.2 && set.marks > 0.8 * big) {
      set.marks = 0
      const much = min(1, fast / 9), [x, , z] = r.spot(0, 0, r.long * 0.8)
      if (shore(x, z, r.y) < 0.9) traces.mark(4, x, z, way, (0.4 + 0.25 * much) * big, 0.8 * big, 0.35 + 0.5 * much, level + 0.01)
      // Two lines that run out to the sides.
      if (fast > 4) for (const s of [-1, 1]) { const [x, , z] = r.spot(s * r.half * 0.9, 0, r.long * 0.3); if (shore(x, z, r.y) < 0.9) traces.mark(5, x, z, way, 0.17 * big, 0.8 * big, 0.6 * much, level + 0.012, s * 0.9) }
    }
    const throws = min(4, floor(set.throws / 0.55))
    if (!throws) return
    set.throws %= 0.55
    const c = cos(r.yaw), s = sin(r.yaw), side = (r.vx * c + r.vz * s), out = r.gas > 0 && r.whirl > 0.3
    for (let i = 0; i < throws; i++) {
      const w = i % 2 ? 1 : -1, cut = r.spot(w * r.half * 0.75, 0, -r.long * (0.15 + 0.35 * random()))
      if (fast > 5) traces.spray('water', cut[0], level + 0.02, cut[2], 1, 1 + fast * 0.09, { v: [r.vx * 0.55 + c * w * (1 + fast * 0.13), 0.4, r.vz * 0.55 + s * w * (1 + fast * 0.13)], size: 0.032, wide: 0.05, floor: level - 0.05 })
      if (fast > 6 && random() < 0.4) traces.cloud('water', cut[0], level + 0.05, cut[2], 1, { v: [r.vx * 0.4 + c * w * 1.5, 0.3, r.vz * 0.4 + s * w * 1.5], wide: 0.08, size: 0.1 * big, rise: 0.5, life: 0.55 })
      // Sliding sideways it throws up a sheet.
      if (abs(side) > 2) { const u = Math.sign(side), at = r.spot(u * r.half, 0, (random() - 0.2) * r.long * 0.8); traces.spray('water', at[0], level + 0.03, at[2], 3, 1.5 + abs(side) * 0.45, { v: [c * u * abs(side) * 0.7 + r.vx * 0.3, 1.2, s * u * abs(side) * 0.7 + r.vz * 0.3], size: 0.036, wide: 0.12, floor: level - 0.05 }) }
      // What the jet or the propeller churns up.
      if (out) { const at = r.spot((random() - 0.5) * 0.2, 0, r.long + 0.1); if (r.kind === 'jet') traces.spray('water', at[0], level + 0.06, at[2], 2, 1.6 + r.whirl * 1.6, { v: [r.vx * 0.35 - s * 2.2, 1 + r.whirl, r.vz * 0.35 + c * 2.2], size: 0.034, wide: 0.07, floor: level - 0.05 }); traces.cloud('water', at[0], level + 0.04, at[2], 1, { v: [r.vx * 0.25 - s, 0.3, r.vz * 0.25 + c], wide: 0.12 * big, size: 0.13 * big, rise: 0.4 + r.whirl * 0.6, life: 0.6 }) }
    }
  }
  swing(w, dt) {
    const { ride: r, loose } = w, s = sin(r.yaw), c = cos(r.yaw), vx = r.vx - (w.vx ?? r.vx), vy = r.vy - (w.vy ?? r.vy), vz = r.vz - (w.vz ?? r.vz), top = v => max(-1.2, min(1.2, v))
    w.vx = r.vx; w.vy = r.vy; w.vz = r.vz
    const side = top(vx * c + vz * s), ahead = top(vx * s - vz * c), up = top(vy)
    for (const q of loose) for (let i = 0; i < 2; i++) {
      const h = min(dt, 0.05) / 2
      if (!i) { q.va += (ahead + up * 0.4) * 2.2 * q.far; q.vb += side * 2.2 * q.far }
      q.va -= (q.a * q.pull + q.va * q.rub) * h; q.vb -= (q.b * q.pull + q.vb * q.rub) * h
      q.a = max(-0.6, min(0.6, q.a + q.va * h)); q.b = max(-0.6, min(0.6, q.b + q.vb * h))
      const hung = q.pull === 60 ? -1 : 1
      q.m.rotation.set(q.a * hung, 0, q.b * hung)
    }
  }
  plane(set, dt, traces, clock) {
    const { ride: r, blade, blur, rudder, lift, lean } = set
    set.turn += r.blades * dt * 55
    // When the engine is off it swings on until it is upright again.
    if (r.blades < 0.01) { const up = Math.round(set.turn / PI) * PI; set.turn = abs(up - set.turn) < 0.004 ? up : set.turn + (up - set.turn) * min(1, dt * 2) }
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
    const low = r.y - ground(r.x, r.z, r.y)
    if (r.blades > 0.5 && low < 0.2 && set.throws > 0.09) { set.throws = 0; if (random() < abs(r.speed) / 9 + 0.15) traces.cloud('dust', ...r.spot((random() - 0.5) * 1.2, 0.1, 1), 1, { v: [-r.vx * 0.1, 0.2, -r.vz * 0.1], wide: 0.25, size: 0.16, rise: 0.5, life: 0.9 }) }
    // Engine starting coughs a little smoke; in a tight turn the tips draw lines in the air.
    if (r.power > 0.05 && r.blades < 0.4 && set.throws > 0.1) { set.throws = 0; traces.cloud('smoke', ...r.spot(0.35, 0.85, -1.5), 1, { v: [0, 0.1, 0], wide: 0.05, size: 0.09, rise: 0.4, life: 0.8 }) }
    if (r.flying && abs(r.roll) > 0.75 && set.throws > 0.04) { set.throws = 0; for (const s of [-1, 1]) traces.add(0, 'pale', ...r.spot(s * 3.35, 2, -0.3), { size: 0.045, grow: 0.05, life: 1.1, drag: 1 }) }
  }
  // Something happened: a bump, a splash, a hard landing.
  event(traces, r, [name, x, y, z, hard]) {
    if (name === 'splash') { const top = pool(x, z, y); if (r.family === 'boat') { traces.spray('water', x, top, z, floor(14 + 40 * hard), 2 + 3.4 * hard, { v: [r.vx * 0.5, 0, r.vz * 0.5], size: 0.05, wide: r.half + 0.2, floor: top - 0.1 }); traces.cloud('water', x, top, z, floor(4 + 8 * hard), { v: [r.vx * 0.4, 0, r.vz * 0.4], wide: r.half + 0.2, size: 0.2 + 0.18 * hard, rise: 1.4, life: 0.9 }) }
      else { traces.spray('water', x, top, z, 60, 6, { size: 0.06, wide: 0.8, floor: top - 0.1 }); traces.cloud('water', x, top, z, 14, { wide: 0.9, size: 0.45, rise: 2, life: 1.1 }) } }
    if (name === 'wreck') { traces.cloud('smoke', x, y, z, 14, { wide: 0.6, size: 0.4, rise: 2, life: 1.6 }); traces.cloud('fire', x, y, z, 6, { wide: 0.4, size: 0.3, rise: 1.8, life: 0.5 }); traces.spray(tint(r), x, y, z, 22, 5, { kind: CLOD, size: 0.07, wide: 0.5, floor: y - 1 }) }
    if (name === 'crash' && r.family === 'plane' && hard > 0.8) { traces.spray(tint(r), x, y, z, 14, 4, { kind: CLOD, size: 0.06, wide: 0.4, floor: y - 1 }); traces.cloud('dust', x, y, z, 8, { wide: 0.8, size: 0.32, rise: 1, life: 1 }) }
    if (name === 'leaves') traces.spray('grass', x, y, z, floor(3 + hard * 6), 2.5, { kind: CLOD, size: 0.05, wide: 1.4, floor: y - 6 })
    if (name === 'crash') traces.spray([0.95, 0.85, 0.5], x, y, z, floor(5 + hard * 8), 2 + hard * 2, { size: 0.02, floor: y - 0.7 })
    if (name === 'land' || name === 'touch') traces.cloud(snow(x, z) > 0.15 ? 'snow' : 'dust', x, y - 0.5, z, floor(4 + hard * 7), { wide: 0.9, size: 0.2, rise: 0.8, life: 0.8 })
    if (name === 'fresh') traces.cloud('pale', x, y, z, 12, { wide: 1.2, size: 0.4, rise: 0.9, life: 0.9 })
  }
}
