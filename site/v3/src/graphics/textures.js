import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping, UnsignedByteType } from '../../vendor/three.core.js'

// Everything leafy, grassy, woody and stony is drawn here once, at start, with a 2D pen.
// Drawn edges stay sharp up close, where calculated noise only gets softer.
const { sin, cos, PI } = Math
// For a picture that never changes: once the graphics chip has it, the page lets go of its own copy.
export const once = map => {
  map.onUpdate = () => { const { width, height } = map.image; map.image.close?.(); map.image = { width, height }; map.mipmaps = []; map.onUpdate = null }
  return map
}

export function dice(seed) {
  let a = seed >>> 0
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 }
}
const sheet = (w, h) => {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  return c.getContext('2d', { willReadFrequently: true })
}
export const CELL = { oak: 0, poplar: 1, fir: 2, shrub: 3, tuft: 4, seeds: 5, fern: 6, wall: 7 }

// Red holds light and dark, green tells leaves apart, alpha is the outline.
class Pen {
  constructor(size) {
    this.size = size
    this.paint = sheet(size, size); this.mask = sheet(size, size)
    this.paint.fillStyle = 'rgb(90,128,0)'; this.paint.fillRect(0, 0, size, size)
    this.mask.fillStyle = '#000'; this.mask.fillRect(0, 0, size, size)
    for (const c of [this.paint, this.mask]) { c.scale(size, size); c.lineCap = c.lineJoin = 'round' }
  }
  shape(path, tone, hue, line = 0) {
    const { paint, mask } = this
    paint.fillStyle = typeof tone === 'number' ? this.ink(tone, hue) : tone
    paint.fill(path)
    mask.fillStyle = '#fff'; mask.fill(path)
    if (line) { paint.strokeStyle = this.ink(0.06, hue); paint.lineWidth = line; paint.stroke(path); mask.strokeStyle = '#fff'; mask.lineWidth = line; mask.stroke(path) }
  }
  stroke(path, tone, hue, width) {
    this.paint.strokeStyle = this.ink(tone, hue); this.paint.lineWidth = width; this.paint.stroke(path)
    this.mask.strokeStyle = '#fff'; this.mask.lineWidth = width; this.mask.stroke(path)
  }
  ink(tone, hue) { return `rgb(${Math.round(255 * Math.min(1, Math.max(0, tone)))},${Math.round(255 * hue)},0)` }

  // A folded leaf: a lit half, a shaded half, a rib and a thin dark edge.
  leaf(x, y, turn, long, wide, tone, hue, ribs = 0) {
    const c = cos(turn), s = sin(turn), at = (u, v) => [x + (u * c - v * s) * long, y + (u * s + v * c) * long]
    const w = wide / long, side = k => {
      const p = new Path2D()
      p.moveTo(...at(0, 0))
      p.bezierCurveTo(...at(0.22, k * w * 0.85), ...at(0.66, k * w * 0.72), ...at(1, 0))
      p.closePath()
      return p
    }
    const whole = new Path2D()
    whole.moveTo(...at(0, 0))
    whole.bezierCurveTo(...at(0.22, w * 0.85), ...at(0.66, w * 0.72), ...at(1, 0))
    whole.bezierCurveTo(...at(0.66, -w * 0.72), ...at(0.22, -w * 0.85), ...at(0, 0))
    this.shape(whole, tone, hue, long * 0.045)
    // The half that looks up catches the light.
    this.shape(side(c > 0 ? 1 : -1), tone - 0.16, hue)
    this.shape(side(c > 0 ? -1 : 1), tone + 0.1, hue)
    const rib = new Path2D()
    rib.moveTo(...at(0.02, 0)); rib.lineTo(...at(0.93, 0))
    for (let k = 1; k <= ribs; k++) for (const e of [-1, 1]) { const u = 0.12 + k * 0.64 / ribs; rib.moveTo(...at(u, 0)); rib.lineTo(...at(u + 0.15, e * w * 0.4 * (1.15 - u))) }
    this.stroke(rib, tone + 0.24, hue, long * 0.022)
  }
  blade(x, y, height, lean, width, low, high, hue) {
    const tx = x + lean, ty = y - height, mx = x + lean * 0.25, my = y - height * 0.62
    const p = new Path2D()
    p.moveTo(x - width, y); p.quadraticCurveTo(mx - width * 0.9, my, tx, ty); p.quadraticCurveTo(mx + width * 0.9, my, x + width, y); p.closePath()
    const g = this.paint.createLinearGradient(0, y, 0, ty)
    g.addColorStop(0, this.ink(low, hue)); g.addColorStop(1, this.ink(high, hue))
    this.shape(p, g, hue)
    const half = new Path2D()
    half.moveTo(x, y); half.quadraticCurveTo(mx, my, tx, ty); half.quadraticCurveTo(mx + width * 0.9, my, x + width, y); half.closePath()
    this.paint.globalAlpha = 0.45
    this.shape(half, low * 0.8, hue)
    this.paint.globalAlpha = 1
  }
}

