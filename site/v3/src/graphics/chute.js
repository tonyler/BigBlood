import { Mesh, Quaternion, Vector3 } from '../../vendor/three.core.js'
import { Kit, paint } from '../world/kit.js'
import { geometry, painted } from './built.js'
import { BEFORE, GRIP, hangs } from '../game/sky.js'

// The canopy of a parachute: bright gores of cloth, its lines and the two straps they end in.
// It hangs from the shoulders of whoever is on the way down (game/sky.js, kind 2), fills with
// air in under a second, breathes and swings while it carries, and sinks into itself after.
const { sin, cos, PI, exp, min, max } = Math
const GORES = 10, WIDE = 1.5, TALL = 0.95, UP = 2.05       // metres; UP is where the rim hangs, above the shoulders
const FOLDS = 0.9, KNOT = [0.34, 0.52, 0.15]             // KNOT: where a strap ends and the lines begin, clear of the ears
const CLOTH = ['cloth f2702c', 'cloth ffd04a'], UNDER = ['cloth b8481f', 'cloth c99a35'], LINE = 'f6ead0', STRAP = 'cloth 3f6fb0'

// A place on the canopy: `a` counts gores round it, v goes from the crown to the rim.
function place(a, v, grow) {
  const u = a - Math.floor(a), full = sin(u * PI), r = (WIDE * sin(v * 1.5) * (1 + 0.05 * full * v)) * grow, turn = a / GORES * 2 * PI
  return [r * sin(turn), UP + TALL * cos(v * 1.5) * grow - 0.05 + 0.13 * full * v ** 4, r * cos(turn)]
}
function canopy(k) {
  const across = 4, down = 7
  for (const [paints, grow, s] of [[CLOTH, 1, 1], [UNDER, 0.985, -1]]) for (let g = 0; g < GORES; g++) {
    cloth(k, across, down, (i, j) => place(g + i / across * 0.9999, 0.05 + 0.95 * j / down, grow), s, paints[g % 2])
  }
  k.lathe(0, UP + TALL - 0.075, 0, [[0.085, 0], [0.1, 0.02], [0.085, 0.045], [0, 0.05]], LINE, { sides: 10, smooth: true })
  // The hem, a line from every seam, and the straps where the paws hold on.
  for (let g = 0; g < GORES; g++) {
    const rim = place(g, 1, 1), s = rim[0] >= -0.01 ? 1 : -1
    k.bar(rim, [s * KNOT[0], KNOT[1], KNOT[2]], 0.006, LINE, 4)
    for (let i = 0; i < 4; i++) k.bar(place(g + i / 4, 1, 1), place(g + (i + 1) / 4 * 0.9999, 1, 1), 0.014, LINE, 5)
  }
  for (const s of [-1, 1]) {
    k.bar([s * KNOT[0], KNOT[1], KNOT[2]], [s * GRIP[0], GRIP[1], GRIP[2]], 0.014, STRAP, 8).bar([s * GRIP[0], GRIP[1], GRIP[2]], [s * 0.12, -0.05, 0.02], 0.014, STRAP, 8).bar([s * 0.12, -0.05, 0.02], [s * 0.07, -0.34, -0.03], 0.014, STRAP, 8)
    k.ball(s * KNOT[0], KNOT[1], KNOT[2], 0.026, 'metal d8b25a', { sides: 10 })
  }
}

export class Chutes {
  constructor(valley, signs, scene = valley.scene) {
    const kit = new Kit()
    canopy(kit)
    this.scene = scene; this.shape = geometry(kit); this.paint = painted(valley, signs)
    this.up = new Map()             // who hangs from it -> { mesh, t, down }
    this.spare = []
  }
  // `all` are the walker and its friends; `inside` is 1 while the walker looks out of its own eyes.
  update(all, dt, inside = 0) {
    for (const who of all) if (who.dive?.kind === 2 && who.here !== false) {
      let c = this.up.get(who)
      if (!c) this.up.set(who, c = { mesh: this.spare.pop() ?? this.make(), t: 0, down: 0, at: new Vector3(), turn: new Quaternion() })
      c.seen = true
    }
    for (const [who, c] of this.up) {
      const { mesh } = c
      if (c.seen) {
        c.t += dt; c.down = 0
        hangs(who.dive, c.at, c.turn, who === all[0] ? inside * BEFORE : 0)
      } else if ((c.down += dt) > FOLDS || who.here === false) { mesh.visible = false; this.spare.push(mesh); this.up.delete(who); continue }
      c.seen = false
      // First a streamer, then it snaps open a little too wide; on the ground it falls behind the dog.
      const fill = 1 - exp(-max(0, c.t - 0.12) * 5.5) * cos(max(0, c.t - 0.12) * 8), gone = min(1, c.down / FOLDS), sag = gone * gone
      const wide = max(0.08, 0.08 + 0.92 * fill + 0.018 * sin(c.t * 5.3)) * (1 - 0.55 * sag), high = min(1, 0.35 + c.t * 4) * (1 + 0.012 * sin(c.t * 4.1)) * (1 - 0.93 * sag)
      mesh.visible = true
      mesh.position.copy(c.at); mesh.position.y -= sag * 0.55
      mesh.quaternion.copy(c.turn)
      if (sag) mesh.quaternion.multiply(lean.setFromAxisAngle(SIDE, -0.7 * sin(gone * PI * 0.5)))
      const near = 1 - smooth((c.down - FOLDS * 0.8) / (FOLDS * 0.2))
      mesh.scale.set(wide * near + 0.001, high * near + 0.001, wide * near + 0.001)
      mesh.updateMatrixWorld()
    }
  }
  make() { const m = new Mesh(this.shape, this.paint); m.visible = false; this.scene.add(m); return m }
}
const lean = new Quaternion(), SIDE = new Vector3(1, 0, 0)
const smooth = x => { const t = min(1, max(0, x)); return t * t * (3 - 2 * t) }

// A sheet of n by m small squares; `s` says which side is out.
function cloth(k, n, m, spot, s, colour) {
  const p = paint(colour), first = k.position.length / 3, e = 0.02
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const a = spot(Math.max(0, i - e), j), b = spot(Math.min(n, i + e), j), c = spot(i, j - e), d = spot(i, j + e), [x, y, z] = spot(i, j)
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], [vx, vy, vz] = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]
    k.corner(x, y, z, -(uy * vz - uz * vy) * s, -(uz * vx - ux * vz) * s, -(ux * vy - uy * vx) * s, p)
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const o = first + j * (n + 1) + i, w = o + n + 1; k.index.push(...s > 0 ? [o, w, o + 1, o + 1, w, w + 1] : [o, o + 1, w, o + 1, w + 1, w]) }
}
