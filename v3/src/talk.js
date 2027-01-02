// The Town Howl on the screen. While nothing is on it offers the choice; during a talk it shows who is on the stage, who
// has a paw up and who can be invited; during a quiz the question, its answers and who is ahead, and nothing else.
// On a Cup Night it has the table, what comes next, and for the host the buttons to lead it.
// Names and quizzes come from strangers and are only ever plain text.
import { device } from './prompts.js'

const make = (tag, text = '', className = '') => { const e = document.createElement(tag); e.textContent = text; e.className = className; return e }

const place = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'), points = n => n === 1 ? '1 point' : `${n} points`

export class Talk {
  // `goes()` takes this player up to the stage, `plans()` opens the plan of a Cup Night.
  constructor(root, hall, goes, plans) { Object.assign(this, { root, hall, goes, plans, shown: '', names: [], bar: null, count: null, page: '', sure: ['', 0] }) }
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
    const { hall, root } = this, { now, id, open, quiz } = hall, { night } = hall.company, evening = night.on && !quiz.on
    // The list of all players gives way to it at the door.
    if (hall.inside && root.hidden) document.querySelector('#crowd').open = false
    root.hidden = !hall.inside
    if (root.hidden) return
    root.classList.toggle('seated', hall.panel || hall.below); root.classList.toggle('quiz', open && quiz.on); root.classList.toggle('night', evening)
    const others = hall.company.friends.filter(f => f.hall && ![...now.up, ...now.hands, ...now.word].includes(f.id)).map(f => f.id)
    const { count, ...asked } = quiz.now
    const key = JSON.stringify([night.now, evening && night.prizes?.stand, this.page, this.sure[1] > Date.now() && this.sure[0], asked, quiz.chosen, quiz.asks, quiz.leads, device.by, now, id, open, others, hall.listening, hall.below, hall.panel, hall.speaks, hall.company.mic.on, hall.company.friends.map(f => f.name)])
    if (key !== this.shown) { this.shown = key; this.fill(others) }
    for (const [id, name] of this.names) name.classList.toggle('talks', hall.loud(id))
    // How many have answered and how long there still is change all the time; the buttons stay as they are.
    if (this.bar) { const share = `scaleX(${Math.min(1, evening ? night.left * 1000 / night.whole : quiz.left / quiz.whole).toFixed(3)})`; if (this.bar.style.transform !== share) this.bar.style.transform = share }
    if (this.count) { const text = evening ? this.waits(night) : quiz.now.phase === 'ask' ? `${count} answered` : count === 1 ? '1 plays along' : `${count} play along`; if (this.count.textContent !== text) this.count.textContent = text }
  }
  fill(others) {
    const { hall, root } = this, foot = make('div', '', 'foot')
    this.names = []; this.bar = this.count = null
    const all = !hall.open ? [make('h2', 'The stage is closed'), make('p', 'There is no connection right now.')] : hall.quiz.on ? this.quiz(foot) : hall.company.night.on ? this.night(foot, others) : hall.now.host ? this.stage(foot, others) : this.nothing(foot)
    if (foot.firstChild && !all.includes(foot)) all.push(foot)
    root.replaceChildren(...all)
  }
  nothing(foot) {
    foot.append(this.button('Hold a talk or a quiz', () => this.hall.chooses(), 'lead'))
    return [make('h2', 'The stage is free'), make('p', 'Talk to everybody in the hall, or ask them your own questions.')]
  }
  stage(foot, others) {
    const { hall } = this, { now, hosts, invites } = hall, many = hall.listening, all = []
    all.push(make('h2', hosts ? 'Your talk' : `${hall.name(now.host)} has the stage`), make('p', many === 1 ? '1 is listening' : `${many} are listening`))
    if (hall.asked) { const box = make('div', '', 'foot'); box.append(make('p', 'You are invited onto the stage.', 'note'), this.button('Go up', this.goes, 'lead'), this.button('No thanks', () => hall.wants('no'))); all.push(box) }
    all.push(...this.list('On the stage', now.up.filter(Boolean).map(id => { const li = this.row(id, ...hosts && id !== hall.id ? [['Make host', 'host'], ['Send down', 'off']] : []); if (id === now.host) li.firstChild.after(make('small', 'host')); return li })))
    all.push(...this.list('Speaking from a seat', now.word.map(id => this.row(id, ...invites ? [this.invites(id)] : [], ...hosts ? [['Thank you', 'take']] : []))))
    all.push(...this.list('Paws up', now.hands.map(id => this.row(id, ...hosts ? [['Let speak', 'give', 'lead']] : [], ...invites ? [this.invites(id)] : [], ...hosts ? [['Not now', 'take']] : []))))
    if (invites) all.push(...others.length ? this.list('Invite onto the stage', others.map(id => this.row(id, this.invites(id)))) : [make('h3', 'Invite onto the stage'), make('p', now.hands.length + now.word.length ? 'Everybody else is up here.' : 'Nobody else is in the hall yet.')])
    if (hall.speaks && !hall.company.mic.on) foot.append(make('p', 'Your microphone is off.', 'note'), this.button('Turn it on', () => hall.talks(), 'lead'))
    if (hall.below && !hall.asked) foot.append(this.button(hall.worded ? 'I am done' : hall.raised ? 'Paw down' : 'Raise a paw', () => hall.key(), hall.worded || hall.raised ? '' : 'lead'))
    else if (!hall.panel && !hosts && !hall.asked) foot.append(make('p', 'Sit down to raise a paw.'))
    if (hosts) foot.append(this.button('End the talk', () => hall.wants('end')))
    return all
  }
  // How long still, or for whom one waits.
  waits({ now, left, next, game }) {
    const s = Math.ceil(left)
    if (now.phase === 'open') return now.count === 1 ? '1 is in' : `${now.count} are in`
    if (now.phase === 'call') return `in ${s}`
    if (now.phase === 'play') return now.left === 1 ? '1 still plays' : `${now.left} still play`
    return now.phase === 'table' ? now.held ? 'waiting' : `in ${s}` : ''
  }
  // A button that wants to be pressed twice, for what cannot be taken back.
  twice(text, again, does) { const sure = this.sure[0] === text && this.sure[1] > Date.now(); return this.button(sure ? again : text, () => { this.sure = [text, sure ? 0 : Date.now() + 4000]; if (sure) does() }, sure ? 'on' : '') }
  night(foot, others) {
    const { hall } = this, { night } = hall.company, { now, game, next, leads } = night, { phase, n, me } = now, of = now.games.length, all = [], line = make('div', '', 'line')
    const note = text => make('p', text, 'note'), time = () => { const e = make('div', '', 'time'); this.bar = make('i'); e.append(this.bar); return e }, named = (id, name) => id === hall.id ? 'You' : name || 'Somebody'
    const press = (text, does, className) => foot.append(this.button(text, does, className)), turns = (text, page, className) => press(text, () => { this.page = page }, className), touch = device.by === 'touch', { page } = leads ? this : {}
    // What its host can do besides going on: on a phone this has a page of its own, or the scene would vanish behind buttons.
    const leading = () => {
      const does = (text, deed, ...more) => press(text, () => { this.page = ''; deed() }, ...more)
      if (phase === 'table') does(now.held ? 'Go on by itself' : 'Wait', () => night.wants('wait'))
      if (phase === 'play') foot.append(this.twice('End this game', 'End it for all?', () => { this.page = ''; night.wants('settle') }))
      if (!now.pot?.live && !night.prizes?.holds) does('Plan', () => this.plans())
      turns('Players', 'people')
      foot.append(this.twice(n ? 'End the night' : 'Call it off', n ? 'Really end it?' : 'Really?', () => { this.page = ''; night.wants('end') }))
    }
    const pot = night.prizes?.panel(this)
    if (this.page === 'prizes' && pot?.lines.length) {
      foot.append(...pot.deeds); turns('Back', '', 'lead')
      return [make('h2', 'Cup Night prizes'), ...pot.lines]
    }
    if (page === 'people') {
      const ul = make('ul', '', 'people')
      ul.append(...now.all.map(([id, name, here]) => { const li = make('li'); li.append(make('span', named(id, name) + (here ? '' : ' (away)')), ...id === hall.id ? [make('small', 'host')] : [...here ? [this.button('Make host', () => { this.page = ''; night.wants('host', { id }) })] : [], this.button('Send off', () => night.wants('off', { id }))]); return li }))
      turns('Back', '', 'lead')
      return [make('h2', 'Who plays tonight'), ul]
    }
    if (page === 'host' && phase !== 'call' && phase !== 'end') { leading(); turns('Back', '', 'lead'); return [make('h2', 'You lead this night')] }
    this.count = make('p')
    const head = text => { line.append(make('h2', text), this.count); all.push(line) }
    if (phase === 'open') {
      head(now.title)
      all.push(make('p', `${of === 1 ? 'One game' : `${of} games`}, hosted by ${leads ? 'you' : now.host || 'somebody'}. First: ${next.sort}, ${next.name}.`))
      if (now.soon && night.left !== null) all.push(note(night.left > 0 ? `Meant to begin in about ${Math.ceil(night.left / 60)} min.` : 'It may begin any moment.'))
      if (leads && now.count < 2) all.push(note('It takes two to play. The others can join right here or from their menu.'))
      else if (me && !leads) all.push(note('You are in. Until it begins you can go where you like.'))
    } else if (phase === 'call') { head(`${game.sort}: ${game.name}`); all.push(time(), make('p', `Game ${n} of ${of}. ${me ? 'You are taken there.' : ''}`)) }
    else if (phase === 'play') { head(`Game ${n} of ${of}`); all.push(make('p', `${game.sort}: ${game.name}`)) }
    else if (phase === 'table') {
      head(next ? `Next: ${next.name}` : 'That was the last game')
      if (!now.held) all.push(time())
      all.push(make('p', next ? `${next.sort}, game ${n + 1} of ${of}${now.double && n + 1 === of ? '. It counts twice!' : '.'}` : 'The winners are called onto the stage.'))
    } else {
      const first = now.top.filter(([, , sum, , at]) => sum && at === 1); this.count = null
      line.append(make('h2', !first.length ? 'That was the night' : first.length > 1 ? `${first.some(([id]) => id === hall.id) ? 'You share' : `${first.length} share`} the first place!` : first[0][0] === hall.id ? 'You win the night!' : `${first[0][1] || 'Somebody'} wins the night!`)); all.push(line)
    }
    if (n && now.top.length) {
      const ul = make('ul', '', 'best')
      ul.append(...now.top.map(([id, name, sum, gain, at]) => { const li = make('li', '', id === hall.id ? 'you' : ''); li.append(make('b', `${at}.`), make('span', named(id, name)), ...gain && phase === 'table' ? [make('small', `+${gain}`)] : [], make('b', String(sum))); return li }))
      all.push(ul)
      if (me && (phase === 'table' || !now.top.slice(0, touch ? 3 : 8).some(([id]) => id === hall.id))) all.push(note(`${phase === 'table' ? me[3] ? `+${me[3]} for that game. ` : 'No points for that game. ' : ''}You are ${place(me[4])} with ${points(me[2])}.`))
    }

    if (night.invites) press(phase === 'open' ? 'Join the night' : 'Join from the next game', () => night.wants('join'), 'lead')
    if (leads && phase === 'end') { press('Another night', () => this.plans(), 'lead'); press('Close', () => night.wants('end')) } else if (leads) {
      if (phase === 'open') { press(night.prizes?.starts ? 'Start without prizes' : 'Start the night', () => night.goes(), 'lead'); foot.lastChild.disabled = now.count < 2 || !!night.prizes?.holds }
      if (phase === 'call') press('Go in now', () => night.goes(), 'lead')
      else if (phase === 'table') press(next ? 'Next game' : 'Call the winners', () => night.goes(), 'lead')
      if (phase !== 'call') { if (touch) turns('More', 'host'); else leading() }
    } else if (me && phase !== 'end' && !touch) foot.append(this.twice('Leave the night', 'Really leave?', () => night.wants('quit')))
    if (pot?.lines.length) turns(now.pot?.my && !now.pot.my[2] ? 'Your prize' : 'Prizes', 'prizes')
    // Its host may speak from the stage.
    if (hall.now.host) { if (foot.firstChild) all.push(foot); const more = make('div', '', 'foot'), talk = this.stage(more, others); if (more.firstChild) talk.push(more); return [...all, ...talk] }
    return all
  }
  invites(id) { return this.hall.now.asked.includes(id) ? ['Invited', 'take', 'on'] : ['Invite', 'up'] }
  // What is asked and what may be answered, then what was right; and all the time who is ahead.
  quiz(foot) {
    const { hall } = this, { quiz } = hall, { now, chosen } = quiz, all = [], { me } = now, line = make('div', '', 'line')
    const title = now.title, own = now.maker === hall.id, by = now.maker && !own ? ` by ${hall.name(now.maker)}` : '', note = text => make('p', text, 'note')
    const time = () => { const e = make('div', '', 'time'); this.bar = make('i'); e.append(this.bar); return e }
    const sit = own ? 'You ask: read it out, and go on when you like.' : quiz.plays ? '' : 'Sit down to play along.'
    this.count = make('p')
    if (now.phase === 'open') {
      line.append(make('h2', title), this.count)
      all.push(line, make('p', `${now.of} questions${by}, ${now.time} seconds each.`), note(quiz.leads ? own ? 'Everybody in a seat is in. Start when you are ready.' : 'You play along. Start when everybody is there.' : sit || `You are in! ${hall.name(now.by)} will start it.`))
    } else if (now.phase === 'ready') {
      line.append(make('h2', 'Get ready!'), this.count); all.push(line, make('p', sit || 'Be right, and be quick.'), time())
    } else if (now.phase === 'end') {
      const [first] = now.top, best = now.top.filter(([, n]) => n === first[1]); this.count = null
      line.append(make('h2', !first?.[1] ? 'That was the quiz' : best.length > 1 ? `${best.some(([id]) => id === hall.id) ? 'You share' : `${best.length} share`} the first place!` : first[0] === hall.id ? 'You win the quiz!' : `${hall.name(first[0])} wins the quiz!`)); all.push(line)
    } else {
      const over = now.phase === 'show', answers = make('div', '', 'answers')
      if (over) { this.count = null; line.append(make('h2', `Question ${now.n} of ${now.of}`), note(chosen === null ? '' : chosen === now.right ? `Right! +${me?.gain ?? 0}` : 'Not this time')) } else line.append(make('h2', `Question ${now.n} of ${now.of}`), this.count)
      answers.append(...now.a.map((text, i) => {
        const b = this.button('', () => quiz.picks(i), [over && i === now.right ? 'right' : '', i === chosen ? 'mine' : ''].join(' ').trim())
        b.disabled = !quiz.asks
        b.append(make('kbd', device.by === 'pad' ? '▲▶▼◀'[i] : String(i + 1)), make('span', text), ...over ? [make('b', String(now.votes[i]))] : [])
        return b
      }))
      all.push(line, make('p', now.q, 'asked'), time(), answers)
      if (sit && !over) all.push(note(sit))
    }
    if (now.top.length) {
      const shown = now.top.map(([id, n], i) => { const li = this.row(id); li.prepend(make('b', `${1 + now.top.filter(([, k]) => k > n).length}.`)); li.append(make('b', String(n))); li.classList.toggle('you', id === hall.id); return li })
      const parts = now.phase === 'open' ? this.list('In the quiz', now.top.map(([id]) => this.row(id))) : this.list(now.phase === 'end' ? 'The best noses' : 'Who is ahead', shown)
      parts[1].className = 'best'; all.push(...parts)
      // On a phone there is room for three.
      if (me && now.phase !== 'open') all.push(Object.assign(make('p', `You are ${place(me.place)} with ${points(me.all)}.`, 'note'), { hidden: now.top.slice(0, device.by === 'touch' ? 3 : 5).some(([id]) => id === hall.id) }))
    }
    if (quiz.leads) {
      if (quiz.step) foot.append(this.button(quiz.step[0].toUpperCase() + quiz.step.slice(1), () => quiz.goes(), 'lead'))
      else foot.append(this.button('Another quiz', () => hall.chooses(true), 'lead'))
      foot.append(this.button(now.phase === 'open' ? 'Call it off' : now.phase === 'end' ? 'Leave the stage' : 'End the quiz', () => quiz.wants('end')))
    }
    return all
  }
}