// A ball of leaves seen from outside: dark ones behind, bright ones on top.
function cluster(size, seed, { count, long, wide, ribs, spread = 0.5 }) {
  const pen = new Pen(size), roll = dice(seed)
  for (let layer = 0; layer < 3; layer++) for (let j = 0; j < count; j++) {
    const a = (j + roll()) / count * 2 * PI, lobes = 0.86 + 0.14 * sin(a * 5 + seed)
    const far = (0.475 - long * 0.93) * lobes * Math.sqrt(layer === 0 ? 0.72 + 0.28 * roll() : (0.86 - 0.3 * layer) * roll())
    const x = 0.5 + far * sin(a), y = 0.5 - far * cos(a), out = a - PI / 2 + (roll() - 0.5) * 2 * spread * (1 + layer)
    const l = long * (0.8 + 0.3 * roll())
    pen.leaf(x, y, out, l, l * wide, 0.27 + 0.19 * layer + 0.12 * (0.5 - y) + 0.13 * roll(), roll(), ribs)
  }
  return pen
}
function bough(size) {
  const pen = new Pen(size), roll = dice(41)
  const needles = (x0, y0, x1, y1, long, tone) => {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), n = Math.ceil(l / 0.0105)
    for (let j = 0; j <= n; j++) for (const e of [-1, 1]) {
      const t = j / n, a = Math.atan2(dy, dx) + e * (0.75 - 0.35 * t) + (roll() - 0.5) * 0.25, k = long * (0.75 + 0.4 * roll()) * (1 - 0.45 * t)
      const p = new Path2D(), x = x0 + dx * t, y = y0 + dy * t
      p.moveTo(x, y); p.lineTo(x + k * cos(a), y + k * sin(a))
      pen.stroke(p, tone + 0.28 * t + 0.16 * (e < 0) + 0.12 * (roll() - 0.5), roll(), 0.0075)
    }
  }
  for (let pass = 0; pass < 2; pass++) for (let j = 0; j < 9; j++) for (const e of [-1, 1]) {
    const y = 0.93 - j * 0.092, l = 0.40 * (1 - j / 11) * (0.85 + 0.2 * roll()) * (pass ? 0.8 : 1)
    needles(0.5, y, 0.5 + e * l, y - l * (0.62 - pass * 0.2), 0.058, 0.2 + 0.17 * pass)
  }
  needles(0.5, 0.97, 0.5, 0.07, 0.055, 0.42)
  const stem = new Path2D(); stem.moveTo(0.5, 0.99); stem.lineTo(0.5, 0.2)
  pen.stroke(stem, 0.12, 0.5, 0.012)
  return pen
}
function frond(size) {
  const pen = new Pen(size), roll = dice(9)
  for (let j = 0; j < 19; j++) for (const e of [-1, 1]) {
    const t = j / 19, l = 0.34 * sin(PI * (0.2 + 0.74 * t)) * (0.94 + 0.12 * roll())
    pen.leaf(0.5, 0.95 - 0.85 * t, -PI / 2 + e * (1.22 - 0.5 * t), l, 0.042 * (1.1 - 0.5 * t), 0.36 + 0.24 * t + 0.1 * (e < 0) + 0.06 * roll(), roll(), 0)
  }
  pen.leaf(0.5, 0.14, -PI / 2, 0.11, 0.05, 0.7, 0.5)
  const stem = new Path2D(); stem.moveTo(0.5, 0.995); stem.lineTo(0.5, 0.08)
  pen.stroke(stem, 0.75, 0.4, 0.011)
  return pen
}
function tuft(size, seed, seeds) {
  const pen = new Pen(size), roll = dice(seed)
  for (let j = 0; j < 46; j++) {
    const front = j / 46, x = 0.13 + 0.74 * roll(), h = (0.44 + 0.5 * roll()) * (1 - 0.32 * front) * (1 - 1.1 * (x - 0.5) ** 2)
    const lean = Math.min(0.97 - x, Math.max(0.03 - x, (x - 0.5) * 0.5 + (roll() - 0.5) * 0.3))
    pen.blade(x, 1.01, h, lean, 0.011 + 0.009 * roll(), 0.12 + 0.12 * front, 0.55 + 0.4 * roll(), roll())
  }
  if (seeds) for (let j = 0; j < 5; j++) {
    const x = 0.2 + 0.6 * roll(), top = 0.03 + 0.2 * roll(), tx = x + (roll() - 0.5) * 0.3, p = new Path2D()
    p.moveTo(x, 1); p.quadraticCurveTo(x, 0.5, tx, top)
    pen.stroke(p, 0.55, 0.8, 0.0055)
    // Loose grains hang in pairs from the top of the stem, smaller towards the tip.
    for (let k = 7; k >= 0; k--) for (const e of [-1, 1]) {
      const t = 0.012 + k * 0.021, big = 0.55 + 0.45 * sin(PI * Math.min(1, (k + 1) / 7))
      pen.leaf(tx + (x - tx) * t * 0.4 + e * 0.002, top + t + 0.012, -PI / 2 + e * (0.5 + 0.03 * k), 0.034 * big, 0.0095 * big, 0.66 + 0.16 * (e < 0), 1)
    }
  }
  return pen
}
function wall(size) {
  const pen = new Pen(size), roll = dice(77)
  pen.mask.fillStyle = '#fff'; pen.mask.fillRect(0, 0, 1, 1)
  for (let j = 0; j < 420; j++) {
    const l = 0.10 + 0.05 * roll()
    pen.leaf(roll() * 1.1 - 0.05, roll() * 1.1 - 0.05, roll() * 7, l, l * 0.55, 0.18 + 0.4 * (j / 420) + 0.12 * roll(), roll(), 0)
  }
  return pen
}

