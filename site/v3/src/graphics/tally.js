import { picture } from '../games.js'
import { clock } from '../night.js'
import { ALL, CREAM, GOLD, H, LIST, NIGHT, W, box, text } from './board.js'

// What the board over the stage shows in a Cup Night: what will be played, what is on, who is ahead, and at the end the best
// three on their steps. It comes with the first night this page sees in the hall, and paints only when something else is to be seen.
const DARK = '#16213a', TILE = '#33477a', BRIGHT = '#ffe2a0', SOFT = '#aab4cc', GREEN = '#8fd69a', FLAGS = ['#ffc93a', '#e2604f', '#fff3d0', '#5fb56c', '#6fa8e8'], STEP = ['#e8b13c', '#b9c4d6', '#c98552']
const HIGH = { 1: 132, 2: 92, 3: 70 }
const some = i => { const n = Math.sin(i * 91.7 + 3) * 4375.5; return n - Math.floor(n) }

// Everything a picture of it depends on. `rows`: [name, points, gain, place, whether this is oneself].
export function seen(night) {
  const { now } = night, pot = night.prizes?.board, row = ([id, name, all, gain, place]) => [night.name(id, name), all, gain, place, id === night.id, pot?.won[id]], { phase, n, held } = now
  const rows = now.top.map(row), me = now.me && !rows.some(r => r[4]) ? row(now.me) : null, next = phase === 'table' ? night.next : phase === 'call' || phase === 'play' ? night.game : null
  // Seconds only where something comes by itself, so that nothing is painted for a clock nobody sees.
  const ticks = phase === 'call' || phase === 'open' || phase === 'table' && !held, left = ticks && night.left !== null ? Math.ceil(night.left) : null
  return {
    phase, n, of: now.games.length, title: now.title, host: night.name(now.by, now.host), leads: night.leads, in: !!now.me, count: now.count, held, left, plays: phase === 'play' ? now.left : 0, twice: now.double && (phase === 'open' || (phase === 'table' ? n + 1 : n) === now.games.length),
    rows, me, pot, maps: phase === 'open' ? now.games.map((_, i) => night.named(i)).filter(Boolean).map(({ map, sort, name }) => ({ map, sort, name })) : next ? [{ map: next.map, sort: next.sort, name: next.name }] : []
  }
}

const shown = (g, map, x, y, w, h, drawn) => { const at = drawn.get(map); g.save(); g.beginPath(); g.roundRect(x, y, w, h, 10); g.fillStyle = TILE; g.fill(); g.clip(); if (at) g.drawImage(at, x, y, w, h); g.restore(); g.beginPath(); g.roundRect(x, y, w, h, 10); g.strokeStyle = CREAM; g.lineWidth = 3; g.stroke() }
const pill = (g, words, x, y, w, h, colour = GOLD, ink = '#2e1e1a') => { g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fillStyle = colour; g.fill(); text(g, words, x + 10, y, w - 20, h, h * 0.74, { colour: ink }) }
// Little flags on a line, as at the ceiling of the hall.
function flags(g, x, w, y, sag) {
  const n = Math.round(w / 52), at = k => [x + w * k, y + sag * 4 * k * (1 - k)]
  for (let i = 0; i < n; i++) { const [a, b] = at((i + 0.1) / n), [c, d] = at((i + 0.9) / n); g.fillStyle = FLAGS[i % 5]; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.lineTo((a + c) / 2, (b + d) / 2 + 30); g.fill() }
  g.strokeStyle = CREAM; g.lineWidth = 2.5; g.beginPath(); for (let i = 0; i <= 24; i++) g.lineTo(...at(i / 24)); g.stroke()
}
// One player: place, name, what this round brought, and all points.
function line(g, [name, all, gain, place, own], x, y, w, h, rounds = true) {
  const colour = own ? BRIGHT : CREAM, size = h * 0.76
  box(g, x, y, w, h - 5, own ? '#4a62a0' : '#26365a', own ? GOLD : null)
  text(g, place + '.', x + 12, y, 42, h - 5, size, { colour: GOLD, left: true })
  text(g, name, x + 58, y, w - (rounds ? 212 : 136), h - 5, size, { colour, left: true })
  if (rounds) text(g, gain ? '+' + gain : '', x + w - 150, y, 66, h - 5, size * 0.84, { colour: GREEN })
  text(g, String(all), x + w - 80, y, 70, h - 5, size, { colour })
}
// Along the right side, as in a quiz.
function side(g, head) { g.fillStyle = DARK; g.fillRect(W, 0, LIST, H); text(g, head, X, 18, ROOM, 42, 34, { colour: GOLD, left: true, title: true }) }
const X = W + 22, ROOM = LIST - 50
const names = (g, rows, most, y, high, name = r => r[0]) => rows.slice(0, most).forEach((r, i) => text(g, name(r), X, y + i * high, ROOM, high, high * 0.8, { left: true, colour: r[4] ? BRIGHT : CREAM }))

