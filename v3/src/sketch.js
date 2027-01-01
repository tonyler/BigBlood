import { Kit } from './world/kit.js'
import { lay, weigh } from './game/works.js'

// A small picture of something built, for the cards of the studio: drawn here, point by point, without the graphics chip
// and without the valley. Seen from the front, a little from the right and from above.
const { abs, ceil, cos, floor, hypot, max, min, sin } = Math
const TURN = -0.55, TILT = 0.42, FINE = 2, EDGE = 0.06
const LAWN = [150, 178, 104], PATH = [122, 152, 82]
const SUN = [-0.42, 0.75, 0.51]

// `list`: its pieces, as in works.js; `size`: [wide, high, deep] in metres.
export function sketch(list, size, wide = 168, high = 112) {
  const canvas = document.createElement('canvas'), W = canvas.width = wide * FINE, H = canvas.height = high * FINE, g = canvas.getContext('2d'), image = g.createImageData(W, H), near = new Float32Array(W * H).fill(-1e9)
  const k = new Kit(); lay(k, weigh(list, [1e3, 1e3, 1e3]).pieces)
  const { position: at, tint, index } = k.take(), [w, h, d] = size, ct = cos(TURN), st = sin(TURN), cp = cos(TILT), sp = sin(TILT)
  // Across, up and towards the eye.
  const turns = (x, y, z) => { const a = x * ct + z * st, b = z * ct - x * st; return [a, y * cp - b * sp, y * sp + b * cp] }
  const ends = [], m = 0.5
  for (const x of [-w / 2 - m, w / 2 + m]) for (const z of [-d / 2 - m, d / 2 + m]) ends.push(turns(x, 0, z))
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) ends.push(turns(x, h * 0.9, z))
  const [x0, x1, y0, y1] = [min(...ends.map(p => p[0])), max(...ends.map(p => p[0])), min(...ends.map(p => p[1])), max(...ends.map(p => p[1]))], scale = min(W / (x1 - x0), H / (y1 - y0)) * (1 - 2 * EDGE)
  const put = (x, y, z) => { const [a, b, c] = turns(x, y, z); return [W / 2 + (a - (x0 + x1) / 2) * scale, H / 2 - (b - (y0 + y1) / 2) * scale, c, y] }, { data } = image
  const fills = (a, b, c, r, s, t) => {
    const all = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
    if (abs(all) < 1e-6) return
    const left = max(0, floor(min(a[0], b[0], c[0]))), right = min(W - 1, ceil(max(a[0], b[0], c[0]))), top = max(0, floor(min(a[1], b[1], c[1]))), low = min(H - 1, ceil(max(a[1], b[1], c[1])))
    for (let y = top; y <= low; y++) for (let x = left; x <= right; x++) {
      const px = x + 0.5, py = y + 0.5, u = ((b[0] - px) * (c[1] - py) - (c[0] - px) * (b[1] - py)) / all, v = ((c[0] - px) * (a[1] - py) - (a[0] - px) * (c[1] - py)) / all, q = 1 - u - v
      if (u < 0 || v < 0 || q < 0) continue
      // What is under the lawn stays unseen.
      if (u * a[3] + v * b[3] + q * c[3] < -0.08) continue
      const i = y * W + x, z = u * a[2] + v * b[2] + q * c[2]
      if (z > near[i]) { near[i] = z; data[i * 4] = r; data[i * 4 + 1] = s; data[i * 4 + 2] = t; data[i * 4 + 3] = 255 }
    }
  }
  const flat = (a, b, y, colour) => { const [p, q, r, s] = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([x, z]) => put(x, y, z)); fills(p, q, r, ...colour); fills(p, r, s, ...colour) }
  flat(w / 2 + m, d / 2 + m, -0.06, PATH); flat(w / 2 + m * 0.6, d / 2 + m * 0.6, -0.02, LAWN)
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]], p = v => [at[v * 3], at[v * 3 + 1], at[v * 3 + 2]], A = p(a), B = p(b), C = p(c)
    const u = B.map((v, n) => v - A[n]), v = C.map((q, n) => q - A[n]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], long = hypot(...n) || 1
    const light = 0.62 + 0.46 * max(0, (n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]) / long) + 0.06 * n[1] / long
    fills(put(...A), put(...B), put(...C), ...[0, 1, 2].map(c => min(255, tint[a * 4 + c] * light)))
  }
  g.putImageData(image, 0, 0)
  return canvas
}