// Smaller copies of the sheet keep as much leaf as the big one, so far trees do not go bald.
function shrink(from, w, h, cell) {
  const W = w / 2, H = h / 2, out = new Uint8Array(W * H * 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * 2 * w + x * 2) * 4, j = i + w * 4, o = (y * W + x) * 4
    const a = from[i + 3], b = from[i + 7], c = from[j + 3], d = from[j + 7], sum = a + b + c + d || 1
    for (let k = 0; k < 2; k++) out[o + k] = (from[i + k] * a + from[i + 4 + k] * b + from[j + k] * c + from[j + 4 + k] * d) / sum
    if (sum === 1) { out[o] = from[i]; out[o + 1] = from[i + 1] }
    out[o + 3] = sum / 4
  }
  const small = cell / 2
  for (let top = 0; top < H; top += small) for (let left = 0; left < W; left += small) {
    const count = new Uint32Array(256)
    let want = 0
    for (let y = 0; y < small; y++) for (let x = 0; x < small; x++) {
      count[out[((top + y) * W + left + x) * 4 + 3]]++
      const i = ((top + y) * 2 * w + (left + x) * 2) * 4
      for (const j of [i, i + 4, i + w * 4, i + w * 4 + 4]) want += from[j + 3] > 127 ? 0.25 : 0
    }
    let cut = 255, have = count[255]
    while (cut > 1 && have < want) have += count[--cut]
    const gain = 128 / Math.max(24, cut)
    if (gain > 1.02) for (let y = 0; y < small; y++) for (let x = 0; x < small; x++) { const o = ((top + y) * W + left + x) * 4 + 3; out[o] = Math.min(255, out[o] * gain) }
  }
  return out
}
export function leaves(cell, sharp) {
  const pens = [
    cluster(cell, 3, { count: 30, long: 0.17, wide: 0.62, ribs: 3 }), cluster(cell, 5, { count: 44, long: 0.115, wide: 0.86, ribs: 2 }), bough(cell),
    cluster(cell, 8, { count: 19, long: 0.25, wide: 0.5, ribs: 4, spread: 0.35 }), tuft(cell, 21, false), tuft(cell, 22, true), frond(cell), wall(cell)
  ]
  const w = cell * 4, h = cell * 2, data = new Uint8Array(w * h * 4)
  pens.forEach((pen, n) => {
    const p = pen.paint.getImageData(0, 0, cell, cell).data, m = pen.mask.getImageData(0, 0, cell, cell).data
    const left = (n % 4) * cell, top = (n >> 2) * cell
    for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
      const i = (y * cell + x) * 4, o = ((top + y) * w + left + x) * 4
      data[o] = p[i]; data[o + 1] = p[i + 1]; data[o + 3] = m[i]
    }
  })
  const map = new DataTexture(data, w, h, RGBAFormat, UnsignedByteType)
  map.mipmaps = [{ data, width: w, height: h }]
  for (let k = cell; k > 8; k /= 2) {
    const last = map.mipmaps.at(-1)
    map.mipmaps.push({ data: shrink(last.data, last.width, last.height, k), width: last.width / 2, height: last.height / 2 })
  }
  map.magFilter = LinearFilter; map.minFilter = LinearMipmapLinearFilter
  map.anisotropy = sharp
  map.needsUpdate = true
  return once(map)
}