const PAGES = {
  open(g, m, drawn) {
    text(g, m.title, 40, 20, W - 80, 74, 70, { title: true, colour: BRIGHT })
    text(g, m.pot ? [m.pot.sum, m.pot.word, 'Free to join'].filter(Boolean).join(' · ') : m.in ? m.leads ? 'You are the host. Start when everybody is here.' : `You are in. Your host is ${m.host}.` : `Your host is ${m.host}. Everybody can join in!`, 40, 94, W - 80, 40, 34)
    // Up to six in a row, more of them in two.
    const two = m.maps.length > 6, across = two ? Math.ceil(m.maps.length / 2) : m.maps.length, gap = 14, w = Math.min(two ? 138 : 236, (W - 72 - gap * (across - 1)) / across), h = w * 9 / 16, top = two ? 142 : 148 + (150 - h) / 2
    m.maps.forEach(({ map, name }, i) => {
      const r = two && i >= across ? 1 : 0, c = i - r * across, here = r ? m.maps.length - across : across, x = (W - here * w - (here - 1) * gap) / 2 + c * (w + gap), y = top + r * (h + 6), band = Math.max(25, h * 0.26)
      shown(g, map, x, y, w, h, drawn); g.save(); g.beginPath(); g.roundRect(x + 1, y + 1, w - 2, h - 2, 9); g.clip(); g.fillStyle = '#16213ae0'; g.fillRect(x, y + h - band, w, band); g.restore()
      text(g, name, x + 8, y + h - band, w - 16, band, band * 0.8); pill(g, String(i + 1), x - 6, y - 6, 40, 30)
      if (m.twice && i === m.maps.length - 1) pill(g, '×2', x + w - 44, y - 6, 50, 30, '#e2604f', CREAM)
    })
    side(g, m.count === 1 ? '1 is in' : `${m.count} are in`)
    const clocks = m.left !== null, most = m.count > 4 ? 3 : 4; names(g, m.rows, most, 64, 40); if (m.count > most) text(g, `and ${m.count - most} more`, X, 64 + most * 40, ROOM, 38, 30, { left: true, colour: SOFT })
    box(g, X - 6, 232, ROOM + 12, 66, clocks ? GOLD : TILE)
    text(g, !clocks ? m.leads ? 'It starts when you say so' : `It starts when ${m.host} says so` : m.left ? `Starts in ${clock(m.left)}` : 'Any moment now!', X + 14, 234, ROOM - 28, 62, clocks ? 42 : 30, { colour: clocks ? '#2e1e1a' : CREAM })
  },
  // What is next, or on: its picture, and what it is.
  game(g, m, drawn) {
    const { map, sort, name } = m.maps[0], x = 486, w = W - x - 34
    shown(g, map, 36, 36, 424, 238, drawn)
    text(g, `Game ${m.n} of ${m.of}`, x, 34, w, 50, 42, { colour: GOLD, left: true })
    text(g, name, x, 88, w, 106, 92, { title: true, left: true, colour: BRIGHT })
    text(g, m.phase === 'call' ? sort + '. Here we go!' : sort + ', on right now', x, 202, m.twice ? w - 200 : w, 60, 42, { left: true })
    if (m.twice) pill(g, 'counts double', W - 226, 210, 190, 44, '#e2604f', CREAM)
  },
  call(g, m, drawn) { PAGES.game(g, m, drawn); side(g, 'Get ready!'); text(g, String(m.left ?? ''), X, 56, ROOM, 190, 190, { title: true }); text(g, m.in ? 'You are in it' : 'You can still join', X, 256, ROOM, 42, 32, { colour: SOFT }) },
  play(g, m, drawn) {
    PAGES.game(g, m, drawn); side(g, m.plays === 1 ? '1 still plays' : m.plays ? `${m.plays} still play` : 'All are through')
    if (m.rows.some(r => r[1])) m.rows.slice(0, 5).forEach((r, i) => { const y = 66 + i * 46, o = { colour: r[4] ? BRIGHT : CREAM }; text(g, r[3] + '.', X, y, 36, 46, 32, { colour: GOLD, left: true }); text(g, r[0], X + 40, y, ROOM - 124, 46, 34, { ...o, left: true }); text(g, String(r[1]), X + ROOM - 78, y, 78, 46, 34, o) })
    else { names(g, m.rows, 4, 66, 44); text(g, m.in ? '' : 'You can still join', X, 256, ROOM, 42, 32, { colour: SOFT, left: true }) }
  },
  table(g, m, drawn) {
    const last = m.n >= m.of, high = m.me ? 45 : 54
    text(g, last ? 'After the last game' : `After game ${m.n} of ${m.of}`, 40, 18, 560, 48, 44, { title: true, left: true, colour: BRIGHT }); text(g, m.title, 610, 20, W - 650, 46, 32, { colour: SOFT })
    m.rows.forEach((r, i) => line(g, r, 30 + (i >> 2) * 490, 72 + (i % 4) * high, 474, high)); if (m.me) line(g, m.me, 30, 72 + 4 * high, 964, high)
    side(g, last ? 'And now' : 'Next')
    if (last) text(g, 'The winners, up on the stage!', X, 66, ROOM, 130, 46, { title: true })
    else { const { map, name, sort } = m.maps[0]; shown(g, map, X + 42, 64, 218, 122, drawn); text(g, name, X, 190, ROOM, 38, 34); text(g, m.twice ? sort + ', counts double' : sort, X, 224, ROOM, 28, 25, { colour: m.twice ? '#ff9a8f' : SOFT }) }
    box(g, X - 6, 256, ROOM + 12, 46, m.held ? TILE : GOLD); text(g, m.held ? `${m.host === 'You' ? 'You have' : m.host + ' has'} stopped the clock` : m.left === 1 ? 'in 1 second' : `in ${m.left} seconds`, X, 256, ROOM, 46, m.held ? 27 : 36, { colour: m.held ? CREAM : '#2e1e1a' })
  },
  end(g, m) {
    const best = m.rows.filter(r => r[1] > 0 && r[3] <= 3).slice(0, 3), rest = m.rows.slice(best.length), glow = g.createRadialGradient(W / 2, 330, 30, W / 2, 330, 520)
    glow.addColorStop(0, '#5a5fa8'); glow.addColorStop(1, '#1d2b4a00'); g.fillStyle = glow; g.fillRect(0, 0, W, H)
    for (let i = 0; i < 90; i++) { const x = 20 + some(i) * (W - 40), y = 44 + some(i + 200) * 250; g.save(); g.translate(x, y); g.rotate(some(i + 400) * 6); g.fillStyle = FLAGS[i % 5]; g.fillRect(-5, -3, 10, 6); g.restore() }
    flags(g, 10, W / 2 - 10, 12, 20); flags(g, W / 2, W / 2, 12, 20)
    if (best.length) [1, 0, 2].forEach((k, slot) => {
      const r = best[k]; if (!r) return
      const [name, all, , place, own] = r, w = 290, x = 77 + slot * w, h = HIGH[place], y = H - 10 - h
      if (r[5]) pill(g, r[5], x + 34, y - 110, w - 74, 40, GREEN)
      g.fillStyle = STEP[place - 1]; g.fillRect(x, y, w - 6, h); g.fillStyle = '#ffffff40'; g.fillRect(x, y, w - 6, 8)
      text(g, String(place), x + 14, y + 8, 84, h - 10, 110, { title: true, colour: '#2e1e1a' }); text(g, all === 1 ? '1 point' : all + ' points', x + 96, y + 8, w - 120, h - 10, 38, { colour: '#2e1e1a' })
      box(g, x + 6, y - 64, w - 18, 56, '#16213ae6', own ? GOLD : null); text(g, name, x + 16, y - 64, w - 38, 56, 48, { title: true, colour: place === 1 || own ? BRIGHT : CREAM })
    })
    else text(g, 'What a night!', 40, 80, W - 80, 170, 120, { title: true, colour: BRIGHT })
    side(g, best.length ? best.filter(r => r[3] === 1).length > 1 ? 'They win together!' : best[0][4] ? 'You win!' : `${best[0][0]} wins!` : 'Thank you all!')
    const list = [...rest.slice(0, m.me ? 4 : 5), ...m.me ? [m.me] : []]
    list.forEach((r, i) => { const y = 64 + i * 39, o = { colour: r[4] ? BRIGHT : CREAM }; text(g, r[3] + '.', X, y, 40, 39, 28, { colour: GOLD, left: true }); text(g, r[0], X + 44, y, ROOM - 120, 39, 30, { ...o, left: true }); text(g, String(r[1]), X + ROOM - 70, y, 70, 39, 30, o) })
    text(g, m.pot?.wait || m.pot?.word || m.title, X, 262, ROOM, 38, 28, { colour: SOFT, left: true })
  }
}
export function paint(g, m, drawn = new Map()) {
  g.fillStyle = NIGHT; g.fillRect(0, 0, ALL, H); PAGES[m.phase]?.(g, m, drawn)
  g.strokeStyle = GOLD; g.lineWidth = 10; g.strokeRect(5, 5, ALL - 10, H - 10)
}

export class Tally {
  constructor(draws = picture) { Object.assign(this, { draws, shown: '', stand: '', whole: 1, drawn: new Map() }) }
  // Paints what is new; true when it did. Maps nobody has looked at yet are drawn first, one in each frame.
  update(g, night) {
    const m = seen(night), stand = m.phase + m.n; if (stand !== this.stand) { this.stand = stand; this.whole = Math.max(1, night.left ?? 1) }
    const more = m.maps.filter(({ map }) => !this.drawn.has(map)); if (more.length) this.drawn.set(more[0].map, this.draws(more[0].map))
    const key = JSON.stringify([m, more.length > 1], (k, v) => k === 'map' ? v.key : v)
    if (key === this.shown) return false
    this.shown = key; paint(g, m, this.drawn); return true
  }
  // For the bar along its lower edge: how much of the time is left, less than nothing without one.
  left(night) { const { phase, held } = night.now; return (phase === 'call' || phase === 'table' && !held) && night.left !== null ? Math.min(1, night.left / this.whole) : -1 }
}
