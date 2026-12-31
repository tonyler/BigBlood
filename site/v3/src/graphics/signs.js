// Paints every sign of the valley: each on its own material, with lettering that suits it. A sign says with `as`
// what it is made of and with `font` how it is written; the many that say neither are given both by their colours.
import { blend, board, bone, chance, hue, ring, shade, star, tone } from './doodles.js'
import { lay, span, write } from './letters.js'
import { PICTURES } from './pictures.js'

const { PI, ceil, max, min } = Math
// All the measures below are metres on the real board, `m` points each, so that a sign looks the same however sharp it is painted.
const fill = (g, colour, x, y, w, h) => { g.fillStyle = colour; g.fillRect(x, y, w, h) }
const stroke = (g, colour, wide) => { g.strokeStyle = colour; g.lineWidth = wide; g.stroke() }

// Long thin lines, darker and lighter: the grain of wood, the threads of a cloth, scratches.
function grain(g, x, y, w, h, colour, m, rnd, how = 1) {
  const n = min(70, ceil(h / m / 0.014))
  g.lineCap = 'round'
  for (let i = 0; i < n; i++) {
    const a = x + rnd() * w * 0.6 - w * 0.2, l = w * (0.3 + 0.8 * rnd()), b = y + rnd() * h, s = (rnd() - 0.5) * 0.02 * m
    g.beginPath(); g.moveTo(max(x, a), b); g.quadraticCurveTo(a + l / 2, b + s * 2, min(x + w, a + l), b + s)
    stroke(g, tone(colour, rnd() < 0.62 ? -0.6 : 0.5, (0.08 + 0.2 * rnd()) * how), (0.002 + 0.006 * rnd()) * m)
  }
}
// Boards beside each other, each a little different, with knots and nails.
function planks(g, w, h, colour, m, rnd, { wide = 0.21, nails = true } = {}) {
  const n = max(1, Math.round(h / m / wide)), high = h / n
  for (let i = 0; i < n; i++) {
    const y = i * high, own = tone(colour, (rnd() - 0.55) * 0.28)
    fill(g, own, 0, y, w, high + 1); fill(g, blend(g, 0, y, 0, y + high, tone(colour, 0.5, 0.28), tone(colour, 0.2, 0), tone(colour, -0.6, 0.3)), 0, y, w, high)
    grain(g, 0, y, w, high, colour, m, rnd)
    if (rnd() < 0.7) { const x = w * (0.08 + 0.84 * rnd()), b = y + high * (0.3 + 0.4 * rnd()), r = min(high * 0.16, 0.022 * m); for (const k of [1.7, 1.25, 0.7]) { g.beginPath(); g.ellipse(x, b, r * k * 1.5, r * k, 0, 0, 7); if (k < 1) { g.fillStyle = tone(colour, -0.6, 0.7); g.fill() } else stroke(g, tone(colour, -0.55, 0.4), 0.004 * m) } }
    if (i) { fill(g, tone(colour, -0.85, 0.75), 0, y - 0.004 * m, w, 0.009 * m); fill(g, tone(colour, 0.5, 0.35), 0, y + 0.005 * m, w, 0.004 * m) }
    if (nails && high > 0.09 * m) for (const x of [0.045, w / m - 0.045]) knob(g, x * m, y + high / 2, 0.009 * m, '#6a6470')
  }
}
// Something round that sticks out: a nail, a screw, a rivet, a bulb.
function knob(g, x, y, r, colour) {
  ring(g, x, y + r * 0.35, r * 1.15); g.fillStyle = 'rgba(20,12,20,.45)'; g.fill()
  ring(g, x, y, r); g.fillStyle = tone(colour, -0.1); g.fill(); ring(g, x - r * 0.25, y - r * 0.3, r * 0.45); g.fillStyle = tone(colour, 0.55); g.fill()
}
const corners = (w, h, d, each) => { for (const x of [d, w - d]) for (const y of h > d * 5 ? [d, h - d] : [h / 2]) each(x, y) }
// A moulding of four mitred strips, `e` wide: light from above, and its shadow on the board.
function frame(g, w, h, e, colour, m) {
  const strip = (k, ...p) => { g.fillStyle = tone(colour, k); g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.fill() }
  fill(g, blend(g, 0, e, 0, e + 0.03 * m, 'rgba(20,10,20,.42)', 'rgba(20,10,20,0)'), e, e, w - 2 * e, 0.03 * m); fill(g, blend(g, e, 0, e + 0.02 * m, 0, 'rgba(20,10,20,.3)', 'rgba(20,10,20,0)'), e, e, 0.02 * m, h - 2 * e)
  strip(0.26, 0, 0, w, 0, w - e, e, e, e); strip(-0.02, 0, 0, e, e, e, h - e, 0, h); strip(-0.12, w, 0, w - e, e, w - e, h - e, w, h); strip(-0.34, 0, h, e, h - e, w - e, h - e, w, h)
  g.strokeStyle = tone(colour, 0.55, 0.7); g.lineWidth = e * 0.12; g.strokeRect(e * 0.3, e * 0.3, w - e * 0.6, h - e * 0.6)
  g.strokeStyle = tone(colour, -0.75, 0.8); g.strokeRect(e, e, w - 2 * e, h - 2 * e)
}
// A thin line around the board with the corners taken in, as sign writers love it.
function line(g, w, h, d, r, colour, wide) {
  g.beginPath()
  for (const [x, y, a] of [[w - d, d, PI], [w - d, h - d, 1.5 * PI], [d, h - d, 0], [d, d, 0.5 * PI]]) g.arc(x, y, r, a, a - PI / 2, true)
  g.closePath(); stroke(g, colour, wide)
}
// Letters that stand out: their side, step by step, then their face, then the light on its upper half.
function raised(g, lines, face, side, { deep = 0.07, light = 0.35, rim = 0, lean = 0.35 } = {}) {
  const s = lines[0].size, d = s * deep, n = max(1, min(10, ceil(d)))
  g.fillStyle = 'rgba(18,8,18,.30)'; write(g, lines, { dx: d * (lean + 0.5), dy: d * 1.7 })
  g.fillStyle = side; for (let i = n; i > 0; i--) write(g, lines, { dx: d * lean * i / n, dy: d * i / n })
  if (rim) { g.strokeStyle = side; write(g, lines, { line: s * rim }) }
  for (const l of lines) { g.fillStyle = blend(g, 0, l.y - 0.74 * l.size, 0, l.y + 0.05 * l.size, tone(face, light), tone(face, 0), tone(face, -light * 0.45)); write(g, [l]) }
}
// Letters cut into it: the upper edge lies in the shadow, the lower one catches the light.
function sunk(g, lines, colour, paper, deep = 0.035) {
  const d = lines[0].size * deep
  g.fillStyle = tone(paper, 0.75, 0.9); write(g, lines, { dx: d * 0.5, dy: d }); g.fillStyle = tone(paper, -0.8, 0.9); write(g, lines, { dx: -d * 0.4, dy: -d * 0.8 }); g.fillStyle = colour; write(g, lines)
}
// Letters of light: the glow around, the glass, and the white inside of it.
function glowing(g, lines, colour, thin = 0.05) {
  const s = lines[0].size
  g.save(); g.shadowColor = colour; g.fillStyle = tone(colour, -0.25)
  for (const k of [0.5, 0.22]) { g.shadowBlur = s * k; write(g, lines) }
  g.restore(); g.fillStyle = tone(colour, 0.12); write(g, lines); g.fillStyle = tone(colour, 0.78); write(g, lines); g.strokeStyle = tone(colour, 0.06); write(g, lines, { line: s * thin })
}
// A tube of light along a path: call it with the path drawn.
const tubed = (g, colour, wide) => { g.save(); g.shadowColor = colour; g.shadowBlur = wide * 5; stroke(g, colour, wide); g.shadowBlur = wide * 2; stroke(g, colour, wide); g.restore(); stroke(g, tone(colour, 0.7), wide * 0.42) }
// Old paint: small places where it came off, mostly at the edges.
function worn(g, w, h, m, rnd, colour, n = 14) {
  for (let i = 0; i < n; i++) {
    const s = rnd() < 0.5, x = s ? rnd() * w : (rnd() < 0.5 ? 0.03 : w / m - 0.03) * m + (rnd() - 0.5) * 0.05 * m, y = s ? (rnd() < 0.5 ? 0.015 : h / m - 0.015) * m : rnd() * h, r = (0.004 + 0.012 * rnd()) * m
    g.beginPath(); for (let k = 0; k < 7; k++) g.lineTo(x + Math.cos(k * 0.9) * r * (0.6 + rnd()), y + Math.sin(k * 0.9) * r * (0.5 + 0.7 * rnd())); g.fillStyle = tone(colour, 0, 0.75); g.fill()
  }
}
const specks = (g, w, h, m, rnd, n, colours, r = 0.004) => { for (let i = 0; i < n; i++) fill(g, colours[i % colours.length], rnd() * w, rnd() * h, r * m * (0.5 + rnd()), r * m * (0.5 + rnd())) }

