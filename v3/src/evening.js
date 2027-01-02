import { NIGHTS, PLACES, POINTS, SORTS, WORTH, lacks, mapOf, mended } from './game/nights.js'
import { SHOPS, picture, stars } from './games.js'
import { SIGNS, icon } from './host.js'
import { button, el } from './land.js'

// The plan of a Cup Night, on the sheet of host.js: which games are played one after the other, what a place is worth and
// when it begins. Plans are kept in this browser; the referee gets one when it is opened (server/night.js). While a night
// is on, whoever leads it changes here what is still to come.
const KEY = 'sunvale.nights', DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const WRITES = 600                      // milliseconds without a change until a running night hears of it
const SMALL = [256, 144]
const LEVELS = { All: () => true, Easy: m => m.stars < 2, Medium: m => m.stars === 2, Hard: m => m.stars > 2, 'Many dogs': m => m.crowd }
Object.assign(SIGNS, { 'Once more': icon('M9 9h11v11H9zM5.5 15H4V4h11v1.5M14.5 11.5v6M11.5 14.5h6'), 'Other map': icon('M4 8.5h14L14.5 5M20 15.5H6L9.5 19'), Remove: SIGNS.Delete })
const games = n => n === 1 ? '1 game' : n + ' games'
// A plan nobody has to think about: three different games that are easy to get into.
export const first = (day = new Date().getDay()) => mended({ title: DAYS[day] + ' Cup', games: [['parkour', 'sugar'], ['race', 'harvest'], ['paint', 'naptown']] })
// What lies in this browser, as far as it makes sense.
export const read = () => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]').slice(0, NIGHTS.kept).map(mended).filter(worth) } catch { return [] } }
const worth = z => z.title || z.games.length
// Games which have begun meanwhile are as the referee says, and so are the points once there are any.
export const merged = (z, { games, n, points }) => ({ ...z, games: [...games.slice(0, n), ...z.games.slice(n)], points: n ? points : z.points })

export class Evening {
  constructor(plan) {
    Object.assign(this, { plan, all: null, z: null, n: 0, live: false, due: 0, seen: '', kind: 'parkour', level: 'All', swaps: null, left: 0, todo: [], busy: false })
    this.pages = { prizes: body => this.on.prizes.page(body, this), nights: this.nights, night: this.night, sorts: this.sorts, maps: this.maps }
  }
  get hall() { return this.plan.hall }
  get on() { return this.hall.company.night }
  // A night this player leads and that still goes on.
  get runs() { return this.on.leads && this.on.now.phase !== 'end' }
  // How many of its games have begun: they stay as they are.
  get done() { return this.live ? this.on.now.n : 0 }
  // Why no night can be opened at the moment, or nothing.
  bars() {
    const { hall, on } = this
    return !hall.open ? 'There is no connection right now.' : on.on && !(on.leads && on.now.phase === 'end') ? `${on.leads ? 'Your' : (on.now.host || 'Somebody') + '’s'} Cup Night is on.`
      : hall.quiz.now.phase || hall.now.host && !hall.hosts ? 'Somebody else has the stage now.' : hall.inside ? '' : 'Come into the Town Howl to open it.'
  }
  // Where it begins: with the night that is on, with the plans there are, or with one that is ready to be played.
  begins() {
    this.all ??= read(); this.due = 0; this.left = 0; this.live = this.runs
    if (this.live) { const { title, games, points, double, soon, n } = this.on.now; this.opens({ title, games: games.map(g => [...g]), points, double, soon }, Math.min(n, games.length - 1)); this.seen = this.stand; return 'night' }
    if (this.all.length) return 'nights'
    this.opens(first()); return 'night'
  }
  opens(z, n = 0) { this.z = z; this.n = n; this.left = 0 }
  up(at) { return { prizes: 'night', maps: this.swaps === null ? 'sorts' : 'night', sorts: 'night', night: this.live || !this.all?.length ? 'pick' : 'nights', nights: 'pick' }[at] }

