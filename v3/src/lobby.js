import { plain } from './game/friends.js'
import { houseAt } from './world/plan.js'
import { page } from './sideways.js'
import { room } from './game/watch.js'

// What tells players apart: the screen that asks for a name, the list of who is here, and the
// name above every head. Names come from strangers, so they are only ever set as plain text.
const el = (tag, className = '', text = '') => { const e = document.createElement(tag); e.className = className; e.textContent = text; return e }
const recall = key => { try { return localStorage.getItem(key) } catch { return null } }
const save = (key, value) => { try { localStorage.setItem(key, value) } catch { /* private windows may refuse */ } }
const FAR = 38

export class Lobby {
  // `enter(name, talk)` starts the game, `mic()` switches the microphone.
  constructor({ enter, mic }) {
    const $ = id => document.querySelector(id)
    Object.assign(this, { form: $('#name'), crowd: $('#crowd'), micro: $('#mic'), tags: $('#tags') })
    this.input = this.form.querySelector('input[type=text]'); this.talk = this.form.querySelector('input[type=checkbox]')
    this.input.value = recall('sunvale.name') ?? ''
    this.talk.checked = recall('sunvale.talk') === '1'
    this.input.addEventListener('focus', () => this.form.classList.add('typed'))
    this.form.onsubmit = a => {
      a.preventDefault()
      this.input.blur()
      if (this.input.value.trim()) save('sunvale.name', plain(this.input.value))
      save('sunvale.talk', this.talk.checked ? '1' : '0')
      enter(this.input.value, this.talk.checked)
    }
    this.micro.onclick = () => { mic(); this.micro.blur() }
    this.sum = this.crowd.querySelector('summary'); this.list = this.crowd.querySelector('ul'); this.roll = el('ul', 'roll')
    this.crowd.open = matchMedia('(pointer:fine)').matches
    this.state = 'looking'; this.shown = ''; this.name = ''
    this.marks = new Map()              // friend -> its name in the valley
  }
  close(name) { this.name = name; this.form.hidden = true; this.crowd.hidden = this.micro.hidden = false }
  microphone(on, failed = false) {
    this.failed = failed
    this.micro.setAttribute('aria-pressed', on)
    this.micro.title = failed ? 'The browser gave no microphone' : on ? 'Your voice is on (N)' : 'Your voice is off (N)'
    this.micro.setAttribute('aria-label', this.micro.title)
    this.micro.classList.toggle('failed', failed)
  }
  // Who is here. Built again only when something changed.
  people(friends, net) {
    const here = friends.length + 1
    const note = { looking: 'Looking for others…', alone: 'You are the first one here', offline: 'No connection, you play alone', old: 'There is a newer version of the game. Please reload the page', apart: 'Somebody is here, but your networks do not let you meet. Being on the same Wi-Fi helps.', full: 'All valleys are full: playing alone until there is room', together: '' }[net.state]
    const key = JSON.stringify([net.state, net.valley, friends.map(f => [f.id, f.name, f.muted, f.talk > 0.06, f.wake])])
    if (key === this.shown) return
    this.shown = key
    this.sum.textContent = here + (here === 1 ? ' player here' : ' players here') + (net.valley > 1 ? ' · valley ' + net.valley : '') + ({ offline: ' · no connection', old: ' · reload the page', apart: ' · cannot meet' }[net.state] ?? '')
    // A phone shows the list in the menu only, unless something is wrong.
    this.crowd.classList.toggle('odd', ['offline', 'old', 'full', 'apart'].includes(net.state))
    for (const ul of [this.list, this.roll]) this.fill(ul, friends, note)
  }
  // A line for everybody. Those who stay keep theirs, so that a finger on a name still hits it while that dog talks.
  fill(ul, friends, note) {
    const old = new Map([...ul.children].map(li => [li.dataset.id, li])), keep = (id, make = li => li) => { const li = old.get(id) ?? make(el('li')); li.dataset.id = id; return li }
    const me = keep('me'), rows = friends.map(f => {
      const li = keep('f' + f.id, li => { const b = el('button'); b.append(el('span'), el('small')); li.append(b); return li }), b = li.firstChild
      b.className = [f.muted ? 'hushed' : f.talk > 0.06 ? 'talks' : '', f.name && f.wake === false ? 'sleeps' : ''].join(' ')
      b.firstChild.textContent = f.name || 'Somebody'; b.lastChild.textContent = f.muted ? 'Muted' : 'Mute'
      b.title = f.muted ? 'Hear this player again' : 'Do not hear this player'
      b.setAttribute('aria-pressed', !!f.muted)
      b.onclick = () => { f.muted = !f.muted; if (ul === this.list) b.blur() }
      return li
    }), last = note ? [keep('note', li => { li.className = 'note'; return li })] : []
    me.textContent = this.name + ' (you)'; if (note) last[0].textContent = note
    const now = [me, ...rows, ...last]
    for (const li of old.values()) if (!now.includes(li)) li.remove()
    now.forEach((li, n) => { if (ul.children[n] !== li) ul.insertBefore(li, ul.children[n] ?? null) })
  }
  // Names float above the heads of whoever can be seen.
  above(friends, camera, walls, dt, hidden) {
    for (const [f, tag] of this.marks) if (!friends.includes(f)) { tag.remove(); this.marks.delete(f) }
    const eye = camera.position, home = houseAt(eye.x, eye.z, eye.y - 0.6)?.key
    for (const f of friends) {
      let tag = this.marks.get(f)
      if (!tag) { this.marks.set(f, tag = el('div', 'tag')); tag.hidden = true; this.tags.append(tag) }
      const y = f.foot + (f.ride ? 1.12 : f.swimming ? 1.0 : f.crouching ? 1.05 : 1.3), dx = f.x - eye.x, dy = y - eye.y, dz = f.z - eye.z, d = Math.hypot(dx, dy, dz)
      let show = !hidden && f.here && !!f.look && d < FAR && d > 0.3 && houseAt(f.x, f.z, f.foot)?.key === home
      if (show) {
        // Not through walls. Looking that up now and then is enough.
        if ((f.peek = (f.peek ?? 0) - dt) <= 0) { f.peek = 0.3; f.behind = d > 1.2 && !f.car && !f.hall && room(walls, eye.x, eye.y, eye.z, dx / d, dy / d, dz / d, d - 0.6) < d - 0.9 }
        show = !f.behind
      }
      if (show) {
        const p = camera.position.clone().set(f.x, y, f.z).project(camera)
        show = p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1
        if (show) {
          const size = Math.max(0.62, Math.min(1.1, 4.5 / d))
          tag.style.transform = `translate(${((p.x + 1) / 2 * page.wide).toFixed(1)}px,${((1 - p.y) / 2 * page.high).toFixed(1)}px) translate(-50%,-100%) scale(${size.toFixed(2)})`
          tag.style.opacity = Math.min(1, (FAR - d) / 8).toFixed(2)
          if (tag.textContent !== f.name) tag.textContent = f.name
          tag.classList.toggle('talks', f.talk > 0.06); tag.classList.toggle('sleeps', !f.wake); tag.classList.toggle('asks', !!f.paw)
        }
      }
      tag.hidden = !show
    }
  }
}
