// The Town Howl on the screen: who hosts, who sits on the stage, who has a paw up. The host picks from it who
// speaks and who comes up; everybody else raises a paw. Names come from strangers and are only ever plain text.
const make = (tag, text = '', className = '') => { const e = document.createElement(tag); e.textContent = text; e.className = className; return e }

export class Talk {
  // `goes()` takes this player up to the stage.
  constructor(root, hall, goes) { Object.assign(this, { root, hall, goes, shown: '', names: [] }) }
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
    const key = JSON.stringify([now, id, open, below, hall.listening, hall.below, hall.panel, hall.speaks, hall.company.mic.on, hall.company.friends.map(f => f.name)])
    if (key !== this.shown) { this.shown = key; this.fill(below) }
    for (const [id, name] of this.names) name.classList.toggle('talks', hall.loud(id))
  }
  fill(below) {
    const { hall, root } = this, { now, hosts } = hall, many = hall.listening, up = now.up.filter(Boolean), all = []
    this.names = []
    if (!hall.open) all.push(make('h2', 'The stage is closed'), make('p', 'There is no connection right now.'))
    else if (!now.host) all.push(make('h2', 'The stage is free'), make('p', 'Go up through the blue curtain and the talk is yours. Everybody in the hall will hear you.'))
    else {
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
    if (foot.firstChild) all.push(foot)
    root.replaceChildren(...all)
  }
}
