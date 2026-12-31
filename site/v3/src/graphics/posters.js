// The posters: what the Moonlight Cinema shows, and the evening at the Velvet Paw. Each is a scene of its own, with
// its own lettering. `r`: as large as fits, for posters are tall and the screen of the Starlight is wide.
import { blend, board, bone, chance, head, ring, star, tone } from './doodles.js'
import { lay, write } from './letters.js'

const { PI, cos, sin } = Math
const sky = (g, w, h, ...colours) => { g.fillStyle = blend(g, 0, 0, 0, h, ...colours); g.fillRect(0, 0, w, h) }
const shape = (g, colour, ...points) => { g.fillStyle = colour; g.beginPath(); for (const p of points) g.lineTo(...p); g.fill() }
// A title with a darker edge below it; and the small line at the foot of a poster.
function title(g, text, font, x, y, w, h, ink, edge) {
  const lines = lay(g, text, font, x, y, w, h), d = lines[0].size * 0.05
  g.fillStyle = g.strokeStyle = edge; write(g, lines, { line: d * 2 }); for (let i = 1; i < 4; i++) write(g, lines, { dy: i * d / 2, line: d * 2 })
  g.fillStyle = ink; write(g, lines)
}
function foot(g, text, w, h, ink, paper) {
  g.fillStyle = paper; g.fillRect(0, h * 0.925, w, h * 0.075); g.fillStyle = ink; g.fillRect(0, h * 0.925, w, h * 0.005)
  write(g, lay(g, text, 'round', w / 2, h * 0.965, w * 0.86, h * 0.032))
}
// The edges of printed paper are a little darker.
function print(g, w, h) {
  const e = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.4, w / 2, h / 2, Math.hypot(w, h) * 0.56)
  e.addColorStop(0, 'rgba(20,10,20,0)'); e.addColorStop(1, 'rgba(20,10,20,.38)'); g.fillStyle = e; g.fillRect(0, 0, w, h)
}

