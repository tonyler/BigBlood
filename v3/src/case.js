// Who Ate the Pie? on the screen: this dog's jobs, the meeting with everybody to vote for, and who it was. Over the
// places that matter to this dog hang small signs with the way there. Names come from strangers and are only ever plain text.
import { JOBS, STANDS, TRAITS } from './game/bakery.js'
import { device } from './prompts.js'
import { page } from './sideways.js'

const make = (tag, text = '', className = '') => { const e = document.createElement(tag); e.textContent = text; e.className = className; return e }
const points = n => n === 1 ? '1 point' : `${n} points`

export class Case {
  constructor(root, tags, pie) { Object.assign(this, { root, tags, pie, shown: '', bar: null, whole: 1, signs: [] }) }
  button(text, does, className = '') { const b = make('button', text, className); b.type = 'button'; b.onclick = () => { b.blur(); does() }; return b }
  list(title, rows) { if (!rows.length) return []; const ul = make('ul'); ul.append(...rows); return [make('h3', title), ul] }
  // Built again only when something changed: a button must not go away under a finger.
  draw(camera, hidden) {
    const { pie, root } = this, { now, phase } = pie
    this.above(camera, hidden || !pie.in)
    root.hidden = !pie.in || pie.company.hall.inside
    if (root.hidden) return
    const meets = phase === 'talk' || phase === 'told'
    root.classList.toggle('seated', meets || phase === 'end')
    root.classList.toggle('meets', meets)
    const { left, me, ...rest } = now, key = JSON.stringify([rest, me && [me.jobs, me.guilty, me.ate], pie.id, device.by, [...pie.struck], now.all.map(([id]) => pie.name(id))])
    if (key !== this.shown) {
      const turns = this.phase !== phase
      if (turns) { this.phase = phase; this.whole = Math.max(1, pie.left); document.querySelector('#crowd').open = false }
      this.shown = key; this.bar = null; root.replaceChildren(...this.fill())
      if (turns) root.scrollTop = 0
    }
    if (this.bar) { const share = `scaleX(${Math.min(1, pie.left / this.whole).toFixed(3)})`; if (this.bar.style.transform !== share) this.bar.style.transform = share }
  }
  time() { const e = make('div', '', 'time'); this.bar = make('i'); e.append(this.bar); return e }
  foot(...all) { const e = make('div', '', 'foot'); e.append(...all); return e }
  row(text, more = '', className = '') { const li = make('li', '', className); li.append(make('span', text), ...more ? [make('b', more)] : []); return li }
  fill() {
    const { pie } = this, { now } = pie, { phase, file, me } = now
    if (phase === 'wait') return [
      make('h2', 'Who Ate the Pie?'), make('p', now.all.length < 3 ? 'With three dogs or more, one of you is the thief. With fewer, it was somebody from the village.' : 'One of you will be the thief. Nobody else will know.'), this.time(),
      ...this.list('Playing', now.all.map(([id, n]) => this.row(pie.name(id), n ? points(n) : ''))), this.foot(this.button('Start now', () => pie.wants('go'), 'lead'), this.button('Leave', () => pie.wants('leave')))
    ]
    if (phase === 'talk') return this.talk()
    if (phase === 'told') return [make('h2', now.told.who ? `${pie.name(now.told.who)} did not do it` : 'Nobody was named'), make('p', now.told.who ? `The thief is still among you. ${now.told.who === pie.id ? 'You have' : pie.name(now.told.who) + ' has'} no vote any more, but can still work.` : 'The thief is still among you.'), ...this.counted()]
    if (phase === 'end') return this.end()
    const jobs = this.list(pie.guilty ? 'Jobs to pretend' : 'Your jobs', me.jobs.map(([n, done]) => this.row(JOBS[n][1], JOBS[n][2], done ? 'done' : '')))
    if (pie.guilty) return [make('h2', 'You are the thief'), make('p', `Eat ${now.need} pies and do not get caught. ${me.ate} eaten so far.`), ...this.list('The pies', now.pies.map(([s, gone]) => this.row(STANDS[s][1], gone ? 'eaten' : '', gone ? 'done' : ''))), ...jobs]
    if (!file) return [make('h2', 'Do your jobs'), make('p', 'One of you eats the pies. Bark at an empty plate to call everybody.'), ...now.out.includes(pie.id) ? [make('p', 'You have no vote any more.', 'note')] : [], ...jobs]
    const no = v => file.wrong.includes(v) || pie.struck.has(v)
    return [
      make('h2', 'Somebody eats the pies'), make('p', file.clues.length ? pie.open.length ? 'What was seen so far:' : 'Only one dog fits. Find it and accuse it:' : 'Each job gets you a clue. Then find the dog that fits and accuse it.'), ...file.clues.map(([t, yes]) => make('p', TRAITS[t][yes ? 1 : 2], 'note')),
      make('p', file.tries === 1 ? 'One guess left.' : `${file.tries} guesses left.`),
      ...this.list('It could be', file.dogs.map((n, i) => { const li = this.row('', '', no(n) ? 'done' : ''), b = this.button('', () => pie.strikes(n), 'cross'); b.disabled = file.wrong.includes(n); b.append(...device.by === 'keys' ? [make('kbd', String(i + 1))] : [], make('span', pie.folk(n).name)); li.replaceChildren(b); return li })), ...jobs
    ]
  }
  talk() {
    const { pie } = this, { now } = pie, { by, s, ago, gone, done, of, last } = now.called, who = pie.name(by), answers = make('div', '', 'answers')
    answers.append(...pie.others.map((id, i) => {
      const b = this.button('', () => pie.wants('vote', id), now.mine === id ? 'mine' : '')
      b.disabled = !pie.votes || now.mine === id
      b.append(...device.by === 'keys' && i < 9 ? [make('kbd', String(i + 1))] : [], make('span', pie.name(id)), ...now.voted.includes(id) ? [make('b', 'voted')] : now.out.includes(id) ? [make('b', 'no vote')] : [])
      return b
    }))
    return [
      make('h2', last ? 'The last vote' : 'Who ate the pie?'), make('p', last ? 'Time is up. Name the thief now, or it gets away.' : s === undefined ? `${who} asked Rusk to ring the bell.` : `${who} found an empty plate near ${STANDS[s][1]}. It was eaten ${ago < 8 ? 'just now' : `about ${Math.round(ago / 5) * 5} seconds ago`}.`),
      make('p', `${gone} of ${now.need} pies gone, ${done} of ${of} jobs done.`, 'note'), this.time(), answers,
      ...pie.votes ? [this.foot((b => { b.disabled = now.mine === 0; return b })(this.button('Nobody', () => pie.wants('vote', 0), now.mine === 0 ? 'lead' : '')))] : [make('p', 'You have no vote any more.', 'note')]
    ]
  }
  counted() { const { pie } = this, { told } = pie.now; return told ? this.list('The votes', told.votes.map(([id, v]) => this.row(pie.name(id), v === null ? 'did not vote' : v ? pie.name(v) : 'nobody'))) : [] }
  end() {
    const { pie } = this, { over: { won, why, who, f, ate }, need, all, again } = pie.now, mine = who === pie.id, thief = f === undefined ? mine ? 'You' : who ? pie.name(who) : 'Somebody' : pie.folk(f).name
    const title = !won ? 'The game is over' : won === 'town' ? why === 'ran' ? 'The thief ran away!' : mine ? 'They caught you!' : 'The thief is caught!' : mine ? 'You got away with it!' : 'The thief got away!'
    const text = {
      jobs: `All jobs are done. ${thief} ate the pies and ${mine ? 'have' : 'has'} to bake new ones.`, named: `${thief} ate the pies.`, ran: `${thief} ran away with cherries on the nose.`, few: `Too few dogs are left. ${thief} ate the pies.`,
      full: `${thief} ate all ${need} pies.`, mute: `Nobody is left to name the thief. ${thief} did it.`, late: `Time is up. ${thief} ate the pies.`, wrong: `No guesses left. ${thief} did it.`
    }[why]
    return [
      make('h2', won === 'town' && why === 'jobs' ? 'The village wins!' : title), make('p', text), make('p', `${ate} of ${need} pies were eaten.`, 'note'), this.time(), ...this.counted(),
      ...this.list('Points', [...all].sort((a, b) => b[1] - a[1]).map(([id, n]) => this.row(pie.name(id), String(n)))),
      this.foot(again.includes(pie.id) ? make('p', 'Waiting for the others.', 'note') : this.button('Play again', () => pie.wants('again'), 'lead'), this.button('Leave', () => pie.wants('leave')))
    ]
  }
  // The signs, each where its place shows on the screen; through walls too, for they are only the way there.
  above(camera, hidden) {
    const { signs, tags, pie } = this, all = hidden ? [] : pie.marks()
    while (signs.length < all.length) { const e = make('div', '', 'tag job'); tags.append(e); signs.push(e) }
    signs.forEach((e, i) => {
      const m = all[i], p = m && (this.at ??= camera.position.clone()).set(m[0], m[1], m[2]).project(camera), show = !!m && p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && m[4] > 2
      if (e.hidden === show) e.hidden = !show
      if (!show) return
      e.style.transform = `translate(${((p.x + 1) / 2 * page.wide).toFixed(1)}px,${((1 - p.y) / 2 * page.high).toFixed(1)}px) translate(-50%,-100%) scale(.85)`
      const text = `${m[3]} · ${m[4]} m`
      if (e.textContent !== text) e.textContent = text
    })
  }
}
