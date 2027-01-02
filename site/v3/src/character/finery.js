import { Vector3 } from '../../vendor/three.core.js'
import { GLOSSY, ball, put, tube, turned } from './gear.js'
import { arm, cut, torso } from './huahua.js'

// The special pieces of Fur & Thread, the ones that can be owned: a space helmet, a pilot's cap, a gold medal, a parade coat,
// a royal cloak and dragon wings. They are made with the kit of wardrobe.js, which hands it in and hangs them among its own.
// Most of it is `sheet`: big smooth shapes of few triangles, so that the grandest dog is no heavier than the others.
const { sin, cos, abs, max, min, sqrt, hypot, PI, atan2 } = Math
const vec = (x, y, z) => new Vector3(x, y, z)

export function finery({ sew, sheet, both, cushion, soft, pot, skin, ROOMY, CLOTH, toWrist }) {
  // A shell round the head with an opening for the face. It is seen from the face outwards: `turn` goes round the line of sight,
  // 0 at the left cheek and a quarter above, `far` from the edge of the opening, 0, to the back of the head, 1.
  const shell = (radii, edge, middle = [0, 0.845, -0.005]) => {
    const at = (turn, far, lift = 0) => {
      const from = edge(turn), t = from + (PI - 0.004 - from) * far, r = radii.map(v => v + lift)
      return vec(middle[0] + r[0] * sin(t) * cos(turn), middle[1] + r[1] * sin(t) * sin(turn), middle[2] + r[2] * cos(t))
    }
    return {
      at,
      // Its seam is at the nape. The lining is only as deep as one can look in.
      draw(m, name, lining) { sheet(m, (u, v) => at((u - 0.25) * 2 * PI, v), 44, 12, 0.016, name, ''); sheet(m, (u, v) => at((0.75 - u) * 2 * PI, v * 0.25), 24, 1, -0.014, lining, '') },
      rim: (m, thick, name, lift = 0, more) => tube(m, Array.from({ length: 49 }, (_, i) => at((i / 48 - 0.25) * 2 * PI, 0, lift)), thick, pot(name), undefined, { sides: 8, ...more })
    }
  }
  // Open below, so that it goes over the head: the edge runs from the brow down the cheeks and round behind the neck.
  const open = (brow, cheek, nape) => turn => { const s = sin(turn); return s > 0 ? cheek + (brow - cheek) * s ** 1.5 : cheek + (nape - cheek) * soft(-s * 1.05) }
  // The place on the trunk in the direction (x, z) at a height, `lift` above the fur.
  const lie = (x, y, z, lift) => { const l = hypot(x, z) || 1; let a = 0, b = 0.3; for (let i = 0; i < 18; i++) { const r = (a + b) / 2; if (torso(abs(x / l * r), y, z / l * r) < lift) a = r; else b = r } return vec(x / l * a, y, z / l * a) }

  const hat = {
    // White shell, a stripe over the top, a golden visor pushed up, and an aerial.
    astronaut(m) {
      const s = shell([0.305, 0.272, 0.255], open(0.50, 0.98, 2.22))
      s.draw(m, 'light', 'dark')
      s.rim(m, 0.0155, 'hat')
      // The stripe runs from under the visor to the back.
      sheet(m, (u, v) => { const t = 1.15 + v * 1.95, w = (0.5 - u) * 0.066; return vec(w, 0.845 + 0.2755 * sin(t), -0.005 + 0.2585 * cos(t)) }, 1, 16, 0.014, 'hat', '')
      turned(m, [[0.052, -0.014], [0.050, 0.006], [0.040, 0.013]], pot('hat'), put(0, 0.845, -0.258, -PI / 2), { sides: 16 })
      turned(m, [[0.041, 0.010], [0.022, 0.014], [0, 0.015]], pot('brass'), put(0, 0.845, -0.258, -PI / 2), { paint: GLOSSY, round: true, sides: 14 })
      // The visor is a slice of a bigger shell, narrower at the temples, where it hangs on two hinges.
      const first = m.corners
      sheet(m, (u, v) => {
        const a = (0.5 - u) * 2.56, t = 0.72 - 0.42 * abs(a / 1.28) ** 2.2 + (v - 0.5) * (0.66 - 0.42 * abs(a / 1.28) ** 2.4)
        return vec(0.326 * sin(a) * cos(t * 0.75), 0.845 + 0.296 * sin(t), -0.005 + 0.277 * cos(a) * cos(t))
      }, 18, 4, 0.012, 'brass')
      for (let i = first; i < m.corners; i++) m.v[i * 10 + 6] = GLOSSY
      for (const k of [1, -1]) turned(m, [[0.036, -0.012], [0.032, 0.012], [0, 0.018]], pot('hat'), put(k * 0.293, 0.926, 0.066, 0, -k * 0.22, -k * (PI / 2 - 0.26)), { round: true, sides: 14 })
      tube(m, [vec(-0.10, 1.085, -0.10), vec(-0.115, 1.15, -0.125), vec(-0.118, 1.20, -0.135)], 0.0055, pot('dark'), undefined, { sides: 6 })
      ball(m, 0.016, pot('ruby'), put(-0.119, 1.212, -0.138), { paint: GLOSSY, sides: 9 })
    },
    // Old leather with a warm lining, goggles up on the forehead, and a strap that dangles.
    pilot(m) {
      const s = shell([0.267, 0.254, 0.232], open(0.56, 1.05, 2.05))
      s.draw(m, 'leather', 'light')
      s.rim(m, 0.0165, 'light')
      // Two seams over the top.
      for (const k of [1, -1]) tube(m, Array.from({ length: 22 }, (_, i) => { const t = 0.95 + i / 21 * 2.5, x = k * 0.062; return vec(x, 0.845 + 0.256 * sin(t) * 0.985, -0.005 + 0.234 * cos(t) * 0.985) }), 0.0045, pot('flap'), undefined, { sides: 5 })
      // The band of the goggles lies round the cap, above the ears in front and below them behind.
      const band = (u, v) => { const a = (u - 0.5) * 2 * PI, y = 0.995 - 0.055 * (1 - cos(a)) + (0.5 - v) * 0.036, r = sqrt(max(0, 1 - ((y - 0.845) / 0.262) ** 2)); return vec(0.276 * r * sin(a), y, -0.005 + 0.241 * r * cos(a)) }
      sheet(m, band, 48, 1, 0.012, 'hat', '')
      for (const k of [1, -1]) {
        const at = put(k * 0.072, 0.995, 0.196, PI / 2 - 0.52, 0, 0), to = put(0, 0, 0, 0, k * 0.34).multiply(at)
        turned(m, [[0.060, -0.030], [0.064, 0.004], [0.061, 0.013], [0.052, 0.016], [0.049, 0.009]], pot('brass'), to, { paint: GLOSSY, round: true, sides: 26 })
        turned(m, [[0.050, 0.008], [0.030, 0.014], [0, 0.016]], pot('chute'), to, { paint: GLOSSY, round: true, sides: 22 })
      }
      tube(m, [vec(-0.030, 1.000, 0.204), vec(0, 1.006, 0.208), vec(0.030, 1.000, 0.204)], 0.008, pot('brass'), undefined, { paint: GLOSSY })
      ball(m, 0.012, pot('brass'), put(0, 0.845, -0.238), { paint: GLOSSY, sides: 12 })
      // The chin strap is open, as always.
      for (const k of [1, -1]) {
        sheet(m, (u, v) => vec(k * (0.247 - 0.034 * v), 0.770 - 0.150 * v, 0.028 + 0.016 * v + (u - 0.5) * 0.034 * k), 2, 5, 0.007, 'leather')
        ball(m, 0.011, pot('brass'), put(k * 0.217, 0.632, 0.043), { paint: GLOSSY, sides: 10 })
      }
    }
  }
  const neck = {
    // First place, for whoever was early: it hangs over everything else.
    medal(m, over = 0) {
      const ribbon = (wide, lift) => (u, v) => {
        const side = u < 0.5 ? 1 : -1, t = abs(u - 0.5) * 2, w = (0.5 - v) * wide, round = 1 - min(1, t / 0.55)
        // From the back of the neck, t = 0, to the collarbones and then straight to the medal.
        if (t < 0.55) { const a = PI - (1 - round) * 1.95; return lie(side * sin(a), 0.596 - 0.008 * (1 - round) + w * 0.7, cos(a), lift) }
        const d = (t - 0.55) / 0.45
        return lie(side * (0.094 - 0.082 * d + w * 0.66 * d), 0.588 - 0.100 * d + w * 0.72, 0.038 + 0.07 * d, lift + 0.004 * d)
      }
      sheet(m, ribbon(0.036, 0.022 + over), 60, 3, 0.006, 'neck')
      sheet(m, ribbon(0.012, 0.0262 + over), 60, 1, 0.003, 'light')
      const at = put(0, 0.446, 0.163 + over, PI / 2 - 0.16)
      turned(m, [[0, -0.007], [0.038, -0.007], [0.046, -0.003], [0.046, 0.004], [0.042, 0.009], [0.037, 0.005], [0, 0.005]], pot('brass'), at, { paint: GLOSSY, sides: 30 })
      // A paw in the middle, raised.
      for (const [x, z, r] of [[0, 0.010, 0.0145], [-0.019, -0.006, 0.0068], [-0.0072, -0.017, 0.0068], [0.0072, -0.017, 0.0068], [0.019, -0.006, 0.0068]]) turned(m, [[r, 0.005], [r * 0.9, 0.009], [0, 0.0105]], pot('flap'), at.clone().multiply(put(x, 0, z)), { paint: GLOSSY, sides: 12 })
      turned(m, [[0.013, -0.004], [0.013, 0.004]], pot('brass'), put(0, 0.497, 0.158 + over, PI / 2 - 0.16), { paint: GLOSSY, sides: 14 })
    },
    medalOver(m) { neck.medal(m, 0.017) }
  }
  const front = (x, y, lift) => lie(x, y, sqrt(max(0.0004, 0.02 - x * x)), lift)
  const top = {
    // For marching in front of a band: golden cords, shoulders with fringes and a high collar.
    parade(m) {
      sew(m, CLOTH.parade, ROOMY, 'top', { hollow: skin })
      // Collar, cuffs and hem.
      sew(m, (x, y, z) => hypot(max(0, abs(hypot(x, z - 0.004) - 0.097) - 0.004), max(0, abs(y - 0.592 + z * 0.10) - 0.016)) - 0.008, [-0.14, 0.54, -0.14, 0.14, 0.66, 0.15], 'light', { cell: 0.0105 })
      sew(m, both((x, y, z) => cut(arm(x, y, z) - 0.023, max(toWrist(x, y), -toWrist(x, y) - 0.026), 0.008)), [-0.32, 0.28, -0.1, 0.32, 0.46, 0.12], 'light', { cell: 0.0115 })
      for (const [k, y] of [0.525, 0.478, 0.431, 0.384].entries()) {
        const wide = 0.088 - k * 0.006, dip = t => y + 0.010 * (1 - abs(t))
        for (const s of [1, -1]) {
          tube(m, Array.from({ length: 9 }, (_, i) => front(s * wide * i / 8, dip(i / 8) - 0.016 * (i / 8) ** 2 + 0.014 * i / 8, 0.0215)), 0.0050, pot('sash'), undefined, { sides: 6 })
          const p = front(s * wide, y + 0.004, 0.022)
          ball(m, 0.0105, pot('brass'), put(p.x, p.y, p.z), { paint: GLOSSY, sides: 10 })
        }
        const p = front(0, dip(0), 0.022)
        ball(m, 0.0115, pot('brass'), put(p.x, p.y, p.z), { paint: GLOSSY, sides: 10 })
      }
      // The boards lie flat on the shoulders and their fringes fall over the sleeves.
      for (const s of [1, -1]) {
        const at = put(s * 0.104, 0.588, 0, 0, 0, -s * 0.16)
        turned(m, [[0.050, -0.012], [0.055, -0.004], [0.053, 0.006], [0.030, 0.013], [0, 0.015]], pot('brass'), at, { paint: GLOSSY, round: true, sides: 24 })
        for (let i = 0; i < 15; i++) { const a = (i / 14 - 0.5) * 3.7, p = vec(s * 0.049 * cos(a), -0.008, 0.049 * sin(a)).applyMatrix4(at); tube(m, [p, vec(p.x + s * 0.012 * cos(a), p.y - 0.020, p.z * 1.10), vec(p.x + s * 0.018 * cos(a), p.y - 0.040, p.z * 1.14)], 0.0068, pot('sash'), undefined, { sides: 5 }) }
      }
    }
  }
  const back = {
    // Heavier than a cape: fur round the shoulders, a fur hem, a ruby on the clasp.
    royal(m, over = 0) {
      const at = (u, v) => {
        const t = soft(v / 0.42), s = u * 2 - 1, a = -s * (1.95 - 0.78 * t), fold = 0.017 * v * cos(a * 9), r = 0.112 + over * (1 - 0.5 * v) + 0.042 * soft(v / 0.2) + 0.058 * v + fold
        return vec(sin(a) * (r + 0.046 * t), 0.600 - 0.375 * v - 0.030 * soft(1 - v / 0.25) * s * s, -cos(a) * (r + 0.064 * v))
      }
      sheet(m, at, 44, 14, 0.011, 'back', 'ruby')
      tube(m, Array.from({ length: 45 }, (_, i) => at(i / 44, 1)), 0.0165, pot('light'), undefined, { sides: 7 })
      tube(m, Array.from({ length: 45 }, (_, i) => { const p = at(i / 44, 0.90), l = hypot(p.x, p.z); return p.add(vec(p.x / l * 0.006, 0, p.z / l * 0.006)) }), 0.0052, pot('brass'), undefined, { paint: GLOSSY, sides: 6 })
      // The collar is thick behind and gets thinner towards the clasp.
      const ring = t => { const a = (t * 2 - 1) * 2.72, b = 0.118 + over * 0.8; return vec(sin(a) * b, 0.598 - 0.034 * soft((cos(PI - a) * -1 + 1) / 2), -cos(a) * (b + 0.006)) }
      const fat = t => 0.036 - 0.014 * soft(abs(t * 2 - 1) * 1.6 - 0.6)
      tube(m, Array.from({ length: 41 }, (_, i) => ring(i / 40)), i => fat(i / 40), pot('light'), undefined, { sides: 12 })
      // Ermine has dark spots.
      for (let i = 0; i < 17; i++) {
        const t = (i + 0.5) / 17, c = ring(t), a = (t * 2 - 1) * 2.72, up = [0.25, 1.05][i % 2], r = fat(t) * 0.93
        ball(m, 0.0095, pot('dark'), put(c.x + sin(a) * r * cos(up), c.y + r * sin(up), c.z - cos(a) * r * cos(up)), { sides: 8 })
      }
      const c = ring(0), p = put(0, c.y - 0.006, c.z + 0.016, PI / 2)
      turned(m, [[0.030, -0.006], [0.031, 0.002], [0.024, 0.010], [0, 0.012]], pot('brass'), p, { paint: GLOSSY, round: true, sides: 20 })
      turned(m, [[0.015, 0.008], [0.011, 0.018], [0, 0.021]], pot('ruby'), p, { paint: GLOSSY, round: true, sides: 14 })
    },
    royalOver(m) { back.royal(m, 0.019) },
    // Skin between four long fingers, a claw on each bend. Small ones: they only flap.
    dragon(m, over = 0) {
      const root = [0.032, 0.520], bend = [0.135, 0.680], tips = [[0.350, 0.735], [0.342, 0.585], [0.262, 0.462], [0.140, 0.405], [0.040, 0.440]]
      const z = (x, y) => -0.120 - over - x * 0.34 - 0.10 * max(0, y - 0.6)
      for (const s of [1, -1]) {
        // The edge hangs in arcs from finger to finger.
        const at = (u, v) => {
          const q = (s > 0 ? 1 - u : u) * 4, k = min(3, max(0, Math.floor(q))), f = q - k, sag = 1 - 0.20 * max(0, sin(f * PI)) ** 0.8, h = soft(k + f - 2)
          const a = tips[k], b = tips[k + 1], ox = bend[0] + (root[0] - bend[0]) * h, oy = bend[1] + (root[1] - bend[1]) * h, ex = a[0] + (b[0] - a[0]) * f, ey = a[1] + (b[1] - a[1]) * f, w = 0.03 + 0.97 * v
          const x = ox + (ex - ox) * w * (1 - (1 - sag) * v), y = oy + (ey - oy) * w * (1 - (1 - sag) * v)
          return vec(s * x, y, z(x, y) - 0.022 * sin(f * PI) * v)
        }
        sheet(m, at, 32, 8, 0.007, 'back')
        const bone = (list, thick) => tube(m, list.map(([x, y]) => vec(s * x, y, z(x, y))), (i, last) => thick * (1 - 0.62 * i / last), pot('dark'), undefined, { sides: 7 })
        const line = (a, b, bow) => Array.from({ length: 7 }, (_, i) => { const t = i / 6; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + bow * sin(t * PI)] })
        tube(m, line(root, bend, 0.006).map(([x, y]) => vec(s * x, y, z(x, y))), (i, last) => 0.0185 - 0.005 * i / last, pot('dark'), undefined, { sides: 8 })
        for (const k of [0, 1, 2]) bone(line(bend, tips[k], 0.014 - k * 0.006), 0.0115)
        bone(line(root, tips[3], 0), 0.0100)
        ball(m, 0.0165, pot('dark'), put(s * bend[0], bend[1], z(...bend)), { sides: 10 })
        const c = z(...bend)
        turned(m, [[0.0115, 0], [0.008, 0.022], [0, 0.044]], pot('light'), put(s * bend[0], bend[1] + 0.008, c, 0.2, 0, s * 0.25), { round: true, sides: 9 })
      }
    },
    dragonOver(m) { back.dragon(m, 0.019) }
  }
  return { hat, neck, top, back }
}
