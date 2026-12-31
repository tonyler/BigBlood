// Posters, maps and other pictures on the walls, for the sheet of signs (signs.js).
import { face, lay, write } from './letters.js'
import { bone, head, star } from './doodles.js'
import { POSTERS } from './posters.js'

const { PI, max, min, sin, cos } = Math

// Letters as large as fit into w by h around x, y.
const fit = (g, text, x, y, w, h, font) => write(g, lay(g, text, font, x, y, w, h))
export const PICTURES = {
  child(g, w, h, what) {
    g.fillStyle = '#fffdf2'; g.fillRect(0, 0, w, h); g.lineCap = 'round'; g.lineWidth = h * 0.03
    g.strokeStyle = '#5cae58'; for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(w * i / 15, h); g.lineTo(w * i / 15 + h * 0.03, h * (0.80 + 0.04 * (i % 3))); g.stroke() }
    if (what === 'sun') {
      g.strokeStyle = '#f0a020'; g.fillStyle = '#ffd040'; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(w * 0.5, h * 0.42); g.lineTo(w * 0.5 + h * 0.38 * cos(i * PI / 6), h * 0.42 + h * 0.38 * sin(i * PI / 6)); g.stroke() }
      g.beginPath(); g.arc(w * 0.5, h * 0.42, h * 0.23, 0, 7); g.fill()
    } else if (what === 'bone') { bone(g, w / 2, h * 0.42, w * 0.55, -0.4, '#e0704a'); star(g, w * 0.2, h * 0.2, h * 0.09, '#5a8ad0') } else head(g, w / 2, h * 0.58, h * 0.24, '#a0a8b8')
  },
  board(g, w, h) {
    g.fillStyle = '#2f5648'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 9; i++) g.fillRect(w * (i * 0.37 % 1) - 30, h * (i * 0.23 % 1), w * 0.3, h * 0.12)
    g.fillStyle = '#f4f0dc'; fit(g, 'SIT   STAY   ZOOM', w * 0.33, h * 0.24, w * 0.56, h * 0.2, 'paw'); fit(g, '2 + 2 = WOOF', w * 0.27, h * 0.55, w * 0.42, h * 0.2, 'paw')
    fit(g, 'Homework: nap', w * 0.27, h * 0.82, w * 0.4, h * 0.14, 'brush'); bone(g, w * 0.78, h * 0.34, w * 0.18, 0.3, '#f4f0dc'); head(g, w * 0.8, h * 0.76, h * 0.15, '#2f5648', '#f4f0dc')
  },
  eyes(g, w, h) {
    g.fillStyle = '#fffef8'; g.fillRect(0, 0, w, h); g.fillStyle = '#222'
    ;['W', 'O O', 'F A R F', 'B O N E S', 'S Q U I R R E L'].forEach((t, i) => { const s = h * (0.26 - i * 0.045); g.font = face('book', s); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h * [0.17, 0.42, 0.62, 0.78, 0.91][i], w * 0.9) })
  },
  xray(g, w, h) {
    g.fillStyle = '#0e2a3c'; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = '#d8f4ff'; g.lineWidth = h * 0.035; g.lineCap = 'round'; g.globalAlpha = 0.9
    // Somebody has swallowed a bone.
    const [x, y, r] = [w * 0.26, h * 0.42, h * 0.2]
    g.beginPath(); g.ellipse(x, y, r, r * 0.9, 0, 0, 7); g.stroke(); for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * r, y - r * 1.05, r * 0.3, r * 0.7, s * 0.5, 0, 7); g.stroke(); g.beginPath(); g.arc(x + s * r * 0.4, y, r * 0.2, 0, 7); g.fill() }
    g.beginPath(); g.moveTo(w * 0.36, h * 0.62); g.lineTo(w * 0.9, h * 0.62); g.stroke()
    for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(w * (0.45 + i * 0.055), h * 0.66, w * 0.018, h * 0.2, 0, -1.4, 1.7); g.stroke() }
    bone(g, w * 0.78, h * 0.79, w * 0.13, 0.2, '#ffffff')
  },
  map(g, w, h) {
    g.fillStyle = '#c9dca6'; g.fillRect(0, 0, w, h); const at = (x, z) => [w * (x + 100) / 200, h * (z + 170) / 350]
    // North is up: mountain, meadow, village, lake, runway.
    g.fillStyle = '#a9c088'; g.beginPath(); g.ellipse(...at(0, -140), w * 0.4, h * 0.14, 0, 0, 7); g.fill(); g.fillStyle = '#b8c4d8'; g.beginPath(); g.moveTo(...at(-26, -110)); g.lineTo(...at(0, -165)); g.lineTo(...at(26, -110)); g.fill()
    g.fillStyle = '#6fb4d0'; g.beginPath(); g.ellipse(...at(0, 0), w * 0.02, h * 0.012, 0, 0, 7); g.fill()
    g.strokeStyle = '#a8784a'; g.lineWidth = w * 0.014; g.beginPath(); for (const p of [[2, 160], [-1, 110], [3, 70], [0, 30], [2, -10], [-2, -50], [4, -90]]) g.lineTo(...at(...p)); g.stroke()
    g.fillStyle = '#d86a4a'; for (let i = 0; i < 10; i++) g.fillRect(...at(i % 2 ? -13 : 5, 76 + (i >> 1) * 16), w * 0.035, h * 0.03)
    g.fillStyle = '#777'; g.fillRect(...at(-64, 158), w * 0.64, h * 0.02); g.fillStyle = '#6fb4d0'; g.beginPath(); g.ellipse(...at(60, 80), w * 0.13, h * 0.07, 0, 0, 7); g.fill()
    g.fillStyle = '#4a3420'; g.font = face('book', h * 0.055); g.textAlign = 'center'; for (const [t, x, z] of [['Mountain', 0, -125], ['Meadow', 45, 0], ['Sunvale', -40, 110], ['Lake', 60, 84]]) g.fillText(t, ...at(x, z))
    star(g, w * 0.9, h * 0.1, h * 0.05, '#d8503a')
  },
  // The board at the gate of a plot, see stakes.js.
  plot(g, w, h, name) {
    g.fillStyle = '#37523f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e2b85a'; g.lineWidth = h * 0.03; g.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h * 0.86)
    g.fillStyle = '#fff3d0'; fit(g, name, w / 2, h * 0.41, w * 0.8, h * 0.44, 'book'); bone(g, w * 0.5, h * 0.76, w * 0.13, 0, '#f6c945')
    g.fillStyle = '#e2b85a'; for (const s of [-1, 1]) g.fillRect(w * (0.5 + s * 0.24) - w * 0.12, h * 0.75, w * 0.24, h * 0.02)
  },
  // The plan in the land office: plots along a way, with numbers; a red bone means gone.
  lots(g, w, h) {
    g.fillStyle = '#f3e6c4'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,90,50,.16)'; g.lineWidth = 1; for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo(w * i / 12, 0); g.lineTo(w * i / 12, h); g.moveTo(0, h * i / 15); g.lineTo(w, h * i / 15); g.stroke() }
    g.lineCap = g.lineJoin = 'round'; const line = (points, colour, wide) => { g.strokeStyle = colour; g.lineWidth = w * wide; g.beginPath(); for (const [x, y] of points) g.lineTo(w * x, h * y); g.stroke() }
    line([[-0.05, 0.3], [0.18, 0.36], [0.5, 0.33], [0.8, 0.42], [1.05, 0.38]], '#6f9fb0', 0.075); line([[-0.05, 0.3], [0.18, 0.36], [0.5, 0.33], [0.8, 0.42], [1.05, 0.38]], '#a8d0d8', 0.055)
    line([[0.46, 1.05], [0.48, 0.8], [0.45, 0.6], [0.5, 0.33], [0.47, 0.14]], '#8a6238', 0.066); line([[0.46, 1.05], [0.48, 0.8], [0.45, 0.6], [0.5, 0.33], [0.47, 0.14]], '#e8d09a', 0.048)
    const lots = [[0.08, 0.46, 0.29, 0.13, '#bcd69a'], [0.08, 0.62, 0.29, 0.13, '#f0c987'], [0.08, 0.78, 0.29, 0.15, '#bcd69a'], [0.56, 0.5, 0.17, 0.17, '#bcd69a'], [0.76, 0.5, 0.17, 0.17, '#a9c8dc'], [0.56, 0.7, 0.37, 0.1, '#f0c987'], [0.56, 0.83, 0.37, 0.1, '#bcd69a'], [0.08, 0.16, 0.29, 0.12, '#a9c8dc'], [0.58, 0.16, 0.34, 0.15, '#f0c987']]
    g.textAlign = 'center'; g.textBaseline = 'middle'
    lots.forEach(([x, y, a, b, colour], i) => { g.fillStyle = colour; g.fillRect(w * x, h * y, w * a, h * b); g.strokeStyle = '#4a3420'; g.lineWidth = w * 0.008; g.strokeRect(w * x, h * y, w * a, h * b); if (i % 4 === 1) bone(g, w * (x + a / 2), h * (y + b / 2), w * 0.14, -0.5, '#c8402f'); else { g.fillStyle = '#4a3420'; g.font = face('book', h * 0.05); g.fillText(i + 1, w * (x + a / 2), h * (y + b / 2)) } })
    for (const [x, y] of [[0.43, 0.24], [0.4, 0.5], [0.52, 0.47], [0.4, 0.72], [0.52, 0.9], [0.95, 0.46], [0.04, 0.42]]) { g.fillStyle = '#6f9a52'; g.beginPath(); g.arc(w * x, h * y, w * 0.024, 0, 7); g.fill() }
    g.fillStyle = '#4a3420'; fit(g, 'Sunvale, plot by plot', w / 2, h * 0.075, w * 0.84, h * 0.07, 'book'); g.fillRect(w * 0.08, h * 0.12, w * 0.84, h * 0.004)
  },
  // What the old Huahuas carved into their walls: rows of small pictures, and dogs that walk between them.
  glyphs(g, w, h, what) {
    g.fillStyle = '#d9b57c'; g.fillRect(0, 0, w, h)
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${i % 2 ? '120,80,40' : '255,235,190'},.07)`; g.fillRect(w * (i * 0.618 % 1), h * (i * 0.377 % 1), w * 0.09, h * 0.12) }
    const RED = '#a8452f', BLUE = '#3f6f88', INK = '#5a3820', OCHRE = '#c98a28', rows = what === 'way' ? 1 : 4, s = h / rows
    const small = [
      (x, y, r) => { g.beginPath(); g.arc(x, y, r * 0.5, 0, 7); g.fill() },
      (x, y, r) => { g.beginPath(); g.moveTo(x - r * 0.8, y); for (let k = 1; k <= 6; k++) g.lineTo(x - r * 0.8 + k * r * 0.27, y + (k % 2 ? -1 : 1) * r * 0.22); g.stroke() },
      (x, y, r) => bone(g, x, y, r * 1.2, 0.5, g.fillStyle),
      (x, y, r) => { g.beginPath(); g.ellipse(x, y, r * 0.7, r * 0.36, 0, 0, 7); g.stroke(); g.beginPath(); g.arc(x, y, r * 0.2, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + r * 0.1, y + r * 0.35); g.lineTo(x + r * 0.35, y + r * 0.8); g.stroke() },
      (x, y, r) => { g.fillRect(x - r * 0.3, y + r * 0.1, r * 0.6, r * 0.5); for (let k = -1; k < 2; k++) { g.beginPath(); g.arc(x + k * r * 0.34, y - r * 0.25, r * 0.17, 0, 7); g.fill() } },
      (x, y, r) => { g.beginPath(); g.moveTo(x - r * 0.6, y + r * 0.5); g.lineTo(x, y - r * 0.6); g.lineTo(x + r * 0.6, y + r * 0.5); g.closePath(); g.stroke() },
      (x, y, r) => { for (let k = -1; k < 2; k++) g.fillRect(x + k * r * 0.35 - r * 0.07, y - r * 0.5, r * 0.14, r) },
      (x, y, r) => { g.beginPath(); g.arc(x, y - r * 0.3, r * 0.27, 0, 7); g.stroke(); g.fillRect(x - r * 0.06, y, r * 0.12, r * 0.65); g.fillRect(x - r * 0.4, y + r * 0.12, r * 0.8, r * 0.12) }
    ]
    // Cut into the stone itself, one below the other: dark where it is deep, light on its lower edge.
    if (what.startsWith('carved')) {
      g.fillStyle = '#' + what.slice(7); g.fillRect(0, 0, w, h)
      const n = max(1, Math.round(h / w)), r = min(w, h / n) * 0.54
      g.lineWidth = r * 0.13; g.lineCap = g.lineJoin = 'round'
      for (const [colour, off] of [['rgba(255,240,205,.75)', 0.05], ['#94703f', 0]]) { g.strokeStyle = colour; g.strokeRect(r * (0.1 + off), r * (0.1 + off), w - r * 0.2, h - r * 0.2) }
      for (const [colour, off] of [['rgba(255,240,205,.75)', 0.05], ['#7a5532', 0]]) for (let i = 0; i < n; i++) { g.fillStyle = g.strokeStyle = colour; small[i * 5 % small.length](w / 2 + off * r, (i + 0.5) * h / n + off * r, r) }
      return
    }
    // A dog from the side, upright, paws ahead: the way one drew them then.
    const dog = (x, y, r, kilt, holds) => {
      g.fillStyle = INK
      g.beginPath(); g.moveTo(x - r * 0.12, y - r * 0.52); g.lineTo(x - r * 0.2, y - r * 1.02); g.lineTo(x + r * 0.04, y - r * 0.7); g.lineTo(x + r * 0.38, y - r * 0.52); g.lineTo(x + r * 0.34, y - r * 0.42); g.lineTo(x + r * 0.08, y - r * 0.38); g.closePath(); g.fill()
      g.beginPath(); g.moveTo(x - r * 0.2, y - r * 0.38); g.lineTo(x + r * 0.2, y - r * 0.38); g.lineTo(x + r * 0.1, y + r * 0.1); g.lineTo(x - r * 0.12, y + r * 0.1); g.fill()
      g.lineWidth = r * 0.08; g.strokeStyle = INK
      for (const [a, b] of [[-0.22, 0.02], [0.24, 0.05]]) { g.beginPath(); g.moveTo(x + b * r, y + r * 0.1); g.lineTo(x + a * r, y + r * 0.8); g.lineTo(x + (a + 0.16) * r, y + r * 0.8); g.stroke() }
      g.beginPath(); g.moveTo(x + r * 0.12, y - r * 0.28); g.lineTo(x + r * 0.38, y - r * 0.12); g.lineTo(x + r * 0.6, y - r * 0.3); g.stroke(); g.beginPath(); g.arc(x - r * 0.3, y - r * 0.02, r * 0.2, 0.2, 2.6); g.stroke()
      g.fillStyle = kilt; g.beginPath(); g.moveTo(x - r * 0.14, y + r * 0.04); g.lineTo(x + r * 0.12, y + r * 0.04); g.lineTo(x + r * 0.26, y + r * 0.42); g.lineTo(x - r * 0.18, y + r * 0.42); g.fill()
      if (holds) bone(g, x + r * 0.68, y - r * 0.4, r * 0.42, -0.7, '#f3e2b8'); else { g.fillStyle = RED; g.beginPath(); g.arc(x + r * 0.7, y - r * 0.38, r * 0.13, 0, 7); g.fill() }
    }
    g.lineCap = g.lineJoin = 'round'
    for (let row = 0; row < rows; row++) {
      if (rows > 1 && (row === 1 || row === 2)) continue
      const n = Math.floor(w / (s * 0.95))
      for (let i = 0; i < n; i++) { g.fillStyle = g.strokeStyle = [INK, RED, BLUE, INK, OCHRE][(i * 3 + row) % 5]; g.lineWidth = s * 0.06; small[(i * 5 + row * 3 + (what === 'sun' ? 2 : 0)) % small.length]((i + 0.5) * w / n, (row + 0.5) * s, s * 0.52) }
    }
    if (rows > 1) {
      g.fillStyle = INK; for (const y of [0.27, 0.73]) g.fillRect(0, h * y - 1, w, h * 0.012)
      for (let i = 0; i < 8; i++) if (what !== 'sun' || i !== 4) dog(w * (0.07 + i * 0.12), h * 0.51, h * 0.21, [RED, BLUE, OCHRE][i % 3], (i + (what === 'sun')) % 2)
      if (what === 'sun') { g.strokeStyle = g.fillStyle = OCHRE; g.lineWidth = h * 0.014; for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(w * 0.55, h * 0.5); g.lineTo(w * 0.55 + h * 0.2 * cos(i * PI / 7), h * 0.5 + h * 0.2 * sin(i * PI / 7)); g.stroke() } head(g, w * 0.55, h * 0.52, h * 0.085, '#e8b84a', INK) }
    }
  },
  poster(g, w, h, what) { POSTERS[what](g, w, h, min(w, h * 0.72)) }
}