export const POSTERS = {
  // One dog, one light, a lot of feathers.
  show(g, w, h, r) {
    sky(g, w, h, '#3a0c22', '#7a1f3a', '#4a1028')
    const x = w / 2, y = h * 0.57
    shape(g, 'rgba(255,226,150,.20)', [x - r * 0.05, 0], [x + r * 0.05, 0], [x + r * 0.5, h * 0.9], [x - r * 0.5, h * 0.9]); shape(g, 'rgba(255,236,180,.20)', [x - r * 0.03, 0], [x + r * 0.03, 0], [x + r * 0.34, h * 0.9], [x - r * 0.34, h * 0.9])
    g.fillStyle = 'rgba(255,226,150,.55)'; g.beginPath(); g.ellipse(x, h * 0.86, r * 0.42, h * 0.035, 0, 0, 7); g.fill()
    // Feathers in three rows, then the one who wears them.
    for (const [n, long, colour] of [[11, 0.60, '#c22f62'], [9, 0.50, '#ff6a9a'], [7, 0.39, '#ffb0c8']]) for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * 2.5; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = i % 2 ? colour : tone('#ffffff', 0, 0.16); g.fillStyle = colour
      g.beginPath(); g.ellipse(0, -r * long * 0.66, r * 0.062, r * long * 0.36, 0, 0, 7); g.fill(); g.strokeStyle = tone('#7a1f3a', 0, 0.5); g.lineWidth = r * 0.006; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r * long * 0.98); g.stroke(); g.restore()
    }
    shape(g, '#2a1020', [x - r * 0.13, y + r * 0.12], [x + r * 0.13, y + r * 0.12], [x + r * 0.2, h * 0.86], [x - r * 0.2, h * 0.86])
    for (let i = 0; i < 9; i++) { ring(g, x + (i - 4) * r * 0.05, y + r * 0.2 + Math.abs(i - 4) * -r * 0.012 + r * 0.05, r * 0.045); g.fillStyle = i % 2 ? '#ffd98a' : '#ffe9b8'; g.fill() }
    head(g, x, y, r * 0.17, '#f6b8c8')
    // The curtain.
    for (const s of [0, 1]) for (let i = 0; i < 4; i++) { const at = s ? w - (i + 1) * w * 0.042 : i * w * 0.042; g.fillStyle = blend(g, at, 0, at + w * 0.043, 0, '#5a0f26', '#b5284c', '#4a0c20'); g.fillRect(at, 0, w * 0.043, h) }
    title(g, 'THE\nVELVET PAW', 'stage', x, h * 0.14, w * 0.62, h * 0.17, '#ffd98a', '#3a0a1c')
    foot(g, 'TONIGHT AND EVERY NIGHT', w, h, '#ffd98a', '#2a0a18')
  },
  // The letters on the hill, and somebody who wants to be up there.
  stars(g, w, h, r) {
    sky(g, w, h, '#141a44', '#3a3a7c', '#e07a6a', '#ffc27a')
    const rnd = chance('stars'); for (let i = 0; i < 46; i++) { g.fillStyle = tone('#fff3c8', 0, 0.3 + 0.7 * rnd()); ring(g, w * rnd(), h * 0.5 * rnd(), r * (0.002 + 0.005 * rnd())); g.fill() }
    for (const [x, y, s] of [[0.16, 0.36, 0.03], [0.86, 0.3, 0.04], [0.7, 0.4, 0.02]]) star(g, w * x, h * y, r * s, '#ffe6a0')
    g.fillStyle = '#4a3358'; g.beginPath(); g.moveTo(0, h * 0.66); g.quadraticCurveTo(w * 0.3, h * 0.44, w * 0.62, h * 0.53); g.quadraticCurveTo(w * 0.85, h * 0.46, w, h * 0.58); g.lineTo(w, h); g.lineTo(0, h); g.fill()
    const small = lay(g, 'HOWLYWOOD', 'block', w * 0.5, h * 0.575, w * 0.52, h * 0.05); g.fillStyle = '#2a1c3c'; write(g, small, { dx: r * 0.006, dy: r * 0.008 }); g.fillStyle = '#fff6e0'; write(g, small)
    g.fillStyle = '#2c2142'; g.beginPath(); g.moveTo(0, h * 0.82); g.quadraticCurveTo(w * 0.5, h * 0.66, w, h * 0.78); g.lineTo(w, h); g.lineTo(0, h); g.fill()
    for (const [x, tall, lean] of [[0.12, 0.34, 0.03], [0.9, 0.42, -0.03]]) {
      const a = w * (x + lean), b = h * (0.92 - tall); g.strokeStyle = '#160f26'; g.lineCap = 'round'; g.lineWidth = r * 0.018; g.beginPath(); g.moveTo(w * x, h * 0.95); g.quadraticCurveTo(w * x, h * (0.92 - tall / 2), a, b); g.stroke()
      g.fillStyle = '#160f26'; for (let i = 0; i < 7; i++) { const t = PI + i * PI / 6; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(a + cos(t) * r * 0.12, b + sin(t) * r * 0.13 - r * 0.03, a + cos(t) * r * 0.2, b + sin(t) * r * 0.1 + r * 0.05); g.quadraticCurveTo(a + cos(t) * r * 0.1, b + sin(t) * r * 0.07, a, b); g.fill() }
    }
    head(g, w * 0.5, h * 0.8, r * 0.15); star(g, w * 0.5, h * 0.695, r * 0.035, '#ffe6a0')
    title(g, 'HOWLYWOOD', 'stage', w / 2, h * 0.14, w * 0.88, h * 0.14, '#ffe6a0', '#1a1238')
    foot(g, 'NOW SHOWING', w, h, '#ffe6a0', '#160f26')
  },
  // Who is he, and whose bone is it?
  bone(g, w, h, r) {
    g.fillStyle = '#c8472e'; g.fillRect(0, 0, w, h)
    const x = w / 2, y = h * 0.58
    for (let i = 0; i < 24; i += 2) { const a = i * PI / 12, b = (i + 1) * PI / 12; shape(g, 'rgba(255,214,140,.13)', [x, y], [x + cos(a) * w * 2, y + sin(a) * w * 2], [x + cos(b) * w * 2, y + sin(b) * w * 2]) }
    ring(g, x, y, r * 0.37); g.fillStyle = '#2a1420'; g.fill()
    g.strokeStyle = '#fff0c8'; g.lineWidth = r * 0.012; for (const q of [0.37, 0.41]) { ring(g, x, y, r * q); g.stroke() }
    for (let i = 0; i < 4; i++) { const a = i * PI / 2; g.beginPath(); g.moveTo(x + cos(a) * r * 0.33, y + sin(a) * r * 0.33); g.lineTo(x + cos(a) * r * 0.47, y + sin(a) * r * 0.47); g.stroke() }
    head(g, x, y + r * 0.07, r * 0.18)
    // Half of the face lies in the dark, and the ears are heard anyway.
    g.save(); ring(g, x, y, r * 0.363); g.clip(); g.fillStyle = 'rgba(30,12,24,.62)'; g.fillRect(x, y - r * 0.5, r, r); g.restore()
    bone(g, x, h * 0.385, r * 0.42, -0.28, '#fff4dc')
    title(g, 'THE BONE\nIDENTITY', 'slab', x, h * 0.15, w * 0.84, h * 0.17, '#fff0c8', '#5a1410')
    foot(g, 'HE REMEMBERS WHERE HE BURIED IT', w, h, '#fff0c8', '#2a1420')
  },
  // A moon with ears.
  space(g, w, h, r) {
    sky(g, w, h, '#070a24', '#1a2258', '#3a2a6c')
    const rnd = chance('space'), x = w / 2, y = h * 0.6
    for (let i = 0; i < 90; i++) { g.fillStyle = tone(i % 5 ? '#ffffff' : '#9fe8ff', 0, 0.25 + 0.75 * rnd()); ring(g, w * rnd(), h * rnd(), r * (0.0015 + 0.004 * rnd())); g.fill() }
    ring(g, x, y, r * 0.44); g.fillStyle = 'rgba(159,232,255,.10)'; g.fill(); ring(g, x, y, r * 0.38); g.fillStyle = 'rgba(159,232,255,.14)'; g.fill()
    const belt = (from, to) => { for (const [q, c, l] of [[0.46, '#ff9a5a', 0.03], [0.41, '#ffd08a', 0.016]]) { g.strokeStyle = c; g.lineWidth = r * l; g.beginPath(); g.ellipse(x, y + r * 0.03, r * q, r * q * 0.26, -0.26, from, to); g.stroke() } }
    belt(PI, 2 * PI); head(g, x, y, r * 0.21, '#e8dcc0', '#2a2450')
    for (const [a, b, c] of [[-0.13, -0.1, 0.028], [0.04, -0.15, 0.018], [0.14, 0.09, 0.022]]) { ring(g, x + a * r, y + b * r, c * r); g.fillStyle = 'rgba(120,100,130,.35)'; g.fill() }
    belt(0, PI)
    title(g, 'BARK\nSIDE OF\nTHE MOON', 'tube', x, h * 0.18, w * 0.8, h * 0.26, '#9fe8ff', '#101848')
    foot(g, 'NOBODY CAN HEAR YOU FETCH', w, h, '#9fe8ff', '#070a24')
  },
  // High noon, one tail too many.
  cat(g, w, h, r) {
    sky(g, w, h, '#c84a2e', '#f08a3c', '#ffd27a')
    const x = w / 2, low = h * 0.8
    for (const [q, a] of [[0.44, 0.25], [0.37, 0.35], [0.3, 1]]) { ring(g, x, h * 0.6, r * q); g.fillStyle = tone('#fff0b0', 0, a); g.fill() }
    for (const [a, b, up, c] of [[-0.02, 0.2, 0.2, '#a8452f'], [0.2, 0.27, 0.12, '#a8452f'], [0.76, 1.02, 0.24, '#8f3a2c'], [0.68, 0.75, 0.1, '#8f3a2c']]) shape(g, c, [w * a, low], [w * a + w * 0.02, low - h * up], [w * b - w * 0.02, low - h * up], [w * b, low])
    g.fillStyle = '#7a3a26'; g.fillRect(0, low, w, h - low); shape(g, 'rgba(255,200,120,.25)', [x - r * 0.12, low], [x + r * 0.12, low], [x + r * 0.7, h], [x - r * 0.7, h])
    // Two far off, and the third one close, with a hat.
    for (const s of [-1, 1]) { const a = x + s * r * 0.34, b = low + r * 0.02; shape(g, '#3a1a1a', [a - r * 0.03, b], [a - r * 0.035, b - r * 0.12], [a + r * 0.035, b - r * 0.12], [a + r * 0.03, b]); for (const t of [-1, 1]) shape(g, '#3a1a1a', [a + t * r * 0.01, b - r * 0.17], [a + t * r * 0.055, b - r * 0.25], [a + t * r * 0.04, b - r * 0.14]); ring(g, a, b - r * 0.145, r * 0.038); g.fillStyle = '#3a1a1a'; g.fill() }
    const y = h * 0.62, K = '#2a1418'
    g.strokeStyle = K; g.lineCap = 'round'; g.lineWidth = r * 0.03; g.beginPath(); g.moveTo(x + r * 0.08, h * 0.88); g.bezierCurveTo(x + r * 0.34, h * 0.9, x + r * 0.2, h * 0.74, x + r * 0.33, h * 0.7); g.stroke()
    shape(g, K, [x - r * 0.1, h * 0.9], [x - r * 0.12, y + r * 0.12], [x + r * 0.12, y + r * 0.12], [x + r * 0.1, h * 0.9])
    for (const s of [-1, 1]) shape(g, K, [x + s * r * 0.04, y - r * 0.08], [x + s * r * 0.14, y - r * 0.2], [x + s * r * 0.15, y]); g.beginPath(); g.ellipse(x, y + r * 0.02, r * 0.155, r * 0.13, 0, 0, 7); g.fillStyle = K; g.fill()
    shape(g, '#8a3a26', [x - r * 0.12, y + r * 0.12], [x + r * 0.12, y + r * 0.12], [x, y + r * 0.26])
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * r * 0.06, y + r * 0.02, r * 0.034, r * 0.022, s * -0.2, 0, 7); g.fillStyle = '#ffd84a'; g.fill(); g.fillStyle = K; g.fillRect(x + s * r * 0.06 - r * 0.004, y, r * 0.008, r * 0.042) }
    g.fillStyle = '#5a2a1e'; g.beginPath(); g.ellipse(x, y - r * 0.08, r * 0.25, r * 0.036, 0, 0, 7); g.fill(); shape(g, '#5a2a1e', [x - r * 0.12, y - r * 0.08], [x - r * 0.1, y - r * 0.23], [x, y - r * 0.2], [x + r * 0.1, y - r * 0.23], [x + r * 0.12, y - r * 0.08]); g.fillStyle = '#ffd84a'; g.fillRect(x - r * 0.118, y - r * 0.115, r * 0.236, r * 0.02)
    title(g, 'THE GOOD, THE BAD\nAND THE KITTY', 'farm', x, h * 0.16, w * 0.88, h * 0.2, '#fff0c8', '#5a1c14')
    foot(g, 'ONE STREET. NINE LIVES.', w, h, '#ffe0a0', '#2a1418')
  },
  truck(g, w, h, r) {
    sky(g, w, h, '#f0b03a', '#e8783a', '#8a2f3a')
    const x = w / 2, y = h * 0.6, rnd = chance('truck')
    for (let i = 0; i < 22; i++) { g.fillStyle = tone('#fff0c0', 0, 0.12 + 0.2 * rnd()); g.fillRect(-w * 0.1 + w * rnd() * 0.7, h * (0.3 + 0.5 * rnd()), w * (0.2 + 0.6 * rnd()), r * (0.004 + 0.012 * rnd())) }
    g.fillStyle = '#3a2430'; g.fillRect(0, y + r * 0.15, w, h); for (let i = 0; i < 6; i++) { g.fillStyle = '#ffd84a'; g.fillRect(w * (i * 0.2 - 0.04), y + r * 0.27, w * 0.11, r * 0.022) }
    g.save(); g.translate(x + r * 0.05, y); g.rotate(-0.07)
    for (const [c, k] of [['#e2452e', 1], ['#ff9a3a', 0.7], ['#ffe27a', 0.4]]) shape(g, c, [-r * 0.4, -r * 0.06], [-r * (0.4 + 0.3 * k), -r * 0.12 * k], [-r * (0.4 + 0.18 * k), -r * 0.01], [-r * (0.4 + 0.36 * k), r * 0.05 * k], [-r * 0.4, r * 0.08])
    shape(g, '#5a8ad0', [-r * 0.42, r * 0.11], [-r * 0.42, -r * 0.07], [-r * 0.04, -r * 0.07], [r * 0.0, -r * 0.2], [r * 0.2, -r * 0.2], [r * 0.28, -r * 0.05], [r * 0.45, -r * 0.02], [r * 0.45, r * 0.11])
    shape(g, '#cfe8f4', [r * 0.03, -r * 0.07], [r * 0.055, -r * 0.165], [r * 0.18, -r * 0.165], [r * 0.23, -r * 0.05], [r * 0.03, -r * 0.05]); g.fillStyle = '#ffffff'; g.fillRect(-r * 0.42, r * 0.0, r * 0.87, r * 0.022); g.fillStyle = '#ffe27a'; g.fillRect(r * 0.42, r * 0.03, r * 0.035, r * 0.04)
    for (const a of [-0.25, 0.27]) { ring(g, a * r, r * 0.12, r * 0.095); g.fillStyle = '#1a1620'; g.fill(); ring(g, a * r, r * 0.12, r * 0.05); g.fillStyle = '#c8ccd4'; g.fill(); ring(g, a * r, r * 0.12, r * 0.018); g.fillStyle = '#1a1620'; g.fill() }
    head(g, r * 0.12, -r * 0.13, r * 0.07); g.restore()
    title(g, 'FAST &\nFURRIEST', 'speed', x, h * 0.17, w * 0.86, h * 0.23, '#fff4d0', '#5a1420')
    foot(g, 'WINDOWS DOWN, TONGUES OUT', w, h, '#ffd84a', '#1a1620')
  }
}
for (const [name, paint] of Object.entries(POSTERS)) POSTERS[name] = (g, w, h, r) => { paint(g, w, h, r); print(g, w, h); g.strokeStyle = tone('#fff8ea', 0, 0.85); g.lineWidth = r * 0.02; board(g, r * 0.01, r * 0.01, w - r * 0.02, h - r * 0.02); g.stroke() }
