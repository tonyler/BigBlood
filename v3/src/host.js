import { QUIZZES, lacks, missing, ready, tidy } from './game/quizzes.js'
import { button, cross, el } from './land.js'
import { stepTo } from './menu.js'

// What the stage of the Town Howl shall be: whoever finds it free chooses here between a talk, a quiz and a Cup Night, and
// brings the questions for it. Quizzes are written here and kept in this browser; the referee gets one when it is opened.
// What belongs to a Cup Night is in evening.js, which only comes with the first who plans one.
const KEY = 'sunvale.quizzes', fresh = () => ({ q: '', a: ['', '', '', ''], right: 0 })
export const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`
const back = icon('M14.5 5l-7 7 7 7'), tick = icon('M5 12.5l5 5L19 7')
export const SIGNS = {
  Edit: icon('M4 20l1-4.5L16.5 4 20 7.5 8.5 19zM14 6.5l3.5 3.5'), Copy: icon('M9 9h11v11H9zM5.5 15H4V4h11v1.5'), Delete: icon('M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10.5 11v5M13.5 11v5'),
  Earlier: icon('M12 20V5M5.5 11.5L12 5l6.5 6.5'), Later: icon('M12 4v15M5.5 12.5L12 19l6.5-6.5'),
  Stage: icon('M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4M8 21h8'), Quiz: icon('M4 4h16v12h-9l-5 4v-4H4zM9.8 8.5a2.2 2.2 0 1 1 2.9 2.1q-.7.3-.7 1.2M12 13.8v.1'),
  'Cup Night': icon('M7 4h10v5a5 5 0 0 1-10 0zM7 5.5H3.8q-.2 4.5 3.7 4.9M17 5.5h3.2q.2 4.5-3.7 4.9M12 14v3.5M9 17.5h6M7.5 20.5h9')
}
const many = n => n === 1 ? '1 question' : `${n} questions`
const empty = ({ q, a }) => !q && !a.some(Boolean)
const copied = one => ({ ...one, a: [...one.a] })
// What lies in this browser may be older than this page, or nonsense.
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]').slice(0, QUIZZES.kept).map(({ title, time, list }) => ({
      title: tidy(title, QUIZZES.title), time: QUIZZES.times.includes(time) ? time : 20,
      list: list.slice(0, QUIZZES.many).map(({ q, a, right }) => ({ q: tidy(q, QUIZZES.asked), a: [0, 1, 2, 3].map(i => tidy(a[i] ?? '', QUIZZES.answer)), right: [0, 1, 2, 3].includes(right) ? right : 0 }))
    }))
  } catch { return [] }
}
export class Plan {
  // `up()` takes this player onto the stage.
  constructor(root, { hall, up, open, close }) { Object.assign(this, { root, hall, up, told: open, closed: close, open: false, at: 'pick', all: null, quiz: null, n: 0, sure: null, needs: [], free: true })
    // In a field the keys write; only these two do something else.
    root.addEventListener('keydown', a => { if (!a.target.matches?.('textarea,input')) return; if (a.code === 'Escape') { a.stopPropagation(); a.target.blur() } else if (/Enter$/.test(a.code)) { a.preventDefault(); this.goesOn(a.target) } })
  }
  // 'pick': the choice; 'quizzes'; 'night': the Cup Night this player leads, or the plans for one.
  show(at = 'pick') { this.all ??= read(); this.open = true; this.root.hidden = false; this.told(); this.first = at === 'night' ? 'wait' : at; this.goes(this.first); if (at === 'night') this.nights() }
  async nights() {
    if (!this.evening) {
      try { const { Evening } = await import('./evening.js'); this.evening ??= new Evening(this) } catch { this.line.textContent = 'The plans cannot be fetched right now. Try again in a minute.'; return }
      if (!this.open || !['wait', 'pick'].includes(this.at)) return
    }
    const night = this.hall.company.night
    if (!night.leads || night.now.phase === 'end') night.purses().then(() => night.prizes?.plans(() => {
      if (!this.open || this.at !== 'night') return
      // An answer must not take the cursor out of the name of the night.
      const f = document.activeElement, cursor = this.root.contains(f) && f.tagName === 'INPUT' ? [f.selectionStart, f.selectionEnd] : null
      this.draw()
      if (cursor) { const field = this.root.querySelector('input'); field?.focus(); field?.setSelectionRange(...cursor) }
    }))
    const at = this.evening.begins(); if (this.first === 'wait') this.first = at; this.goes(at)
  }
  // `on`: something was chosen, and the mouse stays free for it.
  hide(on = false) { if (!this.open) return; this.saves(); this.evening?.saves(); this.open = false; this.root.hidden = true; document.activeElement?.blur?.(); this.closed(on) }
  key(a) {
    if (a.code === 'Escape') { a.preventDefault(); if (!a.repeat) this.back(); return }
    const step = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[a.code]
    if (step) { a.preventDefault(); stepTo([this.root], step) }
  }
  back() { if (this.at === this.first) this.hide(); else this.goes(this.at === 'edit' ? 'quizzes' : this.evening?.up(this.at) ?? 'pick') }
  goes(at) { if (this.at === 'edit') this.saves(); this.at = at; this.sure = null; this.draw(); if (this.evening?.pages[at]) { this.evening.aims(); return } (at === 'edit' ? this.quiz.title || document.body.classList.contains('by-touch') ? null : this.root.querySelector('input') : this.root.querySelector('.scroll button'))?.focus({ preventScroll: true }) }
  // Enter: the next field, and after the last one the next question, a new one if this was the last.
  goesOn(field) {
    if (this.at !== 'edit') { field.blur(); return }
    const all = [...this.root.querySelectorAll('textarea,input')], next = all[all.indexOf(field) + 1], { list } = this.quiz
    if (next) { next.focus(); return }
    if (this.n + 1 < list.length) this.turnsTo(this.n + 1, true); else if (!missing(list[this.n])) this.adds()
  }
  turnsTo(n, writes = false) { this.n = n; this.sure = null; this.draw(); if (writes) this.root.querySelector('textarea').focus() }
  adds(one = fresh(), at = this.quiz.list.length) { if (this.quiz.list.length < QUIZZES.many) { this.quiz.list.splice(at, 0, one); this.turnsTo(at, true) } }
  // A quiz nothing was written in is not worth keeping.
  saves() {
    this.all = this.all?.filter(z => z.title || z.list.some(({ q, a }) => q || a.some(Boolean))) ?? null
    try { if (this.all) localStorage.setItem(KEY, JSON.stringify(this.all)) } catch { /* private windows may refuse: then it lasts as long as the page */ }
  }
  // Every frame while it is open: somebody else may have taken the stage meanwhile.
  update() {
    if (!this.open) return
    if (this.evening?.pages[this.at]) { this.evening.update(); return }
    if (this.free === this.may) return
    this.free = this.may; this.says()
  }
  // While a Cup Night is on, only who leads it may go up and talk in between, and there is no quiz.
  get may() { const { night } = this.hall.company; return this.hall.may && (!night.on || this.at === 'pick' && night.leads) }
  says() {
    if (this.evening?.pages[this.at]) { this.evening.says(); return }
    for (const b of this.needs) b.disabled = !this.free
    this.line.textContent = this.free ? { pick: 'The stage is free. What shall it be?', quizzes: 'Your own questions, asked from the stage' }[this.at] ?? '' : this.hall.open ? this.hall.company.night.on ? 'A Cup Night is on.' : 'Somebody else has the stage now.' : 'There is no connection right now.'
  }
  only(b) { this.needs.push(b); return b }
  talks() { this.hide(true); this.up() }
  // Opened, not started: that is for later, when everybody is there. Who wrote it presents it from the stage.
  plays(z) {
    if (lacks(z)) { this.quiz = z; this.n = Math.max(0, z.list.findIndex(missing)); this.goes('edit'); return }
    this.hide(true); this.hall.quiz.opens({ title: tidy(z.title, QUIZZES.title), time: z.time, list: z.list.map(ready) })
    this.up()
  }

  draw() {
    const { root } = this, head = el('header'), name = el('div', 'name'), body = el('div', 'scroll ' + this.at), list = root.querySelector('.list')?.scrollTop ?? 0
    const held = document.activeElement?.dataset?.key
    this.needs = []; this.tells = null; this.free = this.may; this.line = el('span')
    const more = this.evening?.pages[this.at]
    if (this.at === 'edit') name.append(this.field('input', this.quiz.title, QUIZZES.title, 'Name of your quiz', t => { this.quiz.title = t }))
    else if (more) this.evening.names(name)
    else name.append(el('strong', '', { pick: 'The Town Howl', quizzes: 'Your quizzes' }[this.at] ?? 'Cup Night'), this.line)
    if (this.at !== 'pick') { const b = button('', () => this.back(), 'close', 'back'); b.innerHTML = back; b.setAttribute('aria-label', 'Back'); head.append(b) }
    const shut = button('', () => this.hide(), 'close', 'close'); shut.innerHTML = cross; shut.setAttribute('aria-label', 'Close')
    head.append(name, shut); root.dataset.at = this.at; root.replaceChildren(head, body); if (more) more.call(this.evening, body); else this[this.at](body); this.says()
    // The list of questions stays where it was, as long as the one that is open can be seen.
    const all = root.querySelector('.list'), on = all?.querySelector('[aria-pressed=true]')
    if (on) { all.scrollTop = Math.max(Math.min(list, on.offsetTop - 4), on.offsetTop + on.offsetHeight + 4 - all.clientHeight); all.scrollLeft = on.offsetLeft - all.clientWidth / 2 + on.offsetWidth / 2 }
    // Whoever plays with keys goes on where they were.
    if (held) [...root.querySelectorAll('[data-key]')].find(b => b.dataset.key === held)?.focus({ preventScroll: true })
  }
  wait(body) { body.append(el('p', '', 'One moment…')) }
  field(tag, value, most, hint, writes) { const f = el(tag); if (tag === 'input') f.type = 'text'; f.value = value; f.maxLength = most; f.placeholder = hint; f.setAttribute('aria-label', hint); f.autocomplete = 'off'; f.oninput = () => { writes(f.value); this.tells?.() }; return f }
  // A small deed with its sign. What cannot be had back is only done at the second word.
  tool(word, does, sure, of = this) {
    const on = sure && this.sure === of, b = button('', () => { if (sure && !on) { this.sure = of; this.draw() } else { this.sure = null; does() } }, 'tool' + (on ? ' sure' : ''), word)
    b.innerHTML = SIGNS[word]; b.append(el('span', '', on ? 'Sure?' : word)); b.title = word; return b
  }
  pick(body) {
    const { night } = this.hall.company, mine = night.leads && night.now.phase !== 'end', card = (title, what, does) => { const b = button('', does, 'kind', title); b.innerHTML = `<i>${SIGNS[title]}</i>`; b.append(el('strong', '', title), el('span', '', what)); return b }
    body.append(this.only(card('Stage', 'Talk to the whole hall. Everybody up there can invite others, and whoever sits below raises a paw to say something.', () => this.talks())),
      card('Quiz', 'Ask your own questions. Everybody in the seats plays along, and it starts when you say so.', () => this.goes('quizzes')),
      card('Cup Night', mine ? 'Yours is on. Change what is still to come.' : 'Several games in one evening for everybody who joins, one table for all of them, and the winners up on the stage.', () => this.nights()))
  }
  quizzes(body) {
    const makes = () => { this.quiz = { title: '', time: 20, list: [fresh()] }; this.all.push(this.quiz); this.n = 0; this.goes('edit') }, full = this.all.length >= QUIZZES.kept
    if (!this.all.length) {
      const box = el('div', 'none'), steps = el('ol'); for (const t of ['Write your questions and mark the right answers.', 'Take the quiz to the stage. Everybody in the hall sees it on the board.', 'Start it when everybody has a seat.']) steps.append(el('li', '', t))
      box.append(el('h2', '', 'Be the host of a quiz'), steps, button('Make a quiz', makes, 'lead')); body.append(box); return
    }
    for (const z of this.all) {
      const no = lacks(z), card = el('div', 'quiz'), cover = button('', () => edits(), 'cover', 'cover'), acts = el('div', 'acts'), edits = () => { this.quiz = z; this.n = no ? Math.max(0, z.list.findIndex(missing)) : 0; this.goes('edit') }
      cover.append(el('strong', '', z.title || 'Without a name'), el('span', '', `${many(z.list.length)}, ${z.time} seconds each`)); cover.title = 'Edit it'
      const copy = this.tool('Copy', () => { this.all.splice(this.all.indexOf(z) + 1, 0, { ...z, title: tidy(z.title, QUIZZES.title - 5) + ' copy', list: z.list.map(copied) }); this.saves(); this.draw() }); copy.disabled = full
      acts.append(no ? button('Finish it', edits, '', 'finish') : this.only(button('Play it', () => this.plays(z), 'lead')), this.tool('Edit', edits), copy, this.tool('Delete', () => { this.all.splice(this.all.indexOf(z), 1); this.saves(); this.draw() }, true, z))
      card.append(cover, ...no ? [el('p', 'said', no)] : [], acts); body.append(card)
    }
    const make = button('', makes, 'new', 'Make a quiz'); make.append(el('b', '', '+'), el('span', '', 'Make a quiz')); make.disabled = full; body.append(make)
  }
  // Written as the hall sees it: the board with the question and its answers, beside it all questions of the quiz.
  edit(body) {
    const { quiz: z } = this, one = z.list[this.n] ??= fresh(), side = el('div', 'side'), list = el('div', 'list'), main = el('div', 'main'), card = el('div', 'board'), ask = el('div', 'answers'), tools = el('div', 'tools'), end = el('div', 'end'), said = el('p', 'said'), hint = el('p', 'hint', 'Tick the right answer.'), go = button('Play it', () => this.plays(z), 'lead')
    const rows = z.list.map((_, i) => { const b = button('', () => this.turnsTo(i), 'nth', 'n' + i), t = el('span'), m = el('i'); m.innerHTML = tick; b.append(el('b', '', String(i + 1)), t, m); b.setAttribute('aria-pressed', i === this.n); return [b, t] })
    const more = button('', () => this.adds(), 'more', 'more'); more.append(el('b', '', '+'), el('span', '', 'Add')); more.lastChild.append(el('i', '', ' a question')); more.disabled = z.list.length >= QUIZZES.many
    list.append(...rows.map(([b]) => b)); side.append(list, more)
    const marks = one.a.map((_, i) => { const b = button('', () => { one.right = i; this.tells() }, 'mark', 'm' + i); b.innerHTML = tick; b.title = 'This is the right answer'; b.setAttribute('aria-label', `Answer ${i + 1} is the right one`); return b })
    const lines = one.a.map((t, i) => { const r = el('div', 'answer'); r.append(el('b', '', String(i + 1)), this.field('input', t, QUIZZES.answer, i < 2 ? `Answer ${i + 1}` : `Answer ${i + 1}, if you like`, t => { one.a[i] = t }), marks[i]); return r })
    const text = this.field('textarea', one.q, QUIZZES.asked, `Write question ${this.n + 1} here`, t => { one.q = t }); text.rows = 2
    const moves = by => { const [q] = z.list.splice(this.n, 1); z.list.splice(this.n + by, 0, q); this.turnsTo(this.n + by) }, drops = () => { z.list.splice(this.n, 1); if (!z.list.length) z.list.push(fresh()); this.turnsTo(Math.min(this.n, z.list.length - 1)) }
    const up = this.tool('Earlier', () => moves(-1)), down = this.tool('Later', () => moves(1)), copy = this.tool('Copy', () => this.adds(copied(one), this.n + 1)), drop = this.tool('Delete', drops, !empty(one), one)
    up.disabled = !this.n; down.disabled = this.n === z.list.length - 1; copy.disabled = more.disabled; drop.disabled = z.list.length === 1 && empty(one)
    ask.append(...lines); card.append(text, ask); hint.append(el('span', '', ' Their order is mixed when you play.')); tools.append(hint, up, down, copy, drop); main.append(card, tools)
    const times = el('div', 'times'); times.append(el('span', '', 'Seconds to answer'), ...QUIZZES.times.map(t => { const b = button(String(t), () => { z.time = t; for (const o of times.querySelectorAll('button')) o.setAttribute('aria-pressed', o === b) }, '', 't' + t); b.setAttribute('aria-pressed', t === z.time); return b }))
    end.append(times, said, this.only(go))
    card.onclick = a => { if (a.target === card) text.focus() }
    body.append(side, main, end)
    // While one writes, only what it says about it changes.
    this.tells = () => {
      const no = lacks(z); said.textContent = no || `${many(z.list.length)}, ready to play`; said.classList.toggle('good', !no)
      tools.firstChild.hidden = !one.a.some(t => t.trim()); go.classList.toggle('lead', !no)
      rows.forEach(([b, t], i) => { const q = z.list[i], lacking = missing(q); t.textContent = q.q.trim() || 'New question'; b.classList.toggle('lacks', !!lacking); b.setAttribute('aria-label', `Question ${i + 1}${lacking ? ', ' + lacking : ''}`) })
      marks.forEach((b, i) => { const on = i === one.right && !!one.a[i].trim(); b.setAttribute('aria-pressed', on); lines[i].classList.toggle('right', on); b.disabled = !one.a[i].trim() })
    }
    this.tells()
  }
}
