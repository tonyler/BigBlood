import { Vector3 } from '../vendor/three.core.js'
import { plot } from './game/land.js'
import { LOW, MOST, TOP, beds, builds, changes, fits, lot, press, rises, stands, triangles, unfold, weigh } from './game/works.js'
import { SAMPLES } from './world/samples.js'
import { ground } from './world/terrain.js'
import { sketch } from './sketch.js'
import { NO, button, cross, el, money, short } from './land.js'
import { where } from './landmap.js'
import { stepTo } from './menu.js'
import { Bell } from './bell.js'
import { drafts, holds, may } from './plans.js'
import { proof } from './proof.js'
import { bytes as unbase64, isAddress } from './game/chain.js'
import { EDITORS, lays } from './game/buildings.js'
import { MANY, brings as reads } from './pictures.js'

// The studio: where one builds on one's own land, or changes what a friend has let one change. One takes an example, or says what it shall be and how large, and Claude
// builds it, asked with the player's own key (builder.js). Then one puts it where it belongs. It stands on the land at once, but
// only for whoever plans it; paid for, it stands there for everybody, as an NFT on Solana that belongs to whoever built it. What a list of pieces may be and what it costs
// is worked out by works.js, here and once more by the land office, which is the one that counts.
const { ceil, cos, floor, hypot, max, min, round, sin, PI } = Math
const PARTS = 8, SIGNS = 3500                                   // as server/land.js takes them
const KEY = 'sunvale-claude', KEPT = 6
const GRID = 0.25, MORE = 0.5                                   // metres: what a drag and what a button moves by
const SAFE = 0.2                                                // free along the rope, see works.js
const CUT = {
  stopped: 'Stopped. What was there by then is kept.', refused: 'Claude would rather not build that. Try other words.', long: 'It got too long and ends early. Ask for something simpler, or for the rest.',
  key: 'Anthropic does not know this key. Is it copied to the end?', 'may not': 'This key may not use that Claude. Try the other one.', model: 'This key does not have that Claude. Try the other one.',
  often: 'Too many wishes in a short time, says Anthropic. Wait a minute.', line: 'The line to Claude is down. What was there by then is kept.', money: 'There is no credit left on that key. It can be topped up at Anthropic.',
  busy: 'Claude has too much to do right now. Try again in a minute.', broken: 'That did not work. Try it once more.'
}
const read = key => { try { return JSON.parse(localStorage.getItem(key)) } catch { return null } }
const write = (key, value) => { try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)) } catch { /* private windows may refuse */ } }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const neat = v => round(v * 100) / 100, metres = v => neat(v).toLocaleString('en-GB')
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`
const ICONS = {
  back: icon('M14.5 5l-7 7 7 7'), pack: icon('M4 8h16v12H4zM3 4h18v4H3zM9.5 12h5'), clear: icon('M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10.5 11v5M13.5 11v5'),
  away: icon('M12 20V5M5.5 11.5L12 5l6.5 6.5'), near: icon('M12 4v15M5.5 12.5L12 19l6.5-6.5'), left: icon('M20 12H5M11.5 5.5L5 12l6.5 6.5'), right: icon('M4 12h15M12.5 5.5L19 12l-6.5 6.5'), turn: icon('M19.5 12a7.5 7.5 0 1 1-2.6-5.7M17.5 2.5v4.3h-4.3')
}
// What somebody who has no idea yet may wish for.
const IDEAS = ['A lighthouse with a red stripe', 'A giant teapot with a door', 'A tree house with a ladder', 'A small castle with four towers', 'A café with tables outside', 'A rocket ready to start']
const area = ([w, , d]) => `${metres(w)} × ${metres(d)} m`

// What the bell says once Claude is done, for somebody who did not look.
export const ready = ({ title, list }, where, out) => {
  const what = title ? `“${title}”` : 'Your building'
  return out && !out.no && !out.cut && list.length ? `${what} is ready. Open the studio at ${where} to look at it.` : `Claude could not finish ${title ? what : 'your building'}. Open the studio at ${where} to go on.`
}
export class Studio {
  // `land`: the land office, which knows the book and speaks with the referee. `camera()`: what the valley is seen through.
  constructor(root, { land, neighbours, works, camera, page, open, close, blink, base, tells }) {
    Object.assign(this, { root, land, neighbours, works, camera, page, told: open, closed: close, blink, base }); this.bell = new Bell(tells)
    this.open = false; this.k = 0; this.view = { turn: 0.5, tilt: 0.5, far: 30 }; this.hands = new Map()
    this.job = null; this.words = null; this.sure = ''; this.secret = read(KEY) ?? ''; this.keeps = !!this.secret; this.model = 'claude-opus-5-6'; this.at = 'home'; this.prints = new WeakMap(); this.queue = []; this.about = null; this.proofs = new Map()
    this.stage = el('div', 'stage'); this.panel = el('div', 'panel'); root.append(this.stage, this.panel)
    this.stage.onpointerdown = a => this.grabs(a); this.stage.onpointermove = a => this.pulls(a)
    this.stage.onpointerup = this.stage.onpointercancel = a => this.lets(a)
    this.stage.onwheel = a => { this.goes(1 + max(-0.3, min(0.3, a.deltaY * (a.deltaMode ? 0.03 : 0.0012)))) }
    // Out of a field first, then out of the studio.
    root.addEventListener('keydown', a => { if (a.code === 'Escape' && a.target.matches?.('input,textarea')) { a.stopPropagation(); a.preventDefault(); a.target.blur() } })
  }
  async show(id, from) {
    this.plot = plot(id); this.lot = lot(this.plot); this.open = true; this.root.hidden = false; this.standing = null; this.of = null; this.about = null; this.words = null; this.sure = ''
    this.draft = this.job?.plot === id ? this.job.draft : null; this.at = this.draft?.list.length ? 'change' : 'claude'
    const wide = max(this.lot.wide, this.lot.deep), { x, z } = this.lot
    this.view = { turn: 0.45, tilt: 0.5, far: wide * 1.25 + 8 }; this.mid = this.off = null
    // What is far off is not flown to, one is there.
    if (hypot(from.x - x, from.z - z) > 60) { this.k = 1; this.blink() }
    this.told(); this.draw(); this.loads(); this.land.asks({})
  }
  hide() {
    if (!this.open) return
    this.stores(); this.open = false; this.root.hidden = true; this.hands.clear(); this.works()?.frame(null)
    if (hypot(this.eye?.x - this.lot.x, this.eye?.z - this.lot.z) > 60) { this.k = 0; this.blink() }
    this.neighbours.plans(this.plot.id, null); document.activeElement?.blur?.(); this.closed()
  }
  // The keys, as long as nobody writes.
  key(a) {
    if (a.code === 'Escape') { a.preventDefault(); this.backs(); return }
    const step = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[a.code]
    if (step) { a.preventDefault(); stepTo([this.panel], step) }
  }

  // ---- What stands there ----
  get id() { return this.plot.id }
  get state() { return this.land.state(this.plot) }
  get mine() { return this.standing?.filter(w => w.mine) ?? [] }
  // What belongs to somebody else who lets this wallet change it.
  get lent() { return this.standing?.filter(w => w.may && !w.mine) ?? [] }
  get packed() { return this.land.book?.works?.filter(w => !w.plot) ?? [] }
  async loads() {
    const { id } = this, of = this.neighbours.of[id] ?? ''
    if (this.loading) return
    this.loading = true
    try { const { standing } = await this.land.wants({ do: 'works', plot: id }); if (id === this.id) { this.standing = standing; this.of = of; this.draft && this.weighs(); this.draws() } } catch { this.again = performance.now() + 2500 } finally { this.loading = false }
  }
  // What the others on the plot leave over, for the work `but` this one.
  room(but) {
    const others = (this.standing ?? []).filter(w => w.work !== but), sum = k => others.reduce((s, w) => s + w[k], 0)
    return { room: max(0, triangles(this.plot.at) - sum('many')), walls: max(0, min(MOST.solids, MOST.solids * 2 - sum('walls'))) }
  }

  // ---- A plan ----
  // `had`: the work it changes, as it is now, with its pieces.
  async begins(had, kept, at) {
    const { lot: l } = this, size = [min(8, floor(l.wide - 1)), 6, min(8, floor(l.deep - 1))]
    const d = { work: had?.work ?? null, title: had?.title ?? '', wish: '', at: had?.plot === null ? [0, 0] : [...had?.at ?? [0, 0]], turn: had?.turn ?? 0, size: [...had?.size ?? size], list: [], dollars: 0, ...kept }
    this.words = null; this.sure = ''; this.about = null
    if (had) {
      try {
        const data = had.data ?? (await this.land.wants({ do: 'work', work: had.work })).data, list = await unfold(data), all = weigh(list, [1e3, 1e3, 1e3])
        d.old = { asset: had.asset, bytes: unbase64(data).length, list, parts: all.parts, size: [...had.size], at: had.plot === null ? null : [...had.at], turn: had.turn, title: had.title, packed: had.plot === null }
        if (!kept) d.list = list
      } catch (e) { this.words = [NO[e.message] ?? NO.nonsense, false]; this.draw(); return }
    }
    this.draft = d; this.at = d.list.length ? at ?? 'place' : d.wish || !this.ready().length ? 'claude' : 'examples'; this.clamps(); this.weighs(); this.draw(); this.plans()
  }
  // Keeps it on the land: never over the rope.
  clamps() {
    const { draft: d, lot: l } = this, across = d.turn % 2
    if (!d.list.length) { d.size[0] = min(d.size[0], (across ? l.deep : l.wide) - 2 * SAFE); d.size[2] = min(d.size[2], (across ? l.wide : l.deep) - 2 * SAFE) }
    const [w, , b] = d.size, [a, c] = across ? [b, w] : [w, b], u = max(0, l.wide / 2 - SAFE - a / 2), v = max(0, l.deep / 2 - SAFE - c / 2)
    d.at = [neat(max(-u, min(u, d.at[0]))), neat(max(-v, min(v, d.at[1])))]
    d.size = d.size.map(v => max(0.5, neat(v)))
  }
  // What it comes to: the pieces, whether they fit, and the price.
  weighs() {
    const { draft: d } = this, { room, walls } = this.room(d.work), { old } = d
    d.good = fits(this.plot, d); d.made = null; d.price = null; d.why = ''
    if (!d.good) d.why = d.size[1] > TOP ? `The sky belongs to the planes from ${TOP} m up. Build a little lower.` : 'It does not fit on the plot like that.'
    if (!d.list.length) return
    const made = d.made = weigh(d.list, d.size, room), kept = d.kept = !!old && same(d.list, old.list) && same(d.size, old.size), moved = !old || old.packed || !same(d.at, old.at) || d.turn !== old.turn || d.title !== old.title
    d.much = max(made.triangles / room, made.solids / walls, made.pieces.length / MOST.pieces)
    this.lies(d)
    d.price = !old ? builds(made.parts) : kept ? 0 : changes(old.parts, made.parts); d.same = kept && !moved
    if (!d.why && made.triangles > room) d.why = `It is too much for this plot, by ${ceil((made.triangles / room - 1) * 100)} %. Ask for something simpler.`
    else if (!d.why && made.solids > walls) d.why = 'It has too many walls and corners. Ask for something simpler.'
    else if (!d.why && made.wrong.length) d.why = made.wrong.some(([, why]) => why.startsWith('it reaches')) ? 'Some of it reaches out of these measures. Make them larger under Change it.' : 'It is too much in one piece. Ask for something simpler.'
  }
  // How many bytes its pieces are on Solana, for the deposit. That takes a moment, so it comes a little later.
  async lies(d) {
    const { made, list } = d
    if (d.of === list && d.bytes) return
    if (d.kept || d.old && same(list, d.old.list)) { d.of = list; d.bytes = d.old.bytes; return }
    if (d.presses === list) return
    d.presses = list; const n = unbase64(await press(made.pieces)).length
    if (d.list === list) { d.of = list; d.bytes = n; if (this.draft === d && this.open) this.tells() }
  }
  // How it would look there.
  plans() {
    const { draft: d } = this
    if (!this.open || !d || !this.standing) return
    const y = beds(this.plot, d)[0], work = { work: 'plan', at: [...d.at], turn: d.turn, y, size: [...d.size], list: d.list }
    this.neighbours.plans(this.id, [...this.standing.filter(w => w.work !== d.work), ...d.list.length ? [work] : []])
  }
  frames(pulled) {
    const { draft: d } = this
    if (!d) { this.works()?.frame(null); return }
    const { x, z, quarter } = stands(this.plot, d)
    this.works()?.frame({ x, z, quarter, y: beds(this.plot, d)[0], size: d.size, good: d.good, whole: pulled || !d.list.length })
  }
  // After every change by hand.
  changed(laid = true) { this.clamps(); this.weighs(); this.sure = ''; this.words = null; this.tells(); if (laid) this.plans() }
  leaves() { this.stores(); this.draft = null; this.words = null; this.sure = ''; this.draw(); this.neighbours.plans(this.id, null) }
  // What one has planned, and perhaps paid Claude for, is not lost when the page closes.
  stores(d = this.draft, id = this.plot.id) {
    if (!d) return
    const { work, title, wish, at, turn, size, list, dollars, old } = d, all = Object.entries(drafts.read()).filter(([k]) => k !== id)
    if (list.length && !(old && same(list, old.list)) || wish.trim()) all.push([id, { work, title, wish, at, turn, size, list, dollars }])
    drafts.write(Object.fromEntries(all.slice(-KEPT)))
  }
  forgets() { const all = drafts.read(); delete all[this.id]; drafts.write(all) }

  // ---- With Claude ----
  async claude() {
    const { draft: d, id } = this
    if (this.job) return
    if (!d.wish.trim()) { this.words = ['Say first what it shall be.', false]; this.tells(); this.panel.querySelector('textarea')?.focus(); return }
    // The key is only asked for when it is needed.
    if (!this.secret.trim()) { this.turnsTo('key'); this.words = ['For that you need a key for Claude.', null]; this.tells(); return }
    if (this.at === 'key') this.at = d.list.length ? 'change' : 'claude'
    write(KEY, this.keeps ? this.secret.trim() : null)
    const off = new AbortController(), job = this.job = { draft: d, plot: id, off, since: performance.now(), thinking: true, n: 0 }, s = stands(this.plot, d), y = beds(this.plot, d)[0], [w, , b] = d.size
    const [c, t] = [[1, 0], [0, 1], [-1, 0], [0, -1]][s.quarter]
    // How far the ground falls away below it, from the back left to the front right.
    const low = [-1, 0, 1].map(v => [-1, 0, 1].map(u => { const p = u * w / 2, q = v * b / 2; return max(0, y - ground(s.x + p * c + q * t, s.z - p * t + q * c)) }))
    this.words = null; this.sure = ''; this.stores(); this.bell.wakes(); this.draw()
    let out = null
    try {
      const { builds: asks } = await import('./builder.js')
      out = await asks({
        key: this.secret.trim(), model: this.model, wish: d.wish.trim().slice(0, 4000), list: d.list, pictures: d.pictures ?? [], signal: off.signal, base: this.base,
        site: { size: [...d.size], ...this.room(d.work), ground: low, zone: { residential: 'a plot for a home', commercial: 'a plot for a shop, a café or a stage', community: 'a plot for everybody: a hall, a team, a garden' }[this.plot.zone], near: `, ${where(this.plot)}` },
        said: ({ list, thinking, looks }) => { job.thinking = thinking; job.looks = looks; job.n = list.length; if (this.draft === d && list.length && !thinking) { d.list = list; this.plans() } }
      })
    } catch { /* the page could not even load what it needs */ }
    this.job = null; this.bell.rests()
    if (out) {
      const { list, title, no, cut, dollars, looks } = out, links = [...new Map(looks.filter(l => l.page).map(l => [l.page, l])).values()].slice(0, 8)
      d.list = list; d.dollars += dollars; d.last = dollars
      if (title && !d.title) d.title = title
      if (!no && !cut) { d.wish = ''; d.pictures = [] }
      if (links.length) d.looks = links
      if (this.draft === d) this.at = ['key', 'may not', 'model', 'money'].includes(cut) ? 'key' : !list.length ? 'claude' : no || cut ? 'change' : 'place'
      this.words = no ? [no, false] : cut ? [CUT[cut] ?? CUT.broken, false] : list.length ? ['There it is. Look at it from all sides.', true] : [CUT.broken, false]
    } else this.words = [CUT.line, false]
    const told = ready(d, plot(id).name, out)
    if (this.draft !== d) this.words = off.signal.aborted ? null : [told, !!out && !out.no && !out.cut]
    this.stores(d, id)
    // Whoever stopped it knows. Whoever looks at it sees it.
    if (!off.signal.aborted && !(this.open && this.draft === d && !document.hidden)) this.bell.rings(told)
    if (this.draft === d && this.open) { this.weighs(); this.draw(); this.plans() } else if (this.open) this.draw()
  }

  // ---- To the office ----
  async deed(does) {
    if (this.busy) return
    this.busy = true; this.words = null; this.sure = ''; this.tells()
    try { this.words = [await does(), true]; this.land.heard('buy') } catch (e) { this.words = [e.message === 'busy' ? 'The land office has a lot to do. Try again in a moment.' : NO[e.message] ?? NO.nonsense, false] }
    this.busy = false; this.says = ''
    if (this.open) this.draw()
  }
  // The wallet signs it, and it is done when Solana has it.
  signs(ask) { return this.land.pays(ask, word => { this.says = word; this.tells() }) }
  raises() {
    const { draft: d, id } = this, { old, price } = d, was = this.neighbours.of[id]
    return this.deed(async () => {
      const ask = { do: d.kept ? 'move' : 'build', plot: id, ...old && { work: d.work, asset: old.asset, was: old.title }, title: d.title, at: d.at, turn: d.turn, ...!d.kept && { size: d.size, price } }
      if (!d.kept) {
        const text = await press(d.made.pieces), of = ceil(text.length / SIGNS)
        if (of > PARTS) throw Error('too much')
        for (let i = 0; i < of; i++) await this.land.wants({ do: 'part', i, of, text: text.slice(i * SIGNS, (i + 1) * SIGNS) })
        ask.data = text
      }
      await this.signs(ask)
      // The plan stays in the picture until the real thing is there.
      for (let i = 0; i < 50 && this.neighbours.of[id] === was; i++) await new Promise(r => setTimeout(r, 100))
      this.forgets(); this.draft = null; this.neighbours.plans(id, null); await this.loads()
      return old && !old.packed ? 'Done. Everybody sees it like that now.' : `${d.title || 'It'} stands. Everybody can see it now.`
    })
  }
  packs(w) { return this.deed(async () => { await this.signs({ do: 'move', work: w.work, asset: w.asset, was: w.title, plot: null, at: [0, 0], turn: 0, title: w.title }); await this.loads(); return `${w.title} is packed away. It waits for you, on any plot of yours.` }) }
  wrecks(w) { return this.deed(async () => { await this.signs({ do: 'scrap', work: w.work, asset: w.asset }); this.about = null; await this.loads(); return `${w.title} is taken down, and its deposit is in your wallet again.` }) }
  lends(w, editors) { return this.deed(async () => { await this.signs({ do: 'editors', work: w.work, asset: w.asset, editors }); this.about = { ...this.about, editors: null, text: '' }; return editors.length ? 'Done. Solana has the list now.' : 'Done. Only you may change it now.' }) }

  // ---- The view ----
  // How much further off something tall is looked at; and close to it, from above one sees its top and from below its foot.
  get tall() { return max(1, (this.draft?.size[1] ?? 0) / 16) }
  get share() { const { tilt, far } = this.view; return 0.35 + (this.tall > 1 ? max(0, 1 - far / 24) * max(-0.33, min(0.62, (tilt - 0.35) * 1.2)) : 0) }
  // Every picture: a look round the plot from above, over the shoulder of whoever plans.
  update(watch, dt, calm) {
    if (this.open) this.minds()
    const to = this.open ? 1 : 0
    this.k = calm ? to : to ? min(1, this.k + dt / 0.9) : max(0, this.k - dt / 0.6)
    watch.over = this.k
    if (!this.k) return
    const { lot: l, view: v, draft: d } = this, spot = d && this.open ? stands(this.plot, d) : l, aim = [spot.x, (d ? beds(this.plot, d)[0] : l.low) + (d ? d.size[1] * this.share : 1.5), spot.z], soon = 1 - Math.exp(-dt * 6)
    const mid = this.mid = this.mid ? this.mid.map((m, i) => m + (aim[i] - m) * soon) : aim, yaw = v.turn - l.quarter * PI / 2, off = this.off = (this.off ?? v.far * this.tall) + (v.far * this.tall - (this.off ?? v.far * this.tall)) * soon, side = this.aside * off
    const c = cos(v.tilt), x = mid[0] - sin(yaw) * c * off + cos(yaw) * side, z = mid[2] + cos(yaw) * c * off + sin(yaw) * side, y = max(mid[1] + sin(v.tilt) * off, ground(x, z) + 0.6)
    const s = this.k * this.k * (3 - 2 * this.k), go = (a, b) => a + (b - a) * s, turn = ((yaw - watch.yaw) % (2 * PI) + 3 * PI) % (2 * PI) - PI
    this.eye ??= {}; Object.assign(this.eye, { x: watch.x, z: watch.z })
    Object.assign(watch, { x: go(watch.x, x), eye: go(watch.eye, y), z: go(watch.z, z), yaw: watch.yaw + turn * s, pitch: go(watch.pitch, -v.tilt), roll: go(watch.roll, 0) })
  }
  // The panel covers a part of the picture; the middle of the rest is where one looks.
  get aside() { const wide = this.panel.offsetWidth; return wide / this.page.high * Math.tan(this.camera().fov * PI / 360) }
  goes(k) { this.view.far = max(5 / this.tall, min(90, this.view.far * k)) }
  // Now and then: is it still ours, does something else stand there, how far is Claude?
  minds() {
    const t = performance.now()
    if (t > (this.asked ?? 0) + 5000) { this.asked = t; this.land.asks({}) }
    if (this.land.book && !may(this.state) && !this.job) { this.hide(); return }
    if (t > (this.again ?? 0) && (!this.standing || (this.neighbours.of[this.id] ?? '') !== this.of)) this.loads()
    if (this.seen !== this.sees()) { this.seen = this.sees(); this.draft || this.about ? this.tells() : this.draw() }
  }
  // Can something be paid for at the moment?
  get able() { return !!this.land.able && !!this.land.chain.nft?.ready && !this.state.early }
  get rests() { return !!this.land.chain?.paused || !!this.land.chain?.nft?.paused }
  sees() { const { job } = this; return JSON.stringify([this.land.up(), this.land.book?.wallet, this.able, this.rests, this.land.busy, this.land.book?.works, job && [job.thinking, job.n, floor((performance.now() - job.since) / 1000)]]) }
  // The way from the eye through a finger, in metres of the land: where it begins, and how it goes.
  way(a) {
    const [px, py] = this.page.at(a), camera = this.camera(), { x: ox, y: oy, z: oz } = camera.position, to = new Vector3(px / this.page.wide * 2 - 1, 1 - py / this.page.high * 2, 0.5).unproject(camera).sub(camera.position).normalize()
    const { x, z, quarter } = this.lot, [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][quarter], turns = (u, y, v) => [u * c - v * s, y, u * s + v * c]
    return [turns(ox - x, oy, oz - z), turns(to.x, to.y, to.z)]
  }
  // Where a finger points at the height `y`.
  points(a, y) { const [o, to] = this.way(a), k = (y - o[1]) / to[1]; return k > 0 && k < 400 ? [o[0] + to[0] * k, o[2] + to[2] * k] : null }
  // Whether it is on the plan, roof and walls and all: how high up it holds it, or null.
  holds(a) {
    const { draft: d } = this, [o, to] = this.way(a), [w, h, b] = d.size, [u, v] = d.turn % 2 ? [b, w] : [w, b], y = beds(this.plot, d)[0]
    let near = 0, far = 400
    for (const [i, least, most] of [[0, d.at[0] - u / 2, d.at[0] + u / 2], [1, y, y + h], [2, d.at[1] - v / 2, d.at[1] + v / 2]]) { const p = (least - o[i]) / to[i], q = (most - o[i]) / to[i]; near = max(near, min(p, q)); far = min(far, max(p, q)) }
    return near < far ? o[1] + to[1] * near : null
  }
  grabs(a) {
    this.stage.setPointerCapture?.(a.pointerId); document.activeElement?.blur?.()
    const [x, y] = this.page.at(a), h = { x, y }, { draft: d } = this
    if (d && !this.job && !this.busy && !this.hands.size) {
      const y = this.holds(a), p = y === null ? null : this.points(a, y)
      if (p) { h.level = y; h.takes = [p[0] - d.at[0], p[1] - d.at[1]] }
    }
    this.hands.set(a.pointerId, h)
  }
  pulls(a) {
    const h = this.hands.get(a.pointerId), [x, y] = this.page.at(a), { view: v } = this
    if (!h) return
    const others = [...this.hands.values()].filter(o => o !== h)
    if (others.length) { const [o] = others, was = hypot(h.x - o.x, h.y - o.y), is = hypot(x - o.x, y - o.y); if (was > 10 && is > 10) this.goes(was / is) }
    else if (h.takes) {
      const p = this.points(a, h.level), { draft: d } = this
      if (p && d) { d.at = p.map((q, i) => round((q - h.takes[i]) / GRID) * GRID); h.moved = true; this.changed(false); this.frames(true) }
    } else { v.turn += (x - h.x) * 0.007; v.tilt = max(0.06, min(1.45, v.tilt + (y - h.y) * 0.006)) }
    h.x = x; h.y = y
  }
  lets(a) { const h = this.hands.get(a.pointerId); this.hands.delete(a.pointerId); if (h?.moved) this.changed() }

  // ---- The panel ----
  // It is made anew when something else is to be seen on it. While one writes only what changes is told anew, by `lives`.
  draw() {
    if (!this.open) return
    if (this.about && !this.shown) this.about = null
    const at = document.activeElement, key = this.panel.contains(at) ? at.dataset.key : null, now = this.draft ? this.at : this.about ? 'about' : 'home', top = this.last === now ? this.body?.scrollTop : 0, { draft: d } = this
    this.last = now; this.lives = []; this.queue = []; this.seen = this.sees()
    const head = el('header'), name = el('div', 'name'), purse = el('span', 'purse'), shut = button('', () => this.hide(), 'close', 'close')
    if (d || this.about) head.append(this.sign('back', 'back', now === 'key' ? 'Back' : 'Back to your land', () => this.backs(), 'close'))
    if (d?.list.length && this.job?.draft !== d && now !== 'key') name.append(this.names())
    else name.append(el('strong', '', !d ? this.about ? this.shown?.title ?? '' : 'The Studio' : now === 'key' ? 'Your Claude' : 'Something new'), el('span', '', this.plot.name))
    this.lives.push(() => { const { wallet } = this.land.book ?? {}; purse.textContent = wallet ? short(wallet) : 'No wallet' }); purse.title = 'The wallet that pays'
    shut.innerHTML = cross; shut.title = 'Back to the valley'; shut.setAttribute('aria-label', 'Close')
    head.append(name, purse, shut)
    this.body = el('div', 'body'); this.foot = el('div', 'foot'); this.panel.dataset.at = now
    d ? this.plan(now) : this.shown ? this.tellsOf(this.shown) : this.home()
    const said = el('p', 'said'); said.setAttribute('role', 'status')
    this.lives.push(() => { const [word, good] = this.word(); said.textContent = word; said.className = 'said' + (good ? ' good' : good === null ? ' wait' : ''); said.hidden = !word })
    this.foot.prepend(said)
    this.panel.replaceChildren(head, ...this.tabs ? [this.tabs] : [], this.body, this.foot); this.tabs = null
    this.tells()
    if (top) this.body.scrollTop = top
    if (key) [...this.panel.querySelectorAll('[data-key]')].find(b => b.dataset.key === key && !b.disabled)?.focus({ preventScroll: true })
    this.inks()
  }
  draws() { this.draft ? (this.tells(), this.plans()) : this.draw() }
  tells() { for (const f of this.lives ?? []) f(); this.frames() }
  word() {
    const { job, draft: d } = this
    if (!this.land.up()) return ['There is no connection to the land office at the moment.', false]
    if (job) { const s = floor((performance.now() - job.since) / 1000), of = job.draft === d ? '' : `, for ${plot(job.plot).name}`; return [job.looks ? `Claude is looking up “${job.looks}”${of}, ${s} s…` : job.thinking ? `Claude is thinking${of}, ${s} s…` : `Claude is building${of}: ${job.n} pieces so far…`, null] }
    if (this.busy) return [this.says || 'One moment…', null]
    return this.words ?? (d?.why ? [d.why, false] : ['', null])
  }
  turnsTo(at) { this.at = at; this.words = null; this.sure = ''; this.draw(); if (!document.body.classList.contains('by-touch')) this.panel.querySelector({ claude: 'textarea', change: 'textarea', key: 'input[type=password]' }[at] ?? '[aria-selected=true]')?.focus({ preventScroll: true }) }
  // One step back: from the key to the wish, from a plan to the land, and then out.
  backs() { const { draft: d } = this; if (!d && this.about) { this.about = null; this.words = null; this.sure = ''; this.draw() } else if (!d || this.job) this.hide(); else if (this.at === 'key') this.turnsTo(d.list.length ? 'change' : 'claude'); else this.leaves() }
  // A button that is a sign; what it does stands in its title.
  sign(key, what, word, act, className = '') { const b = button('', act, className, key); b.innerHTML = ICONS[what]; b.title = word; b.setAttribute('aria-label', word); return b }
  // Something that costs, or that nobody can undo, is only done at the second word.
  twice(key, word, again, act, className = '') {
    const b = button('', () => { if (this.sure !== key) { this.sure = key; this.words = null; this.tells() } else act() }, className, key)
    this.lives.push(() => { const sure = this.sure === key; b.replaceChildren(...sure ? again() : word()); b.classList.toggle('sure', sure) })
    return b
  }
  // ---- Pictures for the cards ----
  // One after the other, so that none of them holds up the valley. `list`: the pieces, or how to get them.
  print(of, list, size) {
    const box = el('span', 'print'), had = this.prints.get(of)
    if (had) box.append(had)
    else this.queue.push(async () => { try { const all = typeof list === 'function' ? await list() : list, c = sketch(all, size); this.prints.set(of, c); box.append(c) } catch { /* then without a picture */ } })
    return box
  }
  async inks() {
    const { queue } = this
    while (queue === this.queue && queue.length) { await new Promise(r => setTimeout(r, 30)); if (queue === this.queue) await queue.shift()() }
  }
  // The same thing is a new object every time the office tells of it.
  known(w) { this.seenWorks ??= new Map(); const word = w.work + (w.v ?? '') + w.size; if (!this.seenWorks.has(word)) this.seenWorks.set(word, {}); return this.seenWorks.get(word) }

  // What one has here, and in the store.
  home() {
    const { body, foot } = this, { mine, packed, lent } = this, kept = drafts.read()[this.id], theirs = (this.standing?.length ?? 0) - mine.length - lent.length, own = holds(this.state)
    if (!this.standing) { body.append(el('p', 'soft', 'Looking at your land…')); return }
    const card = (title, says, print, acts, className = '') => { const row = el('div', 'work' + className), text = el('div', 'text'), does = el('div', 'acts'); does.append(...acts); text.append(el('strong', '', title), el('span', 'soft', says)); row.append(print, text, does); body.append(row) }
    const more = w => button('More', () => { this.about = { work: w.work, editors: null, text: '' }; this.words = null; this.sure = ''; this.draw() }, '', 'more ' + w.work)
    const group = (title, list, does, bins = true) => {
      if (!list.length) return
      body.append(el('h3', '', title))
      for (const w of list) {
        const bin = el('span', 'pic'), away = this.twice('clear ' + w.work, () => [bin], () => ['Take it down'], () => this.wrecks(w), 'tool')
        bin.innerHTML = ICONS.clear; away.title = 'Take it down for good'; away.setAttribute('aria-label', `Take ${w.title} down`)
        card(w.title, area(w.size), this.print(this.known(w), async () => unfold(w.data ?? (await this.land.wants({ do: 'work', work: w.work })).data), w.size), [...does(w), ...bins ? [away] : []])
      }
    }
    if (kept) {
      const had = kept.work ? [...mine, ...lent, ...packed].find(w => w.work === kept.work) : null
      const on = button('Carry on', () => this.begins(had ?? null, had ? kept : { ...kept, work: null }), 'lead', 'on'), off = this.twice('forget', () => ['Forget it'], () => ['Yes, forget it'], () => { this.forgets(); this.sure = ''; this.draw() })
      body.append(el('h3', '', 'Not built yet'))
      card(kept.title || 'Your plan', kept.list.length ? area(kept.size) : `“${kept.wish.trim().slice(0, 60)}”`, this.print({}, kept.list, kept.size), [...had || own ? [on] : [], off], kept.list.length ? ' now' : ' now words')
    }
    const pair = w => [button('Move', () => this.begins({ ...w, plot: this.id }, null, 'place'), '', 'move ' + w.work), button('Change', () => this.begins({ ...w, plot: this.id }, null, 'change'), '', 'change ' + w.work)]
    group('On this plot', mine, w => [...pair(w), this.sign('pack ' + w.work, 'pack', 'Pack away', () => this.packs(w), 'tool'), more(w)])
    group('You may change these too', lent, w => [...pair(w), more(w)], false)
    group('Packed away', packed, w => [...own ? [button('Put it up here', () => this.begins(w), '', 'up ' + w.work)] : [], more(w)])
    if (own && !mine.length && !packed.length && !kept) {
      const box = el('div', 'none'), steps = el('ol'); for (const t of ['Take an example, or tell Claude what you wish for.', 'Put it where you like it. Nobody else sees it yet, and it is kept on this device.', 'Pay for it with your wallet, in test SOL, and it stands there for everybody, as an NFT of yours.']) steps.append(el('li', '', t))
      box.append(el('h2', '', 'Your land is still empty'), steps); body.append(box)
    }
    if (theirs) body.append(el('p', 'soft', theirs === 1 ? 'One more thing here is somebody else’s. It stays.' : `${theirs} more things here are somebody else’s. They stay.`))
    const { room } = this.room(), all = triangles(this.plot.at)
    if (room < all) body.append(this.bar('Used of this plot', () => 1 - room / all))
    if (own) foot.append(button('Build something new', () => { this.forgets(); this.begins(null) }, kept ? '' : 'lead', 'new'))
  }
  // ---- One building ----
  // What is known of the one that is looked at: as it stands here, or as it waits in the store.
  get shown() {
    if (!this.about) return null
    const { work } = this.about, here = this.standing?.find(w => w.work === work), mine = this.land.book?.works?.find(w => w.work === work)
    return here || mine ? { ...here, ...mine, plot: here ? this.id : null, mine: !!mine } : null
  }
  tellsOf(w) {
    const { body, foot, about } = this, part = (title, ...all) => { const p = el('div', 'part'); p.append(el('h3', '', title), ...all); body.append(p); return p }
    const pieces = async () => { const is = this.shown ?? w; return { ...is, data: is.data ?? (await this.land.wants({ do: 'work', work: w.work })).data } }
    body.append(this.print(this.known(w), async () => unfold((await pieces()).data), w.size))
    const chain = part('On Solana', el('p', 'soft', `It is an NFT${w.mine ? ' in your wallet' : ''}. Its owner, its measures, its place and every single piece of it are kept on Solana, where everybody can read them.`), proof(w, { kept: this.proofs, pieces, draws: () => { if (this.open && this.about?.work === w.work) this.draw() } }))
    if (w.writing) chain.append(el('p', 'soft', 'Solana is still writing down its pieces.'))
    foot.hidden = true
    if (!w.mine) return
    // The list: as it is there, or as it is being changed here. It counts once the wallet has signed it.
    const list = about.editors ?? w.editors ?? [], sets = (next, text = '') => { Object.assign(about, { editors: same(next, w.editors ?? []) ? null : next, text }); this.words = null; this.sure = ''; this.draw() }, all = el('div', 'editors')
    for (const who of list) { const row = el('div', 'line'), off = button('Remove', () => sets(list.filter(x => x !== who)), 'plain', 'off ' + who), name = el('b', '', short(who)); name.title = who; row.append(name, off); all.append(row) }
    const i = el('input'), add = button('Add', () => {
      const who = i.value.trim(), no = !isAddress(who) ? 'That is no address of a Solana wallet.' : who === this.land.book?.wallet ? 'That is your own wallet. You may always change it.' : list.includes(who) ? 'That wallet is on the list already.' : ''
      if (no) { this.words = [no, false]; this.tells() } else sets([...list, who])
    }, '', 'add'), row = el('div', 'line')
    Object.assign(i, { type: 'text', value: about.text, maxLength: 60, placeholder: 'Address of a wallet', autocomplete: 'off', spellcheck: false, autocapitalize: 'off' }); i.dataset.key = 'editor'; i.setAttribute('aria-label', 'Address of a wallet that may change it')
    i.oninput = () => { about.text = i.value; if (this.words) { this.words = null; this.tells() } }; i.onkeydown = a => { if (a.code === 'Enter') add.click() }
    row.append(i, add); if (list.length < EDITORS) all.append(row)
    part('Who may change it', el('p', 'soft', `You, and up to ${EDITORS} wallets you trust. They may move it on its plot and change its pieces, which they pay for. They cannot sell it, pack it away or take it down. Who buys it from you starts with an empty list.`), all)
    const save = button('Save the list', () => this.lends(w, list), 'lead', 'save'); foot.hidden = false; foot.append(save)
    this.lives.push(() => { const on = !this.busy && this.able; save.hidden = !about.editors; save.disabled = !on; add.disabled = i.disabled = !!this.busy; stop.hidden = !this.land.trade?.stops })
    const stop = button('Stop waiting', () => this.land.stops(), '', 'stop'); foot.append(stop)
  }
  bar(text, share) {
    const row = el('div', 'much'), b = el('i'), u = el('u'), o = el('span')
    b.append(u); row.append(el('span', 'soft', text), b, o)
    this.lives.push(() => { const s = share(); row.hidden = s === null; u.style.width = min(100, s * 100) + '%'; b.classList.toggle('over', s > 1); o.textContent = ceil(s * 100) + ' %' })
    return row
  }
  // A number to write or to count to.
  number(text, get, set, least) {
    const box = el('div', 'number'), i = el('input'), row = el('span', 'count')
    Object.assign(i, { type: 'number', step: 'any', inputMode: 'decimal', autocomplete: 'off' }); i.dataset.key = text; i.setAttribute('aria-label', text)
    const puts = v => { set(least === undefined ? v : max(least, v)); this.changed() }
    i.onchange = () => { const v = parseFloat(i.value); if (Number.isFinite(v)) puts(v); i.value = neat(get()) }
    i.onkeydown = a => { const way = { ArrowUp: 1, ArrowDown: -1 }[a.code]; if (way) { a.preventDefault(); puts(get() + way * MORE); i.value = neat(get()) } if (a.code === 'Enter') i.blur() }
    for (const [sign, way] of [['−', -1], ['+', 1]]) { const b = button(sign, () => puts(way > 0 ? floor(get() / MORE + 1.001) * MORE : ceil(get() / MORE - 1.001) * MORE), '', text + sign); b.type = 'button'; b.setAttribute('aria-label', `${text}: ${way > 0 ? 'more' : 'less'}`); row.append(b) }
    row.insertBefore(i, row.lastChild); box.append(el('span', '', text), row)
    this.lives.push(() => { if (document.activeElement !== i) i.value = neat(get()) })
    return box
  }
  // ---- A plan, one thing at a time ----
  names() {
    const { draft: d } = this, name = el('input'); Object.assign(name, { type: 'text', maxLength: 40, value: d.title, placeholder: 'Give it a name', autocomplete: 'off' }); name.dataset.key = 'name'; name.setAttribute('aria-label', 'Its name')
    name.oninput = () => { d.title = name.value; this.weighs(); this.tells() }; name.onkeydown = a => { if (a.code === 'Enter') name.blur() }
    return name
  }
  // First what it shall be: an example, or a wish for Claude. Once there is something: where it stands, or what should be different.
  plan(at) {
    const { draft: d, body, foot } = this, busy = this.job?.draft === d, some = !!d.list.length, all = el('fieldset')
    this.lives.push(() => { all.disabled = !!this.busy })
    body.append(all)
    if (busy) { this.waits(all); foot.append(this.asker()); return }
    const ways = some ? [['place', 'Place it'], ['change', 'Change it']] : this.ready().length ? [['examples', 'Examples'], ['claude', 'Ask Claude']] : []
    if (at !== 'key' && ways.length) {
      const tabs = this.tabs = el('div', 'tabs'); tabs.setAttribute('role', 'tablist')
      for (const [to, word] of ways) { const b = button(word, () => this.turnsTo(to), '', 'by ' + to); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', to === at); tabs.append(b) }
    }
    this[{ examples: 'takes', claude: 'wishes', change: 'wishes', place: 'places', key: 'keys' }[at]](all, some)
    if (at === 'claude' || at === 'key') foot.append(this.asker())
    else if (some) this.pays(foot)
    else foot.hidden = true
  }
  // The examples for which there is room here.
  ready() { return SAMPLES.filter(({ size: [w, h, b] }) => [[w, b], [b, w]].some(([u, v]) => u <= this.lot.wide - 2 * SAFE && v <= this.lot.deep - 2 * SAFE)) }
  takes(all) {
    const { draft: d } = this, row = el('div', 'samples')
    for (const s of this.ready()) {
      const b = button('', () => { Object.assign(d, { title: s.title, list: s.list, size: [...s.size] }); if (!this.stays()) d.turn = (d.turn + 1) % 4; this.at = 'place'; this.changed(); this.draw() }, 'sample', s.title), line = el('span', 'line')
      s.price ??= builds(weigh(s.list, s.size).parts); line.append(el('strong', '', s.title), el('span', 'costs', money(s.price))); b.append(this.print(s, s.list, s.size), line); b.title = s.says; row.append(b)
    }
    all.append(row)
  }
  wishes(all, some) {
    const { draft: d } = this, wish = el('textarea'); wish.rows = 3; wish.maxLength = 4000; wish.value = d.wish; wish.dataset.key = 'wish'; wish.oninput = () => { d.wish = wish.value; if (this.words?.[1] === false) this.words = null; this.tells() }
    wish.placeholder = some ? 'A blue roof, and a bench beside the door' : 'A round tower with a pointed roof, a bakery on the ground floor and a balcony full of flowers'
    wish.setAttribute('aria-label', some ? 'What should be different?' : 'What shall it be?')
    const asks = el('div', 'part'), over = el('div', 'line'); over.append(el('h3', '', wish.getAttribute('aria-label'))); if (this.secret) over.append(button('Your key', () => this.turnsTo('key'), 'plain', 'key settings')); asks.append(over, wish); all.append(asks)
    wish.onpaste = a => { const files = [...a.clipboardData?.files ?? []]; if (files.length) { a.preventDefault(); this.brought(files, row) } }
    const row = el('div', 'brought'); this.brings(row)
    if (!some) {
      const row = el('div', 'chips'), from = this.idea ??= floor(Math.random() * IDEAS.length)
      for (const t of [0, 1, 2].map(i => IDEAS[(from + i) % IDEAS.length])) row.append(button(t, () => { d.wish = wish.value = t; this.words = null; this.tells(); wish.focus() }, '', t))
      asks.append(row)
    }
    asks.append(row)
    if (some && d.looks?.length) asks.append(this.sources(d.looks))
    const sizes = el('div', 'numbers'), own = i => [() => d.size[i], v => { d.size[i] = min(i === 1 ? TOP : 70, v) }, 0.5], large = el('div', 'part')
    sizes.append(this.number('Wide', ...own(0)), this.number('Deep', ...own(2)), this.number('High', ...own(1)))
    const sky = el('p', 'soft'); this.lives.push(() => { const more = rises(d.list.length ? d.made?.parts ?? [] : d.size[1]); sky.textContent = more ? `As high as you like. Above ${LOW} m every metre costs a little more than the one below it: ${d.list.length ? 'its height makes' : `${metres(d.size[1])} m make`} ${money(more)} of the price.` : `As high as you like. Above ${LOW} m every metre costs extra.` })
    large.append(el('h3', 'metres', some ? 'Room for it, in metres' : 'How large, in metres'), sizes, sky); all.append(large)
  }
  // Pictures to build after. They stay in this page until Claude gets them with the wish.
  brings(row) {
    const { draft: d } = this, has = d.pictures ??= [], file = el('input'); Object.assign(file, { type: 'file', accept: 'image/*', multiple: true, hidden: true }); file.onchange = () => this.brought([...file.files], row)
    row.replaceChildren(...has.map((p, i) => {
      const b = button('', () => { has.splice(i, 1); this.brings(row) }, 'picture', 'picture ' + i), img = el('img'); img.src = p.view; img.alt = ''; b.append(img, el('span', '', '×')); b.title = 'Without this picture'; b.setAttribute('aria-label', b.title); return b
    }))
    if (has.length < MANY) row.append(file, button(has.length ? 'One more' : 'Add a picture', () => file.click(), '', 'add picture'))
    if (!has.length) row.append(el('span', 'soft', 'Or paste a link, or name something real: Claude looks it up.'))
  }
  async brought(files, row) {
    const { draft: d } = this
    this.words = null
    for (const f of files) {
      if (d.pictures.length >= MANY) { this.words = [`Up to ${MANY} pictures for one wish.`, false]; break }
      try { const p = await reads(f); if (d.pictures.length < MANY) d.pictures.push(p) } catch { this.words = ['This file could not be read as a picture.', false] }
    }
    if (this.draft === d) { this.brings(row); this.tells() }
  }
  // What Claude looked at, for whoever wants to see it too.
  sources(looks) {
    const p = el('p', 'soft', 'Claude looked at: ')
    looks.forEach(({ title, page }, i) => { const a = el('a', '', title); Object.assign(a, { href: page, target: '_blank', rel: 'noopener noreferrer' }); p.append(i ? ', ' : '', a) })
    return p
  }
  asker() {
    const { draft: d } = this, some = !!d.list.length, ask = button('', () => this.job ? this.job.off.abort() : this.claude(), '', 'ask')
    this.lives.push(() => {
      const { job } = this
      ask.textContent = job ? job.draft === d ? 'Stop' : 'Claude is busy elsewhere' : this.at === 'change' ? 'Ask Claude' : some ? 'Ask Claude to change it' : 'Ask Claude to build it'; ask.className = job || this.at === 'change' && !d.wish.trim() ? '' : 'lead'; ask.disabled = !!this.busy || !!job && job.draft !== d
    })
    return ask
  }
  // While Claude builds.
  waits(all) {
    all.append(el('h3', '', 'You wished for'), el('p', 'wish', `“${this.draft.wish.trim()}”`), el('p', 'soft', 'It grows on your land while you watch. That takes a minute or two, for something big a few more. You may close the studio and walk around meanwhile: you hear when it is ready. Only keep the game open, Claude works through this page.'))
    if (this.bell.asks) { const b = button('Tell me outside the game too', async () => { b.disabled = true; await this.bell.ask(); this.draw() }, 'plain', 'bell'); all.append(b) }
  }
  // The player's own way to Claude. Only asked for when it is needed.
  keys(all) {
    const key = el('input'), keeps = el('input'), get = el('a', '', 'Get a key'), models = el('div', 'with'), line = el('div', 'line'), check = el('label', 'check'), { draft: d } = this
    Object.assign(key, { type: 'password', value: this.secret, placeholder: 'sk-ant-…', autocomplete: 'off', spellcheck: false }); key.dataset.key = 'key'; key.setAttribute('aria-label', 'Your key for Claude'); key.oninput = () => { this.secret = key.value; forget.hidden = !this.secret }
    key.onkeydown = a => { if (a.code === 'Enter') this.claude() }
    Object.assign(keeps, { type: 'checkbox', checked: this.keeps }); keeps.onchange = () => { this.keeps = keeps.checked; write(KEY, this.keeps && this.secret.trim() ? this.secret.trim() : null) }
    Object.assign(get, { href: 'https://platform.claude.com/settings/keys', target: '_blank', rel: 'noopener' })
    for (const [id, name, says] of [['claude-opus-5-6', 'Opus 5.6', 'builds best'], ['claude-sonnet-5-6', 'Sonnet 5.6', 'half the price']]) { const b = button('', () => { this.model = id; this.tells() }, '', id); b.append(el('b', '', name), el('small', '', says)); this.lives.push(() => b.setAttribute('aria-pressed', this.model === id)); models.append(b) }
    // Out of the field, out of what this page remembers and out of the browser, all at once.
    const forget = button('Forget it', () => { this.secret = key.value = ''; this.keeps = keeps.checked = false; write(KEY, null); this.words = ['The key is forgotten here. At Anthropic it still works until you delete it there.', true]; this.tells() }, 'plain', 'forget'), part = el('div', 'part')
    this.lives.push(() => { forget.hidden = !this.secret })
    check.append(keeps, el('span', '', 'Keep it on this device')); line.append(check, forget)
    const first = el('p', '', 'Claude builds with a key of your own. '); first.append(get)
    part.append(first, key, line); all.append(part, models, el('p', 'soft', 'The key goes to Anthropic only, never to the game. Anthropic bills every wish to your account there, for a house perhaps some tens of cents; each search of the web adds one cent, and pictures a little more. Kept on this device, whoever uses this browser after you can use it too.'))
    if (d.dollars) all.append(el('p', 'soft', `So far about ${d.dollars < 0.015 ? 'one cent' : '$' + d.dollars.toFixed(2)} for this one.`))
  }
  // Where it stands. The arrows go as one sees it, however the view is turned.
  nudges(across, away) {
    const { draft: d, view: v } = this, q = round(v.turn / (PI / 2)) * PI / 2, [c, s] = [round(cos(q)), round(sin(q))]
    d.at = [d.at[0] + (across * c + away * s) * MORE, d.at[1] + (across * s - away * c) * MORE]; this.changed()
  }
  places(all) {
    const { draft: d } = this, pad = el('div', 'pad'), side = el('div', 'part'), box = el('div', 'placing')
    const turn = this.sign('turn', 'turn', 'Turn it', () => { d.turn = (d.turn + 1) % 4; if (this.stays()) this.changed(); else { d.turn = (d.turn + 3) % 4; this.words = ['There is no room to turn it.', false]; this.tells() } })
    pad.append(this.sign('away', 'away', 'Away from you', () => this.nudges(0, 1)), this.sign('left', 'left', 'To the left', () => this.nudges(-1, 0)), turn, this.sign('right', 'right', 'To the right', () => this.nudges(1, 0)), this.sign('near', 'near', 'Towards you', () => this.nudges(0, -1)))
    side.append(el('p', '', 'Drag it over the land, or use the arrows.'), el('p', 'soft', 'The yellow arrow shows its front.'), button('Centre it', () => { d.at = [0, 0]; this.changed() }, '', 'middle'))
    box.append(pad, side); all.append(box, el('p', 'soft more', 'To look around, drag beside it. To come closer, use the wheel or two fingers.'))
  }
  // What it comes to.
  pays(foot) {
    const { draft: d } = this, { old } = d, rest = el('p', 'soft'), build = this.twice('build', () => [d.same ? 'Nothing changed yet' : d.price === 0 ? old.packed ? 'Put it up' : 'Move it' : `${old ? 'Change it' : 'Build'} for ${money(d.price ?? 0)}`], () => [d.price ? `Yes, for ${money(d.price)}` : 'Yes, do it'], () => this.raises(), 'lead'), poor = el('p', 'soft'), two = el('div', 'two'), stop = button('Stop waiting', () => this.land.stops(), '', 'stop')
    const again = this.twice('again', () => [old ? 'Undo' : 'Start again'], () => [old ? 'Yes, undo it all' : 'Yes, away with it'], () => {
      this.sure = ''; Object.assign(d, old ? { list: old.list, size: [...old.size], title: old.title, ...old.at && { at: [...old.at], turn: old.turn } } : { list: [], title: '' })
      if (!old) this.at = this.ready().length ? 'examples' : 'claude'
      this.changed(); this.draw()
    })
    const asks = this.at === 'change' ? this.asker() : null
    this.lives.push(() => {
      build.classList.toggle('lead', !asks || !d.wish.trim())
      build.disabled = !!this.busy || !!this.job || !!d.why || d.price === null || d.same || !this.able || d.price > 0 && this.rests; stop.hidden = !this.land.trade?.stops; again.disabled = !!this.busy
      const why = !d.same && !d.why ? this.state.early ? 'This land is from before it was kept on Solana. New things can be built as soon as the village has handed it over to your wallet.' : !this.land.book?.wallet ? 'To sign for it, connect a wallet: it is in the menu and in the land office.' : !this.able ? NO['not known'] ?? NO.quiet : d.price && this.rests ? NO.paused ?? NO.quiet : '' : ''
      poor.hidden = !why; poor.textContent = why
      // What lies on Solana with it is no price: it is a deposit, and comes back.
      const { rate } = this.land.chain?.nft ?? {}, lie = rate && d.bytes && !d.kept ? money(ceil(lays(d.bytes, rate, !old) / 1e5) * 1e5) : ''
      rest.hidden = !!why || d.same || !!d.why || d.price === null || !lie && !d.kept
      rest.textContent = lie ? old ? `And ${lie} as a deposit on Solana. The one for how it was goes back to whoever laid it down.` : `And ${lie} as a deposit, for every piece is kept on Solana. Most of it comes back when you take it down.` : 'Your wallet signs it. That costs only the tiny fee of Solana.'
    })
    // How much room it takes is only worth a word when it begins to matter.
    two.append(asks ?? again, build); foot.append(this.bar('Room it takes', () => d.much > 0.5 ? d.much : null), poor, rest, stop, two)
  }
  // Is there room for these measures at all, turned like that?
  stays() { const { draft: d, lot: l } = this, [w, , b] = d.size, [u, v] = d.turn % 2 ? [b, w] : [w, b]; return !d.list.length || u <= l.wide - 2 * SAFE && v <= l.deep - 2 * SAFE }
}
