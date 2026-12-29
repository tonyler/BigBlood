// What a player sees over a game of paintball or dodgeball: where it aims, what is left in the
// hopper, how much it can still take, who got whom, and the paint on its own glasses.
const el = (tag, className = '', text = '') => { const e = document.createElement(tag); e.className = className; e.textContent = text; return e }
const { min, max, sin, cos, ceil, PI } = Math
const HIGH = 360
const say = (e, text) => { if (e.textContent !== text) e.textContent = text }

export class Fighting {
  constructor(root) {
    this.root = root
    this.glass = el('canvas'); this.g = this.glass.getContext('2d')
    this.aim = el('div', 'aim'); this.aim.innerHTML = '<i></i><i></i><i></i><i></i><b></b><u></u>'
    this.feed = el('ul', 'feed'); this.out = el('div', 'out'); this.gear = el('div', 'gear')
    this.life = el('div', 'life'); this.shots = el('div', 'shots'); this.luck = el('div', 'luck')
    this.gear.append(this.life, this.shots, this.luck)
    root.replaceChildren(this.glass, this.aim, this.feed, this.gear, this.out)
    this.seen = {}; this.dirty = false
  }
  // Writes to the page only what is new.
  put(key, value, write) { if (this.seen[key] !== value) { this.seen[key] = value; write(value) } }
  show(game, phase, wide, high) {
    const { root } = this, on = !!game
    this.put('on', on, v => { root.hidden = !v; document.body.classList.toggle('fighting', v) })
    if (!on) return
    const { me, t } = game, live = !me.down && phase !== 'done'
    this.put('aim', live, v => { this.aim.hidden = !v })
    this.put('gear', phase === 'done', v => { this.gear.hidden = v })
    if (live) {
      this.put('on target', !!game.aimed, v => this.aim.classList.toggle('on', v))
      const f = me.body, open = (game.kick ?? 0) * 7 + (f?.grounded ? 0 : 5) + (f?.go ? min(5, Math.hypot(f.go[0], f.go[1]) * 60) : 0)
      this.put('open', Math.round(open * 2) / 2, v => this.aim.style.setProperty('--open', v + 'px'))
      this.put('hit', game.flash > 0.02 ? Math.round(min(1, game.flash) * 10) / 10 : 0, v => this.aim.style.setProperty('--hit', v))
      this.put('head', game.flash > 1, v => { if (v) this.aim.classList.add('head'); else if (!(game.flash > 0.02)) this.aim.classList.remove('head') })
      this.put('wait', game.waits?.(t) ?? 0, v => this.aim.style.setProperty('--wait', v))
    }
    this.put('coat', me.coat, v => root.style.setProperty('--coat', '#' + v))
    const { life = null, shots = null, luck = [] } = game.gear?.(t) ?? {}
    this.put('life', life && life.join(), () => { this.life.replaceChildren(...Array.from({ length: life?.[1] ?? 0 }, (_, i) => el('i', i < life[0] ? 'full' : ''))) })
    this.put('shots', shots, v => { this.shots.hidden = v === null; say(this.shots, v ?? '') })
    this.put('luck', luck.map(l => l[0] + ceil(l[1])).join(), () => this.luck.replaceChildren(...luck.map(([word, left]) => el('span', '', `${word} ${ceil(left)}`))))
    this.put('feed', game.feed.filter(f => t - f[2] < 6).map(f => f[2] + (f[0]?.id ?? '') + f[1].id).join(), () => {
      this.feed.replaceChildren(...game.feed.filter(f => t - f[2] < 6).map(([who, whom]) => {
        const li = el('li', who?.mine ? 'mine' : whom.mine ? 'me' : ''), name = o => { const b = el('b', '', o.mine ? 'You' : o.name); b.style.setProperty('--of', '#' + o.coat); return b }
        if (who) li.append(name(who), ` ${game.verb ?? 'painted'} `, whom.mine ? Object.assign(name(whom), { textContent: 'you' }) : name(whom)); else li.append(name(whom), ' fell off')
        return li
      }))
    })
    const last = game.feed.findLast(f => f[1] === me)
    this.put('out', me.down && phase !== 'done' ? (last?.[0] ? `${last[0].name} got you` : 'You fell off') + ` · back in ${max(1, ceil(me.down - t))}` : '', v => { this.out.hidden = !v; say(this.out, v) })
    this.wipe(game.drops ?? [], t, wide, high)
  }
  // Paint on the glasses runs down and is gone after a while.
  wipe(drops, t, wide, high) {
    if (!drops.length && !this.dirty) return
    const { glass, g } = this, w = Math.round(HIGH * wide / high)
    if (glass.width !== w || glass.height !== HIGH) { glass.width = w; glass.height = HIGH } else g.clearRect(0, 0, w, HIGH)
    this.dirty = drops.length > 0
    for (const [x, y, size, colour, when, seed] of drops) {
      const age = t - when, r = size * HIGH * (0.6 + 0.4 * min(1, age * 8)), u = w / 2 + x * w * 0.62, v = HIGH / 2 - y * HIGH * 0.72 + age * 5
      g.globalAlpha = min(1, max(0, (5 - age) / 1.4))
      // A round blot with thick arms, drops thrown off it, and what runs down: one shape, so one line goes round it all.
      const blot = new Path2D(), dot = (x, y, r) => { blot.moveTo(x + r, y); blot.arc(x, y, r, 0, 7) }, chance = i => (seed * (7.3 + i * 3.7) + i * 0.618) % 1
      dot(u, v, r * 0.56)
      for (let i = 0; i < 9; i++) {
        const a = (i + 0.7 * chance(i)) / 9 * 2 * PI, far = r * (0.52 + 0.3 * chance(i + 9)), k = r * (0.1 + 0.11 * chance(i + 4)), c = cos(a), q = sin(a)
const arm = [[0, 1.5], [far, 0.75], [far, -0.75], [0, -1.5]].map(([f, w]) => [u + c * f + q * k * w, v + q * f - c * k * w]); blot.moveTo(...arm[0]); for (const p of arm.slice(1)) blot.lineTo(...p); blot.closePath()
        dot(u + c * far, v + q * far, k)
        if (i % 2) dot(u + c * far * 1.45, v + q * far * 1.45, k * 0.55)
      }
      for (let i = 0; i < 3; i++) { const x = u + r * ((i - 1) * 0.33 + 0.14 * sin(seed * 30 + i)), w = r * (0.05 + 0.03 * chance(i)), end = v + r * 0.4 + r * (0.5 + 0.9 * chance(i + 2)) * (1 - Math.exp(-age * 0.9)); blot.rect(x - w, v, w * 2, end - v); dot(x, end, w * 1.35) }
      g.lineWidth = 4; g.strokeStyle = '#2e1e1a'; g.stroke(blot); g.fillStyle = '#' + colour; g.fill(blot)
      g.globalAlpha *= 0.5; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(u - r * 0.2, v - r * 0.25, r * 0.13, r * 0.07, -0.7, 0, 7); g.fill()
    }
    g.globalAlpha = 1
  }
}
