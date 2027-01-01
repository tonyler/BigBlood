import { FISH } from './game/fishes.js'
import { long } from './game/fishing.js'
import { button, cross, el } from './land.js'
import { stepTo } from './menu.js'

// The book of fish: one page for each there is in Sunvale, empty until it was caught. And the card that shows what has
// just come out of the water.
const { cos, max, PI, sin } = Math
const HOMES = { lake: 'Lakes and ponds', river: 'The river', sea: 'The sea', cave: 'The lakes under the ground' }, RARE = { common: 'Common', uncommon: 'Not often seen', rare: 'Rare', legend: 'A legend' }
const n = v => +v.toFixed(3), path = points => points.map(([x, y]) => `${n(x)},${n(-y)}`).join(' ')
const oval = (x, y, rx, ry, colour, roll = 0) => `<ellipse cx="${n(x)}" cy="${n(-y)}" rx="${n(rx)}" ry="${n(ry)}" fill="#${colour}"${roll ? ` transform="rotate(${-roll} ${n(x)} ${n(-y)})"` : ''}/>`
const cut = (points, colour) => `<polygon points="${path(points)}" fill="#${colour}"/>`
const DRAWN = {
  ball: o => oval(o.x, o.y, o.rx, o.ry, o.colour, o.roll), mark: o => oval(o.x, o.y, o.rx, o.ry, o.colour, o.roll), board: o => cut(o.points, o.colour), side: o => cut(o.points, o.colour),
  // What lies on its back is a line from the side.
  top: o => cut([...o.points.map(([x]) => x)].reduce(([a, b], x) => [Math.min(a, x), max(b, x)], [9, -9]).flatMap((x, i) => i ? [[x, o.high + 0.012], [x, o.high - 0.004]] : [[x, o.high - 0.004], [x, o.high + 0.012]]), o.colour),
  eye: o => oval(o.x, o.y, o.r, o.r, 'fffdf6') + oval(o.x + o.r * 0.18, o.y, o.r * 0.62, o.r * 0.62, '23202a') + oval(o.x + o.r * 0.36, o.y + o.r * 0.3, o.r * 0.2, o.r * 0.2, 'fffdf6'),
  flower: o => [0, 1, 2, 3, 4].map(i => oval(o.x + 0.028 * sin(i * 0.4 * PI), o.y + 0.028 * cos(i * 0.4 * PI), 0.018, 0.018, o.colour)).join('') + oval(o.x, o.y, 0.014, 0.014, 'f4cf3c'),
  ring: o => `<circle cx="${n(o.x)}" cy="${n(-o.y)}" r="${n(o.r * 0.8)}" fill="none" stroke="#${o.colour}" stroke-width="${n(o.r * 0.4)}"/>`,
  swirl: o => `<polyline points="${path(Array.from({ length: 30 }, (_, i) => { const a = i / 29 * 4.4 * PI, r = o.r * (1 - i / 32); return [o.x + r * cos(a), o.y + r * sin(a)] }))}" fill="none" stroke="#${o.colour}" stroke-width="${n(o.r * 0.17)}" stroke-linecap="round"/>`
}
// How far a fish reaches to each side.
function reach(looks) {
  const at = [9, 9, -9, -9], to = (x, y) => { at[0] = Math.min(at[0], x); at[1] = Math.min(at[1], -y); at[2] = max(at[2], x); at[3] = max(at[3], -y) }
  for (const o of looks) if (o.points && o.is !== 'top') for (const [x, y] of o.points) to(x, y); else if (o.is !== 'top') { const r = o.r ?? 0, a = (o.roll ?? 0) * PI / 180, w = o.rx ? Math.hypot(o.rx * cos(a), o.ry * sin(a)) : r, h = o.rx ? Math.hypot(o.rx * sin(a), o.ry * cos(a)) : r; to(o.x - w, o.y - h); to(o.x + w, o.y + h) }
  return at
}
// The ink round a fish is the fish itself once more, a little fatter.
export function picture(i, known = true) {
  const { looks } = FISH[i], [a, b, c, d] = reach(looks), edge = 0.05, all = looks.map(o => DRAWN[o.is](o)).join('')
  const w = max(c - a, (d - b) * 1.6) + edge * 2, h = w / 1.6, x = (a + c - w) / 2, y = (b + d - h) / 2
  return `<svg class="fish${known ? '' : ' dark'}" viewBox="${n(x)} ${n(y)} ${n(w)} ${n(h)}" aria-hidden="true"><g class="edge">${all}</g><g class="in">${all}</g></svg>`
}

