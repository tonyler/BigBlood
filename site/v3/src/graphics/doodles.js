// What the signs and posters of the valley are drawn from: Huahuas, bones, stars, and colours lighter or darker than others.
const { PI, max, min, round, sin, cos } = Math

const parts = c => [1, 3, 5].map(i => parseInt(c.length === 4 ? c[(i + 1) / 2].repeat(2) : c.slice(i, i + 2), 16))
// `k` from -1, nearly night, to 1, white; `a`: how thick the paint is.
export const tone = (colour, k = 0, a = 1) => `rgba(${parts(colour).map((v, i) => round(v + ((k > 0 ? 255 : [24, 14, 26][i]) - v) * min(1, k < 0 ? -k : k))).join()},${a})`
// The same as #rrggbb, for whoever wants to change it again.
export const shade = (colour, k) => '#' + tone(colour, k).match(/\d+/g).slice(0, 3).map(v => (+v).toString(16).padStart(2, '0')).join('')
// How light it is, how much colour is in it and which, each 0 to 1.
export function hue(colour) {
  const [r, g, b] = parts(colour).map(v => v / 255), most = max(r, g, b), least = min(r, g, b), d = most - least
  return { light: (most + least) / 2, rich: most ? d / most : 0, turn: d ? ((most === r ? (g - b) / d + 6 : most === g ? (b - r) / d + 2 : (r - g) / d + 4) % 6) / 6 : 0 }
}
// Numbers that look like chance, the same ones for the same words.
export const chance = text => { let s = 7; for (const c of String(text)) s = s * 31 + c.charCodeAt(0) >>> 0; return () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 2 ** 32 }
export const ring = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7) }
// A board with round corners, as a path.
export function board(g, x, y, w, h, r = 0) {
  r = min(r, w / 2, h / 2)
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath()
}
// From one colour to the next, from (x, y) to (u, v).
export const blend = (g, x, y, u, v, ...colours) => { const b = g.createLinearGradient(x, y, u, v); colours.forEach((c, i) => b.addColorStop(i / (colours.length - 1), c)); return b }

// A Huahua's head, the way everybody draws it here: round, with two huge ears.
export function head(g, x, y, r, coat = '#f2c14e', line = '#3a2230') {
  g.lineWidth = r * 0.09; g.strokeStyle = line; g.lineJoin = 'round'
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(x + s * r * 0.25, y - r * 0.75); g.quadraticCurveTo(x + s * r * 0.75, y - r * 2.1, x + s * r * 1.35, y - r * 1.75); g.quadraticCurveTo(x + s * r * 1.5, y - r * 0.9, x + s * r * 0.9, y - r * 0.25); g.closePath()
    g.fillStyle = coat; g.fill(); g.stroke()
  }
  g.beginPath(); g.ellipse(x, y, r * 1.05, r * 0.95, 0, 0, 7); g.fillStyle = coat; g.fill(); g.stroke()
  g.beginPath(); g.ellipse(x, y + r * 0.45, r * 0.5, r * 0.36, 0, 0, 7); g.fillStyle = '#fff3dc'; g.fill()
  for (const s of [-1, 1]) {
    g.beginPath(); g.arc(x + s * r * 0.44, y - r * 0.02, r * 0.26, 0, 7); g.fillStyle = '#241620'; g.fill()
    g.beginPath(); g.arc(x + s * r * 0.44 + r * 0.08, y - r * 0.12, r * 0.09, 0, 7); g.fillStyle = '#fff'; g.fill()
  }
  g.beginPath(); g.ellipse(x, y + r * 0.27, r * 0.13, r * 0.09, 0, 0, 7); g.fillStyle = line; g.fill()
  g.lineWidth = r * 0.06; g.beginPath(); g.arc(x - r * 0.12, y + r * 0.4, r * 0.12, 0, PI); g.arc(x + r * 0.12, y + r * 0.4, r * 0.12, PI, 0, true); g.stroke()
}
export function bone(g, x, y, l, a, colour) {
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = colour
  g.fillRect(-l / 2, -l * 0.09, l, l * 0.18)
  for (const s of [-1, 1]) for (const t of [-1, 1]) { g.beginPath(); g.arc(s * l / 2, t * l * 0.12, l * 0.14, 0, 7); g.fill() }
  g.restore()
}
export function star(g, x, y, r, colour) {
  g.fillStyle = colour; g.beginPath()
  for (let i = 0; i < 10; i++) g.lineTo(x + (i % 2 ? 0.45 : 1) * r * sin(i * PI / 5), y - (i % 2 ? 0.45 : 1) * r * cos(i * PI / 5))
  g.fill()
}