// What a board gives its words: how wide the edge is, and the words laid into the rest.
const edge = (w, h, m, most = 0.045) => min(h * 0.11, w * 0.06, most * m)
const words = (g, s, w, h, m, font, d, { high = 0.8, wide = 0.94, up = 0 } = {}) => lay(g, s.text, s.font ?? font, w / 2, h / 2 + up * h, (w - 2 * d) * wide, (h - 2 * d) * high, s.size ? s.size * m / 0.72 : Infinity)
// A small thing left and right of short words, when there is room for it.
function beside(g, lines, w, h, d, each) {
  const long = max(...lines.map(l => span(g, l))), room = (w - long) / 2 - d
  if (lines.length < 3 && room > h * 0.42) for (const s of [-1, 1]) each(w / 2 + s * (long / 2 + min(room * 0.5, h * 0.62)), h / 2, min(h * 0.2, room * 0.3))
}

const MADE = {
  // A sign writer's board: one good coat of paint, a moulding, a fine line, letters with a shade.
  brush(g, s, w, h, m, rnd) {
    const e = edge(w, h, m), { light } = hue(s.paper), dark = light < 0.5
    fill(g, blend(g, 0, 0, 0, h, tone(s.paper, 0.1), tone(s.paper, -0.12)), 0, 0, w, h); grain(g, 0, 0, w, h, s.paper, m, rnd, 0.45)
    line(g, w, h, e * 1.75, e * 0.7, tone(s.ink, 0, 0.75), max(1, e * 0.16)); frame(g, w, h, e, dark ? shade(s.paper, -0.3) : s.ink, m); worn(g, w, h, m, rnd, shade(s.paper, dark ? 0.35 : -0.4), 8)
    const l = words(g, s, w, h, m, 'brush', e * 2.2, { high: 0.86 }); raised(g, l, s.ink, tone(s.paper, dark ? -0.7 : -0.45), { deep: 0.055, light: dark ? 0.3 : 0.12 })
    beside(g, l, w, h, e * 2, (x, y, r) => bone(g, x, y, r * 1.7, -0.5, tone(s.ink, -0.08)))
  },
  // Glass tubes on dark enamel, held by a rim of steel.
  tube(g, s, w, h, m, rnd) {
    const e = edge(w, h, m, 0.05); fill(g, blend(g, 0, 0, 0, h, tone(s.paper, 0.14), tone(s.paper, -0.35)), 0, 0, w, h)
    const l = words(g, s, w, h, m, 'tube', e * 2, { high: s.font === 'diner' ? 0.77 : 1.02 }), x = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.5); x.addColorStop(0, tone(s.ink, 0, 0.26)); x.addColorStop(1, tone(s.ink, 0, 0)); fill(g, x, 0, 0, w, h)
    board(g, e * 1.7, e * 1.7, w - e * 3.4, h - e * 3.4, e * 1.6); tubed(g, s.second ?? '#7fe0ff', max(1, e * 0.3))
    g.fillStyle = 'rgba(8,4,12,.55)'; write(g, l, { dx: l[0].size * 0.05, dy: l[0].size * 0.09 }); glowing(g, l, s.ink); frame(g, w, h, e, '#a9b0bc', m)
    beside(g, l, w, h, e * 2, (x, y, r) => { star(g, x, y, r, 'rgba(0,0,0,0)'); tubed(g, s.second ?? '#7fe0ff', max(1, e * 0.3)) })
  },
  // The club: lines of light inside each other.
  lines(g, s, w, h, m) {
    const e = edge(w, h, m, 0.05); fill(g, blend(g, 0, 0, 0, h, tone(s.paper, 0.06), tone(s.paper, -0.55)), 0, 0, w, h)
    const l = words(g, s, w, h, m, 'lines', e * 3.2, { high: 0.9 })
    for (const [d, c] of [[1.5, s.ink], [2.3, '#6fe0ff']]) { board(g, e * d, e * d, w - e * d * 2, h - e * d * 2, h * 0.2); tubed(g, c, max(1, e * 0.24)) }
    g.save(); g.shadowColor = s.ink; for (const k of [0.5, 0.2]) { g.shadowBlur = l[0].size * k; g.fillStyle = s.ink; write(g, l) } g.restore(); g.fillStyle = tone(s.ink, 0.45); write(g, l)
  },
  // The theatre: velvet, gilded letters, and a row of bulbs all the way around.
  stage(g, s, w, h, m) {
    const e = min(h * 0.16, 0.12 * m), folds = max(8, Math.round(w / m / 0.16))
    for (let i = 0; i < folds; i++) fill(g, blend(g, i * w / folds, 0, (i + 1) * w / folds, 0, tone(s.paper, -0.4), tone(s.paper, 0.13), tone(s.paper, -0.5)), i * w / folds, 0, w / folds + 1, h)
    fill(g, blend(g, 0, 0, 0, h, 'rgba(10,0,8,.35)', 'rgba(255,210,150,.10)', 'rgba(10,0,8,.45)'), 0, 0, w, h); frame(g, w, h, e, '#a8742c', m)
    const l = words(g, s, w, h, m, 'stage', e * 1.25, { high: 0.84 }); raised(g, l, s.ink, '#7a4a1a', { deep: 0.06, light: 0.5 })
    const bulb = (x, y) => { const c = g.createRadialGradient(x, y, 0, x, y, e * 0.95); c.addColorStop(0, 'rgba(255,226,150,.75)'); c.addColorStop(1, 'rgba(255,200,110,0)'); fill(g, c, x - e, y - e, e * 2, e * 2); ring(g, x, y, e * 0.27); g.fillStyle = '#fff6d8'; g.fill() }
    const across = max(2, Math.round(w / e / 2)), down = max(1, Math.round(h / e / 2)); for (let i = 0; i <= across; i++) for (const y of [e / 2, h - e / 2]) bulb(e / 2 + i * (w - e) / across, y); for (let i = 1; i < down; i++) for (const x of [e / 2, w - e / 2]) bulb(x, e / 2 + i * (h - e) / down)
  },
  // Cast letters bolted to a painted sheet of steel.
  steel(g, s, w, h, m, rnd) {
    fill(g, blend(g, 0, 0, w * 0.3, h, tone(s.paper, 0.22), tone(s.paper, 0), tone(s.paper, -0.25)), 0, 0, w, h); grain(g, 0, 0, w, h, s.paper, m, rnd, 0.3)
    const e = edge(w, h, m, 0.05); board(g, e * 0.9, e * 0.9, w - e * 1.8, h - e * 1.8, e); stroke(g, tone(s.paper, -0.5, 0.8), e * 0.3); board(g, e * 0.9, e * 1.1, w - e * 1.8, h - e * 1.8, e); stroke(g, tone(s.paper, 0.5, 0.45), e * 0.12)
    const l = words(g, s, w, h, m, 'slab', e * 1.8, { high: 0.92 }); raised(g, l, s.ink, shade(s.ink, -0.55), { deep: 0.1, light: 0.5 })
    corners(w, h, min(e * 1.9, h * 0.2), (x, y) => knob(g, x, y, min(0.014 * m, e * 0.5), '#c8ccd4')); worn(g, w, h, m, rnd, '#5a4640', 10)
  },
  // Cut into stone, and the edge of the stone worn round.
  stone(g, s, w, h, m, rnd) {
    fill(g, s.paper, 0, 0, w, h); for (let i = 0; i < 26; i++) { const x = rnd() * w, y = rnd() * h, r = (0.1 + 0.25 * rnd()) * m, c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, tone(s.paper, i % 2 ? 0.4 : -0.35, 0.24)); c.addColorStop(1, tone(s.paper, i % 2 ? 0.4 : -0.35, 0)); fill(g, c, x - r, y - r, r * 2, r * 2) }
    specks(g, w, h, m, rnd, min(260, ceil(w * h / m / m * 110)), [tone(s.paper, -0.5, 0.35), tone(s.paper, 0.7, 0.4)], 0.006)
    g.strokeStyle = tone(s.paper, -0.5, 0.28); for (let i = 0; i < 2; i++) { let x = rnd() * w, y = rnd() < 0.5 ? 0 : h; const way = y ? -1 : 1; g.lineWidth = 0.004 * m; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x += (rnd() - 0.5) * 0.09 * m, y += way * 0.035 * m * rnd()); g.stroke() }
    const e = edge(w, h, m, 0.05); frame(g, w, h, e, s.paper, m); const l = words(g, s, w, h, m, 'carved', e * 1.6, { high: 0.86 }); sunk(g, l, s.ink, s.paper)
    beside(g, l, w, h, e * 2, (x, y, r) => { bone(g, x, y + r * 0.1, r * 1.8, 0, tone(s.paper, 0.75)); bone(g, x, y, r * 1.8, 0, s.ink) })
  },
  // Somebody has been here with a paint gun.
  splat(g, s, w, h, m, rnd) {
    const e = edge(w, h, m, 0.05), l = words(g, s, w, h, m, 'round', e * 1.8, { high: 0.86 }), all = ['#ff6a4a', '#ffc83a', '#4ac8e8', '#ff7ac0', '#8ad85a']
    fill(g, blend(g, 0, 0, 0, h, tone(s.paper, 0.1), tone(s.paper, -0.3)), 0, 0, w, h); grain(g, 0, 0, w, h, s.paper, m, rnd, 0.5)
    for (let i = 0, n = Math.round(w / h * 1.6); i < n; i++) {
      const x = (i + rnd()) * w / n, y = (i % 2 ? 0.12 + 0.2 * rnd() : 0.7 + 0.25 * rnd()) * h, r = h * (0.13 + 0.2 * rnd()), colour = all[(i * 2 + (rnd() * 2 | 0)) % 5], arms = 9 + (rnd() * 5 | 0)
      g.fillStyle = colour; g.beginPath(); g.arc(x, y, r * 0.7, 0, 7); g.fill()
      for (let k = 0; k < arms; k++) { const a = k / arms * 6.283 + rnd() * 0.4, d = r * (0.75 + 0.75 * rnd()), q = r * (0.1 + 0.16 * rnd()); g.beginPath(); g.moveTo(x + Math.cos(a - 0.22) * r * 0.6, y + Math.sin(a - 0.22) * r * 0.6); g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); g.lineTo(x + Math.cos(a + 0.22) * r * 0.6, y + Math.sin(a + 0.22) * r * 0.6); g.fill(); ring(g, x + Math.cos(a) * d, y + Math.sin(a) * d, q); g.fill() }
      g.beginPath(); g.ellipse(x - r * 0.2, y - r * 0.28, r * 0.26, r * 0.1, -0.6, 0, 7); g.fillStyle = tone(colour, 0.6, 0.7); g.fill()
    }
    raised(g, l, s.ink, '#1c1822', { deep: 0.07, light: 0.2, rim: 0.17 }); frame(g, w, h, e, '#c8a060', m)
  },
  // Fast: slanted stripes, a chequered edge, chrome.
  speed(g, s, w, h, m) {
    fill(g, blend(g, 0, 0, 0, h, tone(s.paper, 0.16), tone(s.paper, -0.3)), 0, 0, w, h)
    const c = h * 0.13, slant = (x, a, colour) => { g.fillStyle = colour; g.beginPath(); g.moveTo(x + h * 0.4, 0); g.lineTo(x + a + h * 0.4, 0); g.lineTo(x + a, h); g.lineTo(x, h); g.fill() }
    const l = words(g, s, w, h, m, 'speed', c * 1.5, { high: 0.86, wide: 0.86 }), long = max(...l.map(l => span(g, l))), room = (w - long) / 2
    ;[[0.86, 0.2], [0.58, 0.13], [0.36, 0.07]].forEach(([at, a], i) => { if (room > h * 0.35) { slant(room * at - h * 0.45, h * a, tone(s.ink, 0, 0.95 - i * 0.25)); slant(w - room * at + h * 0.05 - h * a, h * a, tone(s.ink, 0, 0.95 - i * 0.25)) } })
    for (let i = 0; i < w / c; i++) for (let k = 0; k < 2; k++) for (const y of [0, h - c]) fill(g, (i + k) % 2 ? '#f6f2e6' : '#1c1a22', i * c, y + k * c / 2, c + 1, c / 2 + 0.5)
    raised(g, l, s.ink, '#16121c', { deep: 0.07, light: 0.6, rim: 0.09, lean: 0.8 })
  },
  // A slate and a piece of chalk.
  chalk(g, s, w, h, m, rnd) {
    fill(g, s.paper, 0, 0, w, h); for (let i = 0; i < 12; i++) { g.save(); g.translate(rnd() * w, rnd() * h); g.rotate((rnd() - 0.5) * 0.7); g.beginPath(); g.ellipse(0, 0, w * (0.1 + 0.2 * rnd()), h * (0.05 + 0.1 * rnd()), 0, 0, 7); g.fillStyle = 'rgba(255,255,255,.035)'; g.fill(); g.restore() }
    const e = edge(w, h, m, 0.05), l = words(g, s, w, h, m, 'paw', e * 1.7, { high: 0.9 }); g.fillStyle = tone(s.ink, 0.1, 0.92); write(g, l); g.strokeStyle = tone(s.ink, 0.1, 0.35); write(g, l, { line: l[0].size * 0.035 })
    // Chalk only stays on the high points of the slate.
    const top = l[0].y - l[0].size * 0.8, foot = l[l.length - 1].y + l[0].size * 0.2, n = min(900, ceil(w * (foot - top) / m / m * 1500)); g.fillStyle = tone(s.paper, 0, 0.8)
    for (let i = 0; i < n; i++) { const r = 0.004 * m * (0.5 + rnd()); g.fillRect(rnd() * w, top + rnd() * (foot - top), r * 1.6, r) }
    if (s.under !== 0 && l.length === 1) { const b = l[0].y + l[0].size * 0.14, x = span(g, l[0]) / 2; if (b < h - e * 1.4) { g.beginPath(); g.moveTo(w / 2 - x * 0.7, b); g.quadraticCurveTo(w / 2, b - l[0].size * 0.05, w / 2 + x * 0.75, b - l[0].size * 0.02); stroke(g, tone(s.ink, 0, 0.7), l[0].size * 0.035) } }
    frame(g, w, h, e, '#a8713f', m)
  },
  // Raw boards. Dark words are burnt into them, light ones are painted on.
  burnt(g, s, w, h, m, rnd) {
    planks(g, w, h, s.paper, m, rnd, { wide: 0.24 }); fill(g, blend(g, 0, 0, w, 0, 'rgba(30,14,10,.32)', 'rgba(30,14,10,0)', 'rgba(30,14,10,0)', 'rgba(30,14,10,0)', 'rgba(30,14,10,.32)'), 0, 0, w, h)
    const e = edge(w, h, m, 0.03), l = words(g, s, w, h, m, 'cave', e * 1.5, { high: 0.88, wide: 0.88 })
    if (hue(s.ink).light < hue(s.paper).light) { g.save(); g.shadowColor = 'rgba(60,24,8,.9)'; g.shadowBlur = l[0].size * 0.16; g.fillStyle = tone(s.ink, -0.1, 0.9); write(g, l); g.restore(); g.fillStyle = tone(s.ink, -0.35); write(g, l) } else raised(g, l, s.ink, tone(s.paper, -0.75), { deep: 0.05, light: 0.1 })
    fill(g, tone(s.paper, 0.5, 0.35), 0, 0, w, 0.006 * m); fill(g, tone(s.paper, -0.8, 0.5), 0, h - 0.008 * m, w, 0.008 * m)
  },
  // Sewn on, as on a jersey: a seam all around, letters with a border.
  sport(g, s, w, h, m, rnd) {
    fill(g, s.paper, 0, 0, w, h); g.fillStyle = tone(s.paper, -0.4, 0.16); const p = 0.02 * m; if (p > 2.5) for (let y = 0; y < h; y += p) for (let x = (y / p & 1) * p / 2; x < w; x += p) g.fillRect(x, y, p * 0.35, p * 0.35)
    fill(g, blend(g, 0, 0, w * 0.2, h, 'rgba(255,255,255,.16)', 'rgba(255,255,255,0)', 'rgba(20,10,30,.22)'), 0, 0, w, h)
    const e = edge(w, h, m, 0.05), side = shade(s.paper, -0.6); fill(g, tone(s.ink, -0.06), 0, 0, w, e * 0.8); fill(g, tone(s.ink, -0.14), 0, h - e * 0.8, w, e * 0.8)
    g.setLineDash([0.03 * m, 0.016 * m]); g.beginPath(); for (const y of [e * 1.25, h - e * 1.25]) { g.moveTo(0, y); g.lineTo(w, y) } stroke(g, tone(s.ink, 0, 0.8), 0.007 * m); g.setLineDash([])
    const l = words(g, s, w, h, m, 'slab', e * 1.9, { high: 0.86 }), z = l[0].size; g.strokeStyle = side; write(g, l, { line: z * 0.2, dy: z * 0.03 }); g.strokeStyle = tone(s.ink, 0.4); write(g, l, { line: z * 0.12 }); g.strokeStyle = side; write(g, l, { line: z * 0.045 }); g.fillStyle = s.ink; write(g, l)
    beside(g, l, w, h, e * 2, (x, y, r) => star(g, x, y, r, s.ink))
  },
  // Sheet metal, a stencil and a spray can: whoever wrote this meant it.
  stencil(g, s, w, h, m, rnd) {
    fill(g, blend(g, 0, 0, w * 0.4, h, tone(s.paper, 0.14), tone(s.paper, -0.14)), 0, 0, w, h); grain(g, 0, 0, w, h, s.paper, m, rnd, 0.35)
    const e = min(h * 0.12, 0.07 * m), yellow = hue(s.paper).light > 0.45, a = yellow ? '#2a2026' : '#f6eed8', b = yellow ? s.paper : shade(s.paper, -0.35)
    for (const y of [0, h - e]) { g.save(); g.beginPath(); g.rect(0, y, w, e); g.clip(); fill(g, b, 0, y, w, e); g.fillStyle = a; for (let x = -e; x < w + e; x += e * 2) { g.beginPath(); g.moveTo(x, y + e); g.lineTo(x + e, y); g.lineTo(x + e * 2, y); g.lineTo(x + e, y + e); g.fill() } g.restore(); fill(g, 'rgba(20,10,16,.55)', 0, y ? y - 0.004 * m : e, w, 0.006 * m) }
    const l = words(g, s, w, h, m, 'stencil', e * 1.3, { high: 0.86 }); g.save(); g.shadowColor = s.ink; g.shadowBlur = l[0].size * 0.07; g.fillStyle = tone(s.ink, 0, 0.92); write(g, l); g.restore()
    corners(w, h, e * 1.75, (x, y) => { const c = g.createRadialGradient(x, y, 0, x, y + 0.03 * m, 0.07 * m); c.addColorStop(0, 'rgba(120,60,24,.6)'); c.addColorStop(1, 'rgba(120,60,24,0)'); fill(g, c, x - 0.06 * m, y - 0.03 * m, 0.12 * m, 0.14 * m); knob(g, x, y, 0.012 * m, '#a8a4a8') }); worn(g, w, h, m, rnd, '#7a4a30', 12)
  },
  // A sheet of paper, written by paw, with a strip of tape at the top.
  note(g, s, w, h, m, rnd) {
    fill(g, blend(g, 0, 0, w, h, tone(s.paper, 0.2), tone(s.paper, -0.05), tone(s.paper, -0.1)), 0, 0, w, h); specks(g, w, h, m, rnd, 40, [tone(s.paper, -0.5, 0.16), tone(s.paper, 0.6, 0.5)], 0.007)
    for (const x of [w * (0.3 + 0.1 * rnd())]) { fill(g, tone(s.paper, -0.5, 0.14), x, 0, 0.008 * m, h); fill(g, tone(s.paper, 0.8, 0.7), x + 0.008 * m, 0, 0.007 * m, h) }
    const e = edge(w, h, m, 0.04), l = words(g, s, w, h, m, 'paw', e, { high: 0.86 }); g.fillStyle = s.ink; write(g, l); g.strokeStyle = tone(s.ink, 0, 0.5); write(g, l, { line: l[0].size * 0.03 })
    g.save(); g.translate(w / 2, 0); g.rotate((rnd() - 0.5) * 0.1); fill(g, 'rgba(232,206,140,.75)', -0.09 * m, -0.02 * m, 0.18 * m, min(h * 0.1, 0.045 * m)); g.restore()
    g.strokeStyle = tone(s.paper, -0.5, 0.45); g.lineWidth = 0.006 * m; g.strokeRect(0, 0, w, h)
  },
  // What hangs at the goods: brown card with a rounded frame and two punched holes.
  tag(g, s, w, h, m, rnd) {
    fill(g, blend(g, 0, 0, 0, h, tone(s.paper, 0.16), tone(s.paper, -0.12)), 0, 0, w, h); specks(g, w, h, m, rnd, 26, [tone(s.paper, -0.5, 0.35), tone(s.paper, 0.6, 0.35)], 0.006)
    const e = min(h * 0.1, 0.014 * m); board(g, e, e, w - 2 * e, h - 2 * e, e * 2); stroke(g, tone(s.ink, 0, 0.7), max(1, e * 0.32))
    const room = w > h * 2.6 ? h * 0.42 : 0, l = lay(g, s.text, s.font ?? 'round', w / 2, h / 2, w - e * 5 - room, (h - e * 4) * 0.84); if (room) for (const x of [h * 0.26, w - h * 0.26]) { ring(g, x, h / 2, h * 0.075); g.fillStyle = tone(s.paper, -0.7); g.fill(); stroke(g, tone(s.paper, 0.5), h * 0.03) }
    g.fillStyle = tone(s.paper, 0.6, 0.6); write(g, l, { dy: l[0].size * 0.035 }); g.fillStyle = s.ink; write(g, l)
  },
  // A box of light behind a coloured pane.
  lamp(g, s, w, h, m) {
    const e = edge(w, h, m, 0.04), light = hue(s.paper).light > 0.45, c = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.62); c.addColorStop(0, tone(s.paper, light ? 0.42 : 0.22)); c.addColorStop(0.6, s.paper); c.addColorStop(1, tone(s.paper, -0.3)); fill(g, c, 0, 0, w, h)
    for (let i = 1, n = Math.round(w / m / 0.6); i < n; i++) fill(g, blend(g, w * i / n - 0.06 * m, 0, w * i / n + 0.06 * m, 0, 'rgba(255,255,255,0)', `rgba(255,255,255,${light ? 0.22 : 0.07})`, 'rgba(255,255,255,0)'), w * i / n - 0.06 * m, 0, 0.12 * m, h)
    const l = words(g, s, w, h, m, 'round', e * 1.7, { high: 0.84 }); if (light) { g.fillStyle = tone(s.paper, 0.8, 0.55); write(g, l, { dy: l[0].size * 0.04 }); g.fillStyle = s.ink; write(g, l) } else { g.save(); g.shadowColor = s.ink; g.shadowBlur = l[0].size * 0.35; g.fillStyle = s.ink; write(g, l); g.restore(); g.fillStyle = tone(s.ink, 0.35); write(g, l) }
    frame(g, w, h, e, '#3a3642', m)
  },
  // Hundreds of small lights: words between the rows of a grid.
  dots(g, s, w, h, m) {
    fill(g, s.paper, 0, 0, w, h); const e = edge(w, h, m, 0.04), l = words(g, s, w, h, m, 'block', e * 1.8, { high: 0.88 }), p = 0.0105 * m
    g.save(); g.shadowColor = s.ink; g.shadowBlur = l[0].size * 0.3; g.fillStyle = s.ink; write(g, l); g.restore(); g.fillStyle = tone(s.ink, 0.3); write(g, l)
    // From too far away to tell them apart, the grid only makes the light a little weaker.
    if (p > 2.6) { g.fillStyle = tone(s.paper, -0.3, 0.5); for (let x = e; x < w - e; x += p) g.fillRect(x, e, p * 0.22, h - 2 * e); for (let y = e; y < h - e; y += p) g.fillRect(e, y, w - 2 * e, p * 0.22) } else fill(g, tone(s.paper, -0.3, 0.12), e, e, w - 2 * e, h - 2 * e)
    fill(g, blend(g, 0, 0, w, h, 'rgba(255,255,255,.12)', 'rgba(255,255,255,0)', 'rgba(255,255,255,.04)'), e, e, w - 2 * e, h - 2 * e); frame(g, w, h, e, '#4a4652', m)
  },
  // Engraved, polished, screwed on.
  brass(g, s, w, h, m, rnd) {
    fill(g, blend(g, 0, 0, w, h, tone(s.paper, -0.2), tone(s.paper, 0.45), tone(s.paper, 0), tone(s.paper, 0.35), tone(s.paper, -0.25)), 0, 0, w, h); grain(g, 0, 0, w, h, s.paper, m, rnd, 0.4)
    const e = edge(w, h, m, 0.03); board(g, e, e, w - 2 * e, h - 2 * e, e); stroke(g, tone(s.paper, -0.65, 0.8), e * 0.2); const l = words(g, s, w, h, m, 'carved', e * 1.8, { high: 0.82, wide: 0.9 }); sunk(g, l, tone(s.ink, -0.2), s.paper, 0.03); corners(w, h, e * 1.9, (x, y) => knob(g, x, y, min(0.009 * m, h * 0.05), '#e8c878'))
  },
  // A pale painted board with a thin rim: what the valley uses for everything it wants to say in passing.
  card(g, s, w, h, m, rnd) {
    planks(g, w, h, s.paper, m, rnd, { wide: 0.3, nails: false }); fill(g, tone(s.paper, 0.08, 0.55), 0, 0, w, h)
    const e = edge(w, h, m, 0.03), l = words(g, s, w, h, m, ['slab', 'farm', 'round', 'stage'][rnd() * 4 | 0], e * 2, { high: 0.86 }); line(g, w, h, e * 1.5, e * 0.8, tone(s.ink, 0, 0.8), max(1, e * 0.24)); frame(g, w, h, e * 0.8, shade(s.paper, -0.28), m); worn(g, w, h, m, rnd, shade(s.paper, -0.35), 9)
    g.fillStyle = tone(s.paper, -0.45, 0.4); write(g, l, { dx: l[0].size * 0.02, dy: l[0].size * 0.045 }); g.fillStyle = s.ink; write(g, l); if (h > 0.2 * m) corners(w, h, e * 1.7, (x, y) => knob(g, x, y, 0.008 * m, '#8a8490'))
  },
  // Enamel, fired and shining, with a white line inside the edge.
  enamel(g, s, w, h, m, rnd) {
    const e = edge(w, h, m, 0.045), pale = tone(s.ink, 0, 0.95); fill(g, blend(g, 0, 0, 0, h, tone(s.paper, 0.2), tone(s.paper, 0), tone(s.paper, -0.16)), 0, 0, w, h)
    board(g, e * 0.8, e * 0.8, w - e * 1.6, h - e * 1.6, e * 1.4); stroke(g, pale, max(1, e * 0.3)); const l = words(g, s, w, h, m, 'round', e * 1.9, { high: 0.84 }); g.fillStyle = tone(s.paper, -0.6, 0.6); write(g, l, { dx: l[0].size * 0.02, dy: l[0].size * 0.045 }); g.fillStyle = s.ink; write(g, l)
    g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 0.62, 0); g.quadraticCurveTo(w * 0.3, h * 0.36, 0, h * 0.44); g.clip(); fill(g, blend(g, 0, 0, 0, h * 0.45, 'rgba(255,255,255,.26)', 'rgba(255,255,255,.04)'), 0, 0, w, h); g.restore()
    corners(w, h, e * 1.9, (x, y) => { ring(g, x, y, min(0.02 * m, h * 0.07)); g.fillStyle = tone('#5a3a30', 0, 0.55); g.fill(); knob(g, x, y, min(0.009 * m, h * 0.04), '#b8b4b8') }); worn(g, w, h, m, rnd, '#4a3a3c', 9)
  },
  // A cloth between two poles.
  cloth(g, s, w, h, m, rnd) {
    fill(g, s.paper, 0, 0, w, h); const n = max(4, Math.round(w / m / 0.5)); for (let i = 0; i < n; i++) { const x = (i + 0.3 * rnd()) * w / n; fill(g, blend(g, x, 0, x + w / n, 0, tone(s.paper, -0.5, 0), tone(s.paper, -0.5, 0.26), tone(s.paper, 0.5, 0.3), tone(s.paper, 0.5, 0)), x, 0, w / n, h) }
    const e = edge(w, h, m, 0.05); for (const y of [e * 1.1, h - e * 1.1]) { g.setLineDash([0.035 * m, 0.02 * m]); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); stroke(g, tone(s.ink, 0, 0.75), 0.007 * m) } g.setLineDash([])
    const l = words(g, s, w, h, m, 'brush', e * 1.6, { high: 0.88 }); g.fillStyle = tone(s.paper, -0.6, 0.55); write(g, l, { dx: l[0].size * 0.035, dy: l[0].size * 0.06 }); g.fillStyle = s.ink; write(g, l); beside(g, l, w, h, e * 2, (x, y, r) => star(g, x, y, r, s.ink)); corners(w, h, e * 1.1, (x, y) => { ring(g, x, y, e * 0.45); g.fillStyle = '#3a2a34'; g.fill(); stroke(g, '#d8d4d0', e * 0.22) })
  }
}

