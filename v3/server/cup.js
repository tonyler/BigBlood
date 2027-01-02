import { createHash, randomBytes } from 'node:crypto'
import { bytes, isAddress } from '../src/game/chain.js'
import { agreed as signs } from './chain.js'

// The prizes of one Cup Night, as its valley knows them. It has no key and never speaks to Solana: it asks at the door (prizes.js),
// and hears from there what the chain shows. What goes to the door is put together here, out of what the referee itself has seen;
// of a page's words only these are used: which prizes, a signed paper, and a ticket that it has shown to be its own.
// Whatever is wrong with the prizes, the evening goes on: only its beginning waits for them, and not if its host does not want to.
export const CUP = { look: 1, late: 12, known: 30, hold: 600, words: [12, 0.6], tx: 1700 }
const DEEDS = ['may', 'make', 'made', 'ticket', 'drop', 'mine', 'take', 'took'], KEY = /^[0-9a-f]{32}$/
// What a page signs to show that a ticket is its own: good for this visit only, for the number of a visit is never given twice.
export const shows = id => `Sunvale prize ticket for ${id}`
const LIVE = ['sent', 'open', 'start', 'on', 'ranks', 'wait', 'pay', 'over'], short = (v, n) => typeof v === 'string' && v.length <= n

export class Cup {
  constructor(night) { this.night = night; this.clear() }
  // `list`: who plays for the prizes, [{ who, key, ticket, name, points }], from the start on; `dropped`: the host wants to play without.
  clear() { Object.assign(this, { token: null, pot: null, heard: 0, asked: 0, asking: false, list: null, listed: null, starting: false, dropped: false, sent: false, games: 0, why: '' }) }
  get judge() { return this.night.judge }
  // Is there a pot that counts?
  get live() { return !!this.token && !this.dropped && LIVE.includes(this.pot?.is) }
  door(m, p, answers) { const { office } = this.judge; if (office) office({ t: 'prize', ...m }, p?.name ?? '', p?.home ?? null, answers ?? (() => {})); else answers?.({ no: 'off' }) }

  // ---- What a page asks ----
  asks(p, m, now) {
    const { judge, night } = this, { do: deed, q, key } = m
    if (!DEEDS.includes(deed) || !Number.isSafeInteger(q) || !short(key, 32) || !KEY.test(key) || (p.deed ??= key) !== key) return judge.strikes(p, 'nonsense')
    const answer = a => { if (judge.players.get(p.id) === p) judge.tell(p.id, { t: 'prize', q, ...a }) }, no = why => { answer({ no: why }); return true }
    if (!judge.spares(p, 'prize', now)) { judge.note(p, 'too many words'); return no('busy') }
    if (!judge.office) return no('off')
    if (deed === 'ticket') {
      let s = null; try { s = bytes(m.s) } catch { /* then it is not signed */ }
      if (!short(m.ticket, 44) || !signs(m.ticket, Buffer.from(shows(p.id)), s)) return judge.strikes(p, 'nonsense')
      p.ticket ??= m.ticket; answer({ ok: p.ticket === m.ticket }); night.tells(now); return true
    }
    if (deed === 'may' || deed === 'mine') { this.door({ do: deed, key, ticket: p.ticket }, p, answer); return true }
    if (deed === 'take') { if (!short(m.night, 44) || !isAddress(m.night) || !Number.isInteger(m.slot) || m.slot < 0 || m.slot > 9) return judge.strikes(p, 'nonsense'); this.door({ do: deed, key, ticket: p.ticket, night: m.night, slot: m.slot }, p, answer); return true }
    if (deed === 'took') { if (!short(m.tx, CUP.tx)) return judge.strikes(p, 'nonsense'); this.door({ do: deed, key, tx: m.tx }, p, answer); return true }
    // The rest is for whoever leads the night, before it begins.
    if (p.id !== night.by) return no('not its host')
    if (night.phase !== 'open') return no('not now')
    if (deed === 'drop') { this.drops(now); night.tells(now); answer({ ok: true }); return true }
    if (this.live) return no('has one')
    if (deed === 'made') { if (!short(m.tx, CUP.tx)) return judge.strikes(p, 'nonsense'); if (!this.token || this.dropped) return no('not now'); this.door({ do: deed, key, night: this.token, tx: m.tx }, p, a => { answer(a); this.asked = 0 }); return true }
    if (!Array.isArray(m.prizes) || !m.prizes.length || m.prizes.length > 8 || !m.prizes.every(Number.isSafeInteger)) return judge.strikes(p, 'nonsense')
    if (this.dropped || ['gone', 'back', 'off'].includes(this.pot?.is)) this.clear()
    this.token ??= randomBytes(12).toString('hex')
    this.door({ do: deed, key, night: this.token, prizes: m.prizes, plan: this.print() }, p, answer)
    return true
  }
  // The fingerprint of what was announced. It lies on the chain with the pot, so that everybody can see that it was not changed afterwards.
  print() { const { title, games, points, double } = this.night; return createHash('sha256').update(JSON.stringify({ title, games, points, double })).digest('hex') }

