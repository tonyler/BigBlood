import { Vector3 } from '../vendor/three.core.js'
import { LONG, TEAMS, clock } from './game/match.js'

// What a player sees over a match of the Fetch Cup: how it stands and how long it still goes, how far the kick is
// wound up or how much is left in the gas bottle, and where the ball is when it is not in the picture.
const el = (tag, className = '', text = '') => { const e = document.createElement(tag); e.className = className; e.textContent = text; return e }
const { abs, atan2, hypot, max, min, round, PI, sin, cos } = Math
const at = new Vector3()

export class Cup {
  constructor(root) {
    this.root = root; this.seen = {}
    this.board = el('div', 'board'); this.sides = TEAMS.map(({ coat }) => { const e = el('b'); e.style.setProperty('--of', '#' + coat); return e })
    this.time = el('span'); this.board.append(this.sides[0], this.time, this.sides[1])
    this.bar = el('div', 'bar'); this.word = el('span'); this.fill = el('i'); this.bar.append(this.word, this.fill)
    this.arrow = el('div', 'arrow'); this.far = el('b'); this.arrow.append(el('i'), this.far)
    root.replaceChildren(this.board, this.bar, this.arrow)
  }
  // Writes to the page only what is new.
  put(key, value, write) { if (this.seen[key] !== value) { this.seen[key] = value; write(value) } }
  show(game, phase, camera) {
    const { root } = this, m = game?.match, live = !!m && phase !== 'done'
    this.put('on', !!m, v => { root.hidden = !v; document.body.classList.toggle('fetching', v) })
    if (!m) return
    this.sides.forEach((e, i) => this.put('goals' + i, m.score[i], v => { e.textContent = v; e.classList.remove('new'); if (v) { void e.offsetWidth; e.classList.add('new') } }))
    this.put('team', game.team, v => this.sides.forEach((e, i) => e.classList.toggle('own', i === v)))
    this.put('time', m.golden && !m.over ? 'Golden goal' : clock(m.phase === 'off' ? LONG : max(0, m.left)), v => { this.time.textContent = v })
    this.put('late', m.phase === 'play' && (m.golden || m.left < 15), v => this.time.classList.toggle('late', v))
    const { kart } = game, full = kart ? kart.tank : game.charge
    this.put('bar', live && (!!kart || full > 0), v => { this.bar.hidden = !v })
    this.put('word', kart ? 'Boost' : 'Kick', v => { this.word.textContent = v })
    this.put('full', round(full * 40) / 40, v => { this.fill.style.setProperty('--full', v) })
    this.put('ripe', !kart && full >= 1 || !!kart?.puffs, v => this.bar.classList.toggle('ripe', v))
    this.points(live && phase === 'play' ? game : null, camera)
  }
  // An arrow at the edge, for as long as one does not see the ball.
  points(game, camera) {
    let way = null, far = 0
    if (game) {
      const { ball: b } = game
      at.set(b.x, b.y, b.z).applyMatrix4(camera.matrixWorldInverse)
      far = hypot(at.x, at.y, at.z)
      const wide = 1 / camera.projectionMatrix.elements[0], high = 1 / camera.projectionMatrix.elements[5]
      if (at.z > -0.1 || abs(at.x / at.z) > wide * 0.97 || abs(at.y / at.z) > high * 0.97) way = atan2(at.x, -at.z)
    }
    this.put('arrow', way !== null, v => { this.arrow.hidden = !v })
    if (way === null) return
    // Straight ahead is up. What lies behind stays at the side, where it covers neither the dog nor the words below.
    this.put('way', round(way * 60 / PI) * 3, v => { const a = max(-122, min(122, v)) * PI / 180; this.arrow.style.transform = `translate(calc(${sin(a).toFixed(3)}*var(--aside)),calc(${(-cos(a)).toFixed(3)}*min(30*var(--h),210px)))`; this.arrow.firstChild.style.transform = `rotate(${v}deg)` })
    this.put('far', round(far), v => { this.far.textContent = v + ' m' })
  }
}
// How a match ended, for the sheet after it: { title, big, words, list }.
export function ended(game) {
  const [a, b] = game.score, { match: m } = game, d = a - b
  return {
    title: d > 0 ? 'You won!' : d < 0 ? 'They won' : 'A draw', big: `${a} : ${b}`,
    words: d > 2 ? 'And it was not even close.' : d > 0 ? m.golden ? 'With a golden goal!' : 'Well fetched.' : d < 0 ? 'The ball was clearly broken.' : 'Nobody lost. The ball is still a little dizzy.',
    list: (m?.fighters ?? []).map(o => ({ name: o === game.me ? 'You' : o.name, mine: o === game.me, goals: o.goals, coat: TEAMS[o.team].coat, ours: o.team === game.team })).sort((x, y) => y.ours - x.ours || y.goals - x.goals)
  }
}