const long = c => c.length === 4 ? '#' + [...c.slice(1)].map(q => q + q).join('') : c
const whole = sign => ({ ...sign, paper: long(sign.paper ?? '#ffffff'), ink: long(sign.ink ?? '#2a2230') })
// What a sign is made of when it does not say so.
export function made(sign) {
  const s = whole(sign)
  if (s.as) return s.as
  if (s.glow) return 'lamp'
  const p = hue(s.paper), i = hue(s.ink), wood = p.rich > 0.3 && p.turn > 0.02 && p.turn < 0.12 && p.light > 0.2 && p.light < 0.68
  if (wood) return s.w * s.h < 0.25 ? 'tag' : 'burnt'
  if (p.light > 0.78) return /[a-z]/.test(s.text) && s.w * s.h < (/[A-Z]{3}/.test(s.text) ? 1.6 : 4) ? 'note' : 'card'
  return i.light > p.light ? 'enamel' : 'stencil'
}
export function paint(g, sign, w, h) {
  if (sign.draw) return PICTURES[sign.draw](g, w, h, sign.text)
  const s = whole(sign)
  MADE[made(s)](g, s, w, h, w / s.w, chance(s.text + s.w))
}

// All of them on one sheet, 2048 wide. Signs that share a picture have the same number (`sheet` in world/kit.js).
export const high = used => used <= 256 ? 256 : used <= 1024 ? 1024 : 2048
export function draw(signs, used, c = document.createElement('canvas')) {
  const g = c.getContext('2d'), there = new Set()
  c.width = 2048; c.height = high(used)
  for (const s of signs) {
    if (there.has(s.nr)) continue
    there.add(s.nr)
    g.save(); g.beginPath(); g.rect(s.x, s.y, s.pw, s.ph); g.clip(); g.translate(s.x, s.y); paint(g, s, s.pw, s.ph); g.restore()
  }
  return c
}
// One of them larger: `w` by `h` points, `rim` points in from the edges of a cell of `wide` by `tall`; what is left
// around it goes on in the colours of its edge. Then the same half as large, a quarter, an eighth.
export function finer(sign, { w, h, rim, wide, tall, levels }, make) {
  const all = Array.from({ length: levels }, (_, i) => make(wide >> i, tall >> i)), [c] = all, g = c.getContext('2d'), right = rim + w, low = rim + h
  g.save(); g.beginPath(); g.rect(rim, rim, w, h); g.clip(); g.translate(rim, rim); paint(g, sign, w, h); g.restore()
  g.drawImage(c, rim, rim, 1, h, 0, rim, rim, h); g.drawImage(c, right - 1, rim, 1, h, right, rim, wide - right, h)
  g.drawImage(c, 0, rim, wide, 1, 0, 0, wide, rim); g.drawImage(c, 0, low - 1, wide, 1, 0, low, wide, tall - low)
  for (let i = 1; i < levels; i++) all[i].getContext('2d').drawImage(all[i - 1], 0, 0, wide >> i, tall >> i)
  return all
}