  // ---- What the evening asks ----
  // May the first game begin? With prizes the list has to lie on the chain before, or nobody could win them.
  ready() {
    if (!this.token || this.dropped) return true
    const is = this.pot?.is
    if (is === 'on') return true
    if (this.starting) return false
    // The host has thought better of it, or the paper lies in their wallet still: it is played without.
    if (!this.live) { this.drops(); return true }
    if (is !== 'open' && is !== 'start') return false
    const all = [...this.night.all.values()].sort((a, b) => a.since - b.since).map(({ id, p, name }) => ({ who: id, key: p.deed, ticket: p.ticket, name, points: 0 })), token = this.token
    this.starting = true; this.why = ''
    this.door({ do: 'start', night: token, players: all.map(({ who, key, ticket }) => ({ who, key, ticket })) }, null, ({ no }) => {
      if (this.token !== token) return
      if (no) { this.starting = false; this.why = no } else this.list = [...this.list ?? [], ...all.filter(a => !this.list?.some(b => b.who === a.who))]
      this.night.tells(this.judge.clock())
    })
    return false
  }
  drops() { if (!this.token || this.dropped) return; this.dropped = true; this.starting = false; this.door({ do: 'off', night: this.token }); this.asked = 0 }
  // Who of those on the list is this? Somebody who came back with the same browser still is who they were, if that one is not here as well.
  of(o) { const { all } = this.night; return this.list?.find(r => r.who === o.id) ?? this.list?.find(r => (r.key && r.key === o.p.deed || r.ticket && r.ticket === o.p.ticket) && !all.has(r.who)) }
  on(r) { return !!r && !!this.listed?.includes(r.who) }
  // After every game. The points for the prizes are kept with the list: nobody loses them by being sent away.
  settles() {
    if (!this.list) return
    this.games++; const had = new Set()
    for (const o of this.night.all.values()) { const r = this.of(o); if (r && !had.has(r)) { had.add(r); r.points += o.gain } }
    this.ends(false)
  }
  ends(final = true) {
    if (!this.token || this.dropped || this.sent || !this.games || !this.listed) return
    const points = this.list.filter(r => this.on(r)).map(({ who, points }) => [who, points]), { title, games, points: how, double, n } = this.night
    if (final) { this.sent = true; this.asked = 0 }
    this.door({ do: final ? 'result' : 'scores', night: this.token, points, text: JSON.stringify({ title, games: games.slice(0, n), points: how, double, all: points.map(([, n]) => n) }) })
  }
  // The night is over, or it never was one. Without a single game nobody has won.
  stops() { if (this.token && !this.sent) { this.ends(); if (!this.sent) this.drops() } this.clear() }
  // The winners still wait for theirs on the stage of the hall.
  holds(now, until) { return this.sent && now < until + CUP.hold && (['ranks', 'wait'].includes(this.pot?.is) || this.pot?.is === 'pay' && this.pot.won.some(w => w.wallet && !w.paid)) }

  step(now) {
    if (!this.token || now - this.asked < (this.asking ? CUP.late : CUP.look)) return
    const { token } = this; this.asked = now; this.asking = true
    this.door({ do: 'look', night: token }, null, a => {
      if (this.token !== token) return
      this.asking = false; if (a.pot === undefined) return
      this.heard = this.judge.clock(); this.pot = a.pot; const is = a.pot?.is
      if (a.pot?.list.length) this.listed = a.pot.list
      if (is === 'gone') this.starting = false
      // The list stands on the chain: now it begins.
      if (this.starting && is === 'on') { this.starting = false; if (this.night.phase === 'open') this.night.goes(this.heard) }
    })
  }
  // What one of the players hears of it.
  state(p) {
    const { pot, night } = this, leads = p.id === night.by
    if (!pot || pot.is === 'none' || pot.is === 'draft' && !leads) return undefined
    const o = night.all.get(p.id), r = o && this.of(o), { is, prizes, sum, why, pays, take } = pot, known = pot.known && this.judge.clock() - this.heard < CUP.known
    // By the number they have now: who came back with the same browser has another one than on the list.
    const now = new Map(pot.won && [...night.all.values()].map(o => [this.of(o)?.who, o.id])), won = pot.won?.map(w => [this.list?.find(a => a.who === w.who)?.name ?? '', w.place, w.sum, w.paid ? 1 : 0, now.get(w.who) ?? w.who]), my = r && pot.won?.find(w => w.who === r.who)
    return { is: this.starting && is === 'open' ? 'start' : is, known: known ? 1 : 0, prizes, sum, ...leads && (this.why || why) && { why: this.why || why }, n: this.listed?.length ?? 0, in: this.on(r) ? 1 : 0, ...this.live && { live: 1 }, ...this.dropped && { dropped: 1 }, ...won && { won, pays, take }, ...my && { my: [my.place, my.sum, my.paid ? 1 : 0, my.wallet ? 1 : 0] } }
  }
}