// ---- Surfaces that repeat: meadow, earth, bark and stone, one per colour channel -----------
const grey = v => { const g = Math.round(Math.min(255, Math.max(0, v * 255))); return `rgb(${g},${g},${g})` }
// Draws a mark again across the edges, so the tile has no seam.
function tiled(size, base, draw) {
  const c = sheet(size, size)
  c.fillStyle = grey(base); c.fillRect(0, 0, size, size)
  c.lineCap = c.lineJoin = 'round'
  draw((x, y, reach, mark) => {
    for (const ox of [-1, 0, 1]) for (const oy of [-1, 0, 1]) {
      const u = x + ox, v = y + oy
      if (u + reach < 0 || u - reach > 1 || v + reach < 0 || v - reach > 1) continue
      c.save(); c.scale(size, size); c.translate(u, v); mark(c); c.restore()
    }
  })
  return c.getImageData(0, 0, size, size).data
}
const poly = (c, points) => { c.beginPath(); points.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath() }

function meadow(size) {
  const roll = dice(11)
  return tiled(size, 0.36, put => {
    for (let j = 0; j < 2300; j++) {
      const x = roll(), y = roll(), a = -PI / 2 + (roll() - 0.5) * 2.1, l = 0.03 + 0.04 * roll(), w = 0.0028 + 0.0022 * roll()
      const tone = 0.22 + 0.36 * (j / 2300) + 0.22 * roll()
      put(x, y, 0.09, c => {
        c.rotate(a)
        c.beginPath(); c.moveTo(0, -w); c.quadraticCurveTo(l * 0.6, -w, l, l * 0.2); c.quadraticCurveTo(l * 0.55, w * 1.4, 0, w); c.fillStyle = grey(tone); c.fill()
        c.beginPath(); c.moveTo(0, w); c.quadraticCurveTo(l * 0.55, w * 1.4, l, l * 0.2); c.lineWidth = 0.0009; c.strokeStyle = grey(tone - 0.2); c.stroke()
      })
    }
    // Clover here and there.
    for (let j = 0; j < 46; j++) {
      const x = roll(), y = roll(), t = roll() * 6, r = 0.008 + 0.005 * roll()
      put(x, y, 0.04, c => { for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(r * sin(t + k * 2.09), r * cos(t + k * 2.09), r, 0, 7); c.fillStyle = grey(0.72); c.fill(); c.lineWidth = 0.0014; c.strokeStyle = grey(0.26); c.stroke() } })
    }
  })
}
function earth(size) {
  const roll = dice(12)
  return tiled(size, 0.52, put => {
    for (let j = 0; j < 900; j++) { const r = 0.001 + 0.0022 * roll(), t = roll() > 0.5 ? 0.4 : 0.62; put(roll(), roll(), 0.01, c => { c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = grey(t); c.fill() }) }
    // Hairline cracks.
    for (let j = 0; j < 26; j++) {
      const x = roll(), y = roll(); let a = roll() * 6; const line = [[0, 0]]
      for (let k = 0; k < 6; k++) { a += (roll() - 0.5) * 1.3; const [u, v] = line.at(-1); line.push([u + 0.02 * cos(a), v + 0.02 * sin(a)]) }
      put(x, y, 0.13, c => { c.beginPath(); line.forEach(p => c.lineTo(...p)); c.lineWidth = 0.0022; c.strokeStyle = grey(0.36); c.stroke() })
    }
    // Pebbles: a shadow, a body, a lit face.
    for (let j = 0; j < 150; j++) {
      const r = 0.0045 + 0.0155 * roll() ** 3, n = 6 + Math.floor(roll() * 3), a = roll() * 6, tone = 0.5 + 0.22 * roll()
      const rim = Array.from({ length: n }, (_, k) => { const t = a + k / n * 2 * PI, q = r * (0.8 + 0.3 * roll()); return [q * 1.2 * cos(t), q * 0.92 * sin(t)] })
      put(roll(), roll(), 0.05, c => {
        c.save(); c.translate(-r * 0.3, r * 0.34); poly(c, rim); c.fillStyle = grey(0.24); c.fill(); c.restore()
        poly(c, rim); c.fillStyle = grey(tone); c.fill(); c.lineWidth = r * 0.16; c.strokeStyle = grey(0.27); c.stroke()
        poly(c, rim.map(([x, y]) => [x * 0.58 + r * 0.16, y * 0.55 - r * 0.2])); c.fillStyle = grey(tone + 0.24); c.fill()
      })
    }
  })
}
function bark(size) {
  const roll = dice(13)
  return tiled(size, 0.2, put => {
    // Long plates with a lit left edge, split by dark furrows.
    const columns = 10
    for (let k = 0; k < columns; k++) for (let y = roll(), stop = y + 1; y < stop - 1e-6;) {
      const rest = stop - y, h = rest < 0.36 ? rest : 0.14 + 0.2 * roll(), w = 1 / columns, tone = 0.42 + 0.2 * roll(), n = 7
      const left = [], right = []
      for (let j = 0; j <= n; j++) {
        const t = j / n, pinch = 0.55 + 0.45 * sin(PI * t) ** 0.4, sway = 0.2 * sin(2 * PI * (y + t * h) * 2 + k * 2.4)
        left.push([w * (0.5 + sway - 0.45 * pinch + 0.12 * (roll() - 0.5)), t * h * 0.985]); right.unshift([w * (0.5 + sway + 0.45 * pinch + 0.12 * (roll() - 0.5)), t * h * 0.985])
      }
      const lines = Array.from({ length: 4 }, () => [0.25 + 0.5 * roll(), 0.15 + 0.4 * roll(), 0.2 + 0.3 * roll()])
      put(k / columns, y % 1, 0.45, c => {
        poly(c, [...left, ...right]); c.fillStyle = grey(tone); c.fill()
        c.beginPath(); left.forEach(p => c.lineTo(p[0] + 0.005, p[1])); c.lineWidth = 0.007; c.strokeStyle = grey(tone + 0.2); c.stroke()
        c.beginPath(); right.forEach(p => c.lineTo(p[0] - 0.004, p[1])); c.lineWidth = 0.008; c.strokeStyle = grey(tone - 0.17); c.stroke()
        for (const [x, t, l] of lines) { c.beginPath(); c.moveTo(x * w, t * h); c.quadraticCurveTo((x + 0.06) * w, (t + l * 0.5) * h, x * w, (t + l) * h); c.lineWidth = 0.0032; c.strokeStyle = grey(tone - 0.2); c.stroke() }
      })
      y += h
    }
  })
}
function stone(size) {
  const roll = dice(14)
  return tiled(size, 0.5, put => {
    // Flat dabs of a second tone, then chips, pits and cracks with a lit lip.
    for (let j = 0; j < 90; j++) {
      const r = 0.03 + 0.07 * roll(), a = roll() * 6, t = roll() > 0.5 ? 0.44 : 0.565, rim = Array.from({ length: 7 }, (_, k) => { const q = r * (0.55 + 0.6 * roll()), e = a + k / 7 * 2 * PI; return [q * 1.5 * cos(e), q * 0.7 * sin(e)] })
      put(roll(), roll(), 0.2, c => { poly(c, rim); c.fillStyle = grey(t); c.fill() })
    }
    for (let j = 0; j < 420; j++) { const r = 0.0012 + 0.0032 * roll() ** 2, t = roll() > 0.45 ? 0.3 : 0.72; put(roll(), roll(), 0.01, c => { c.beginPath(); c.ellipse(0, 0, r * 1.5, r, 0.4, 0, 7); c.fillStyle = grey(t); c.fill() }) }
    for (let j = 0; j < 17; j++) {
      const x = roll(), y = roll(), line = [[0, 0]], twigs = []
      let a = roll() * 6
      for (let k = 0; k < 7; k++) {
        a += (roll() - 0.5) * 1.5
        const [u, v] = line.at(-1), next = [u + 0.038 * cos(a), v + 0.038 * sin(a)]
        line.push(next)
        if (roll() > 0.62) twigs.push([next, [next[0] + 0.035 * cos(a + 1), next[1] + 0.035 * sin(a + 1)]])
      }
      put(x, y, 0.32, c => {
        for (const [shift, tone, w] of [[0.0042, 0.78, 0.0032], [0, 0.17, 0.0044]]) {
          c.beginPath(); line.forEach(([u, v]) => c.lineTo(u + shift, v + shift))
          for (const [p, q] of twigs) { c.moveTo(p[0] + shift, p[1] + shift); c.lineTo(q[0] + shift, q[1] + shift) }
          c.lineWidth = w; c.strokeStyle = grey(tone); c.stroke()
        }
      })
    }
  })
}
export function surfaces(size, sharp) {
  const parts = [meadow(size), earth(size), bark(size), stone(size)], data = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; i++) for (let k = 0; k < 4; k++) data[i * 4 + k] = parts[k][i * 4]
  const map = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType, undefined, RepeatWrapping, RepeatWrapping)
  map.magFilter = LinearFilter; map.minFilter = LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = sharp
  map.needsUpdate = true
  return once(map)
}