export class Book {
  // `of()`: the fishing of this page, see fishing.js.
  constructor(root, { of, name, open, close }) { Object.assign(this, { root, of, name, told: open, closed: close, open: false, on: 0 }) }
  show(says = '') { this.says = says; this.open = true; this.root.hidden = false; this.told(); this.on = Object.hasOwn(this.of().book, this.on) ? this.on : +(Object.keys(this.of().book)[0] ?? 0); this.draw(); this.root.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true }) }
  hide() { if (!this.open) return; this.open = false; this.root.hidden = true; document.activeElement?.blur?.(); this.closed() }
  key(a) {
    if (a.code === 'Escape') { a.preventDefault(); if (!a.repeat) this.hide(); return }
    const step = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[a.code]
    if (step) { a.preventDefault(); stepTo([this.root], step) }
  }
  draw() {
    const { best, book, known } = this.of(), head = el('header'), title = el('div', 'name'), body = el('div', 'body'), cards = el('div', 'cards'), detail = this.detail = el('div', 'detail'), shut = button('', () => this.hide(), 'close', 'close')
    title.append(el('strong', '', 'The book of fish'), el('span', '', this.says || (best ? `Longest today: ${FISH[best.n].name}, ${long(best.cm)}, by ${this.name(best.id)}` : 'What lives in the waters of Sunvale')))
    shut.innerHTML = cross; shut.setAttribute('aria-label', 'Close')
    head.append(title, el('b', 'many', `${known} of ${FISH.length}`), shut)
    for (const [where, home] of Object.entries(HOMES)) {
      cards.append(el('h3', '', home))
      FISH.forEach((f, i) => {
        if (f.where !== where) return
        const had = book[i], card = button('', () => { this.on = i; for (const c of cards.querySelectorAll('.card')) c.setAttribute('aria-pressed', c === card); this.about() }, 'card', 'fish' + i), foot = el('div', 'foot')
        card.innerHTML = picture(i, !!had); card.setAttribute('aria-pressed', i === this.on)
        foot.append(el('span', '', had ? long(had[1]) : RARE[f.rare]), el('span', '', had ? '× ' + had[0] : ''))
        card.append(el('div', 'title', had ? f.name : '?'), foot); cards.append(card)
      })
    }
    body.append(cards, detail); this.root.replaceChildren(head, body); this.about()
  }
  about() {
    const f = FISH[this.on], had = this.of().book[this.on], { detail } = this
    detail.innerHTML = picture(this.on, !!had)
    detail.append(el('h2', '', had ? f.name : 'Not caught yet'), el('p', '', had ? f.line : `It lives here: ${HOMES[f.where].toLowerCase()}. Its page stays empty until you pull one out.`))
    const facts = el('ul', 'facts'), fact = text => facts.append(el('li', '', text))
    if (had) { fact(`Caught ${had[0] === 1 ? 'once' : had[0] + ' times'}`); fact(`The longest: ${long(had[1])}`); fact(HOMES[f.where]) }
    fact(RARE[f.rare]); detail.append(facts); detail.scrollTop = 0
  }
}
// What was just caught, for a few seconds.
export function card(root, { n: i, cm, fresh, record, best }) {
  const f = FISH[i], words = el('div')
  root.innerHTML = picture(i)
  words.append(el('strong', '', f.name), el('b', '', long(cm) + (best ? ' · the longest today!' : fresh ? ' · new in your book!' : record ? ' · your longest!' : '')), el('span', '', f.line))
  root.append(words)
}