  // ---- What one changes ----
  changed(draws = true) {
    if (this.live) this.due = Date.now() + WRITES
    else { if (!this.all.includes(this.z)) this.all.push(this.z); this.saves() }
    if (draws) this.plan.draw(); else this.says()
  }
  saves() {
    if (this.live) { this.tells(); return }
    try { if (this.all) localStorage.setItem(KEY, JSON.stringify(this.all.filter(worth))) } catch { /* private windows may refuse: then it lasts as long as the page */ }
  }
  // To the referee, unless there is nothing one could play.
  tells() { if (!this.due) return; this.due = 0; const z = mended(this.z); if (this.runs && !lacks(z) && z.games.length >= Math.max(1, this.done)) this.on.plans(z) }
  adds(game, at = this.z.games.length) { const { z } = this; if (z.games.length >= NIGHTS.many) return; z.games.splice(Math.max(at, this.done), 0, [...game]); this.n = Math.max(at, this.done); this.changed() }
  moves(by) { const { z, n } = this, to = n + by; if (Math.min(n, to) < this.done || to < 0 || to >= z.games.length) return; const [g] = z.games.splice(n, 1); z.games.splice(to, 0, g); this.n = to; this.changed() }
  drops() { const { z, n } = this; if (n < this.done) return; z.games.splice(n, 1); this.n = Math.max(0, Math.min(n, z.games.length - 1)); this.changed() }
  chooses(kind, key) {
    const { z, swaps } = this
    if (swaps === null) { if (z.games.length < NIGHTS.many) this.n = z.games.push([kind, key]) - 1 } else if (swaps >= this.done) z.games[this.n = swaps] = [kind, key]
    this.changed(false); this.plan.goes('night')
  }
  plays(z) {
    if (lacks(z) || this.bars()) return
    if (!this.all.includes(z)) this.all.push(z)
    this.saves(); this.on.prizes?.opening(z); this.plan.hide(true); this.on.opens(mended(z))
  }

  // ---- Every frame while it is open ----
  get stand() { const { phase, n } = this.on.now; return phase + n }
  update() {
    if (!this.live) { const no = this.bars(); if (no !== this.no) this.says(); return }
    if (!this.runs) { this.due = 0; this.live = false; this.plan.hide(); return }
    if (this.due && Date.now() >= this.due) this.tells()
    if (this.seen === this.stand) return
    // The next game has begun while one was planning.
    this.seen = this.stand; this.z = merged(this.z, this.on.now); if (JSON.stringify(mended(this.z)) !== JSON.stringify(mended(this.on.now))) this.due ||= Date.now() + WRITES
    if (this.swaps !== null && this.swaps < this.done && this.plan.at === 'maps') { this.plan.goes('night'); return }
    const { activeElement: f } = document, writes = f?.tagName === 'INPUT' && this.plan.root.contains(f) && f.selectionStart
    this.plan.draw(); if (writes !== false) { const i = this.plan.root.querySelector('input'); i?.focus(); i?.setSelectionRange(writes, writes) }
  }
  // In words: what is missing, or that it can begin.
  says() {
    const { at, line, needs } = this.plan, no = this.no = this.bars()
    for (const b of needs) b.disabled = !!no
    line.textContent = at === 'nights' ? no || 'Open one of them, or plan a new one' : at === 'sorts' ? `Game ${this.z.games.length + 1} of the night` : at === 'maps' ? SHOPS[this.kind].what : ''
    if (at !== 'night') return
    const why = lacks(this.z) || (this.live ? '' : no), n = this.z.games.length
    this.said.textContent = why || (this.live ? 'Everybody sees what you change.' : `${games(n)}, ready to begin`); this.said.classList.toggle('good', !why); this.go.hidden = !!why && !this.live
  }

