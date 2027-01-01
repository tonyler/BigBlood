// The Town Howl on the screen: who hosts, who sits on the stage, who has a paw up. The host picks from it who
// speaks and who comes up; everybody else raises a paw. During a quiz the question and its answers stand above all that. Names come from strangers and are only ever plain text.
import { device } from './prompts.js'

const make = (tag, text = '', className = '') => { const e = document.createElement(tag); e.textContent = text; e.className = className; return e }

const place = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'), points = n => n === 1 ? '1 point' : `${n} points`

export class Talk {
  // `goes()` takes this player up to the stage.
  constructor(root, hall, goes) { Object.assign(this, { root, hall, goes, shown: '', names: [], bar: null, count: null }) }
  button(text, does, className) { const b = make('button', text, className); b.type = 'button'; b.onclick = () => { b.blur(); does() }; return b }
  // A name, and what the host can do with it.
  row(id, ...deeds) {
    const { hall } = this, li = make('li'), name = make('span', hall.name(id))
    this.names.push([id, name])
    li.append(name, ...deeds.map(([text, deed, className]) => this.button(text, () => hall.wants(deed, id), className)))
    return li
  }
  list(title, rows) { if (!rows.length) return []; const ul = make('ul'); ul.append(...rows); return [make('h3', title), ul] }
  // Built again only when something changed: a button must not go away under a finger.
  draw() {
    const { hall, root } = this, { now, id, hosts, open } = hall
    // The list of all players gives way to it at the door.
    if (hall.inside && root.hidden) document.querySelector('#crowd').open = false
    root.hidden = !hall.inside
    if (root.hidden) return
    root.classList.toggle('seated', hall.panel || hall.below)
    const below = hosts ? hall.company.friends.filter(f => f.hall && !now.up.includes(f.id) && !now.hands.includes(f.id) && !now.word.includes(f.id)).map(f => f.id) : []
    const { quiz } = hall, { count, ...asked } = quiz.now
    const key = JSON.stringify([asked, quiz.chosen, quiz.asks, quiz.free, quiz.leads, device.by, now, id, open, below, hall.listening, hall.below, hall.panel, hall.speaks, hall.company.mic.on, hall.company.friends.map(f => f.name)])
    if (key !== this.shown) { this.shown = key; this.fill(below) }
    for (const [id, name] of this.names) name.classList.toggle('talks', hall.loud(id))
    // How many have answered and how long there still is change all the time; the buttons stay as they are.
    if (this.bar) { const share = `scaleX(${Math.min(1, quiz.left / quiz.whole).toFixed(3)})`; if (this.bar.style.transform !== share) this.bar.style.transform = share }
    if (this.count) { const text = count === 1 ? '1 has answered' : `${count} have answered`; if (this.count.textContent !== text) this.count.textContent = text }
  }
  // The quiz: what is asked and what may be answered, then what was right, and who is ahead.
  quiz() {
    const { quiz } = this.hall, { now, chosen } = quiz, all = []
    this.bar = this.count = null
    if (!quiz.on) return all
    const time = () => { const e = make('div', '', 'time'); this.bar = make('i'); e.append(this.bar); return e }
    const best = (title, me) => {
      const rows = (now.top ?? []).map(([id, n]) => { const li = this.row(id); li.append(make('b', String(n))); return li })
      return [...this.list(title, rows), ...me && now.me ? [make('p', `You are ${place(now.me.place)} with ${points(now.me.all)}.`, 'note')] : []]
    }
    if (now.phase === 'wait') all.push(make('h2', 'Quiz Night'), make('p', `${now.of} questions. ${this.hall.below ? 'Be right, and be quick.' : 'Sit down to play along.'}`), time())
    else if (now.phase === 'end') {
      const [first] = now.top ?? []
      all.push(make('h2', !first?.[1] ? 'That was the quiz' : first[0] === this.hall.id ? 'You win the quiz!' : `${this.hall.name(first[0])} wins the quiz!`), ...best('The best noses', true))
    } else {
      const over = now.phase === 'show', answers = make('div', '', 'answers')
      all.push(make('h2', `Question ${now.n} of ${now.of}`), make('p', now.q, 'asked'), time())
      answers.append(...now.a.map((text, i) => {
        const b = this.button('', () => quiz.picks(i), [over && i === now.right ? 'right' : '', i === chosen ? 'mine' : ''].join(' ').trim())
        b.disabled = !quiz.asks
        b.append(make('kbd', device.by === 'pad' ? '▲▶▼◀'[i] : String(i + 1)), make('span', text), ...over ? [make('b', String(now.votes[i]))] : [])
        return b
      }))
      all.push(answers)
      if (!over) { this.count = make('p'); all.push(this.count); if (!this.hall.below && !this.hall.panel) all.push(make('p', 'Sit down to answer.', 'note')) }
      else {
        if (chosen !== null) all.push(make('p', chosen === now.right ? `Right! ${points(now.me?.gain ?? 0)}.` : 'Not this time.', 'note'))
        all.push(...best('The best so far', true))
      }
    }
    return all
  }
  fill(below) {
    const { hall, root } = this, { now, hosts } = hall, many = hall.listening, up = now.up.filter(Boolean), { quiz } = hall, all = []
    this.names = []
    if (hall.open) all.push(...this.quiz())
    if (!hall.open) all.push(make('h2', 'The stage is closed'), make('p', 'There is no connection right now.'))
    else if (!now.host) { if (!quiz.on) all.push(make('h2', 'The stage is free'), make('p', `Go up through the blue curtain and the talk is yours. ${hall.below ? 'Or start a quiz right here.' : 'Or sit down and start a quiz.'}`)) }
    // While a question is open the seats need to see nothing else.
    else if (hosts || !quiz.on) {
      all.push(make('h2', hosts ? 'Your talk' : `${hall.name(now.host)} is the host`), make('p', many === 1 ? '1 is listening' : `${many} are listening`))
      all.push(...this.list('On the stage', up.map(id => this.row(id, ...hosts && id !== hall.id ? [['Make host', 'host'], ['Step down', 'off']] : []))))
      all.push(...this.list('Speaking from a seat', now.word.map(id => this.row(id, ...hosts ? [['Come up', 'up'], ['Thank you', 'take']] : []))))
      all.push(...this.list('Paws up', now.hands.map(id => this.row(id, ...hosts ? [['Speak', 'give', 'lead'], ['Come up', 'up'], ['Not now', 'take']] : []))))
      if (below.length) {
        const more = make('details'), ul = make('ul')
        more.open = this.root.querySelector('details')?.open ?? false
        ul.append(...below.map(id => this.row(id, now.asked.includes(id) ? ['Asked up', 'take'] : ['Come up', 'up'])))
        more.append(make('summary', 'In the seats'), ul); all.push(more)
      }
    }
    const foot = make('div', '', 'foot')
    if (hall.open && now.host) {
      if (hall.speaks && !hall.company.mic.on) foot.append(make('p', 'Your microphone is off.', 'note'))
      if (hall.asked && !hosts) foot.append(make('p', 'You are asked up to the stage.', 'note'), ...hall.below ? [this.button('Go up', this.goes, 'lead')] : [])
      if (hall.below) foot.append(this.button(hall.worded ? 'I am done' : hall.raised ? 'Paw down' : 'Raise a paw', () => hall.key(), hall.worded || hall.raised ? '' : 'lead'))
      else if (!hall.panel && !hosts) foot.append(make('p', 'Sit down to raise a paw.'))
      if (hosts) foot.append(this.button('End the talk', () => hall.wants('end')))
    }
    if (hall.open && quiz.free) foot.append(this.button(quiz.on ? 'Another quiz' : 'Start a quiz', () => quiz.wants('start'), hosts ? '' : 'lead'))
    if (quiz.leads && quiz.now.phase !== 'end') foot.append(...quiz.now.phase === 'ask' ? [] : [this.button(quiz.now.phase === 'wait' ? 'Begin' : 'Go on', () => quiz.wants('next'), 'lead')], this.button('End the quiz', () => quiz.wants('end')))
    if (foot.firstChild) all.push(foot)
    root.replaceChildren(...all)
  }
}