  // ---- On the sheet ----
  names(name) {
    const { at, line } = this.plan
    if (at === 'night') { name.append(this.plan.field('input', this.z.title, NIGHTS.title, 'Name of the night', t => { this.z.title = t; this.changed(false) })); return }
    name.append(el('strong', '', { prizes: 'Prizes for the winners', nights: 'Your Cup Nights', sorts: 'What shall be played?', maps: SORTS[this.kind] }[at]), line)
  }
  // Where the keys begin.
  aims() {
    const { root, at } = this.plan, b = root.querySelector({ night: '.end .lead:not([hidden])', maps: '.card[aria-pressed=true]' }[at] ?? '.scroll button') ?? root.querySelector('.scroll button')
    b?.focus({ preventScroll: true }); if (at === 'maps' && b?.ariaPressed === 'true') b.scrollIntoView({ block: 'center' })
  }
  // Maps nobody has looked at yet are drawn one in each frame, as in the shops.
  shows(map) {
    const to = el('canvas'); [to.width, to.height] = SMALL
    this.todo.push(() => { if (to.isConnected) to.getContext('2d').drawImage(picture(map), 0, 0, ...SMALL) })
    if (!this.busy) { this.busy = true; requestAnimationFrame(() => this.paints()) }
    return to
  }
  paints() {
    const t = performance.now(); while (this.todo.length && performance.now() - t < 4) this.todo.shift()()
    this.busy = this.todo.length > 0; if (!this.plan.open) { this.todo.length = 0; this.busy = false }
    if (this.busy) requestAnimationFrame(() => this.paints())
  }
  choice(name, all, is, does, off = false) {
    const box = el('div', 'times'); box.append(el('span', '', name), ...all.map(([v, word, tip]) => { const b = button(word, () => { does(v); this.changed() }, '', name + v); b.setAttribute('aria-pressed', v === is); b.disabled = off; if (tip) b.title = tip; return b }))
    box.setAttribute('role', 'group'); box.setAttribute('aria-label', name); return box
  }

  nights(body) {
    const full = this.all.length >= NIGHTS.kept, edits = z => { this.opens(z); this.plan.goes('night') }
    for (const z of this.all) {
      const no = lacks(z), card = el('div', 'quiz'), cover = button('', () => edits(z), 'cover', 'cover'), acts = el('div', 'acts'), row = el('div', 'row')
      row.append(...z.games.slice(0, 5).map(g => this.shows(mapOf(...g)))); if (z.games.length > 5) row.append(el('b', '', '+' + (z.games.length - 5)))
      cover.append(el('strong', '', z.title || 'Without a name'), el('span', '', `${games(z.games.length)}, ${z.soon ? `starts after ${z.soon} minutes` : 'starts when you say so'}`), row); cover.title = 'Change it'
      const copy = this.plan.tool('Copy', () => { this.all.splice(this.all.indexOf(z) + 1, 0, { ...mended(z), title: mended({ title: z.title.slice(0, NIGHTS.title - 5) }).title + ' copy' }); this.saves(); this.plan.draw() }); copy.disabled = full
      acts.append(no ? button('Finish it', () => edits(z), '', 'finish') : this.plan.only(button('Open the night', () => this.plays(z), 'lead')), this.plan.tool('Edit', () => edits(z)), copy, this.plan.tool('Delete', () => { this.all.splice(this.all.indexOf(z), 1); this.saves(); if (this.all.length) this.plan.draw(); else { this.opens(first()); this.plan.goes('night') } }, true, z))
      card.append(cover, ...no ? [el('p', 'said', no)] : [], acts); body.append(card)
    }
    const make = button('', () => edits(first()), 'new', 'Plan a night'); make.append(el('b', '', '+'), el('span', '', 'Plan a night')); make.disabled = full; body.append(make)
  }
  // The games as a strip, in the order they are played; below it what can be done with the chosen one, and the rules.
  night(body) {
    const { z, plan, done } = this, { phase } = this.on.now, strip = el('div', 'strip'), tools = el('div', 'tools'), rules = el('div', 'rules'), end = el('div', 'end'), full = z.games.length >= NIGHTS.many
    this.n = Math.max(0, Math.min(this.n, z.games.length - 1))
    strip.append(...z.games.map(([kind, key], i) => {
      const map = mapOf(kind, key), b = button('', () => { this.n = i; plan.draw() }, 'card', 'g' + i), last = z.double && i === z.games.length - 1, runs = i === done - 1 && (phase === 'call' || phase === 'play')
      b.append(this.shows(map), el('span', 'badge', i >= done ? String(i + 1) : runs ? 'On now' : 'Played'), ...last ? [el('span', 'twice', '×2')] : [], el('strong', 'title', map.name), el('span', 'sort', SORTS[kind]))
      b.classList.toggle('done', i < done); b.setAttribute('aria-pressed', i === this.n); b.setAttribute('aria-label', `Game ${i + 1}: ${map.name}, ${SORTS[kind]}${last ? ', counts double' : ''}`); return b
    }))
    const more = button('', () => { this.swaps = null; plan.goes('sorts') }, 'card plus', 'more'); more.append(el('b', '', '+'), el('span', '', 'Add a game')); more.disabled = full; strip.append(more)
    const at = z.games[this.n], about = el('p', 'about')
    if (at) {
      const { name, about: what } = mapOf(...at), tool = (word, off, does, tip) => { const b = plan.tool(word, does); b.disabled = off; b.title = tip; return b }, { n } = this
      about.append(el('strong', '', name), el('span', '', what))
      tools.append(about, tool('Earlier', n <= done, () => this.moves(-1), 'Play it earlier'), tool('Later', n < done || n >= z.games.length - 1, () => this.moves(1), 'Play it later'),
        tool('Once more', full, () => this.adds(at, n + 1), 'Play another round of it'), tool('Other map', n < done, () => { this.swaps = n; this.kind = at[0]; this.level = 'All'; plan.goes('maps') }, 'Play it on another map'), tool('Remove', n < done, () => this.drops(), 'Take it out of the night'))
    } else { about.append(el('strong', '', 'No games yet'), el('span', '', 'Add the first one.')); tools.append(about) }
    const twice = button('', () => { z.double = !z.double; this.changed() }, 'switch', 'double'); twice.append(el('i'), el('span', '', 'The last game counts double')); twice.setAttribute('role', 'switch'); twice.setAttribute('aria-checked', z.double)
    const prizes = this.live ? [] : this.on.prizes?.row(z, () => plan.goes('prizes')) ?? []
    rules.append(this.choice('Points for', Object.entries(WORTH).map(([k, word]) => [k, word, POINTS[k].join(', ')]), z.points, k => { z.points = k }, done > 0), twice, ...prizes.length ? prizes : [el('p', 'worth', worths(z.points))])
    this.said = el('p', 'said'); this.go = this.live ? button('Done', () => plan.hide(), 'lead', 'go') : button('Open the night', () => this.plays(z), 'lead', 'go')
    if (!this.live || phase === 'open') end.append(this.choice('Starts', NIGHTS.soon.map(m => [m, m ? String(m) : 'When I say so', m ? `${m} minutes after you open it` : '']), z.soon, m => { z.soon = m }), el('span', 'unit', 'minutes'))
    end.append(this.said, this.go); body.append(strip, tools, rules, end)
    // The strip stays where it was, as long as the chosen card can be seen.
    const on = strip.querySelector('[aria-pressed=true]'), gap = 10; strip.onscroll = () => { this.left = strip.scrollLeft }
    if (on) strip.scrollLeft = this.left = Math.max(Math.min(this.left, on.offsetLeft - gap), on.offsetLeft + on.offsetWidth + gap - strip.clientWidth)
  }
  sorts(body) {
    for (const [kind, maps] of Object.entries(PLACES)) {
      const { one, all = one + 's', what } = SHOPS[kind], b = button('', () => { this.kind = kind; this.level = 'All'; this.plan.goes('maps') }, 'card', kind)
      b.append(this.shows(maps[0]), el('strong', 'title', SORTS[kind]), el('span', 'sort', `${maps.length} ${all}`)); b.title = what; body.append(b)
    }
  }
  maps(body) {
    const { kind, level, z } = this, all = PLACES[kind], now = this.swaps === null ? null : z.games[this.swaps]?.[1], tabs = el('div', 'tabs'), cards = el('div', 'cards')
    if (all.length > 8) { tabs.append(...Object.keys(LEVELS).filter(l => all.some(LEVELS[l])).map(l => { const b = button(l, () => { this.level = l; this.plan.draw() }); b.setAttribute('aria-pressed', l === level); return b })); body.append(tabs) }
    for (const map of all.filter(LEVELS[level])) {
      const b = button('', () => this.chooses(kind, map.key), 'card', map.key), n = z.games.filter(([k, key]) => k === kind && key === map.key).length, foot = el('div', 'foot')
      foot.append(stars(map)); b.append(this.shows(map), ...n ? [el('span', 'badge', n > 1 ? `In it ${n} times` : 'In it')] : [], el('strong', 'title', map.name), foot); b.title = map.about; b.setAttribute('aria-pressed', map.key === now); cards.append(b)
    }
    body.append(cards)
  }
}
const worths = points => { const all = POINTS[points]; return all.length === 1 ? 'The winner of each game gets 1 point.' : `${all.slice(0, -1).join(', ')} and ${all.at(-1)} ${all.at(-1) === 1 ? 'point' : 'points'} in each game.` }
