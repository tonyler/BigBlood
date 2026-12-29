// A net made of nothing but a list, for tests: every client gets a library like Trystero, and what
// they say arrives late, unevenly, or not at all while a wire is cut. Time is told, never waited for.
export class Wires {
  // `delay` seconds each way, and up to `uneven` more, another for every message.
  constructor({ delay = 0.05, uneven = 0.05, seed = 7 } = {}) { Object.assign(this, { delay, uneven, seed, now: 0, mail: [], rooms: new Map(), cuts: new Set(), last: new Map(), said: 0, bytes: 0, streams: [] }) }
  chance() { this.seed = this.seed * 16807 % 2147483647; return this.seed / 2147483647 }
  way(a, b) { return a + '>' + b }
  // Between two the order is kept, as in a WebRTC channel; between different pairs it is not.
  post(from, to, what) {
    const k = this.way(from, to), at = Math.max(this.now + this.delay * (0.6 + 0.8 * this.chance()) + this.uneven * this.chance(), this.last.get(k) ?? 0)
    this.last.set(k, at); this.mail.push({ at, from, to, what, n: this.said++ })
  }
  linked(a, b) { return !this.cuts.has(this.way(a, b)) && this.rooms.has(a) && this.rooms.has(b) }
  run(now) {
    this.now = now
    this.mail.sort((a, b) => a.at - b.at || a.n - b.n)
    while (this.mail.length && this.mail[0].at <= now) { const { from, to, what } = this.mail.shift(); if (this.linked(from, to)) what(this.rooms.get(to)) }
  }
  part(a, b) { for (const [x, y] of [[a, b], [b, a]]) { const r = this.rooms.get(x); if (r?.met.delete(y)) r.leave?.({ peerId: y }) } }
  meet(a, b) { for (const [x, y] of [[a, b], [b, a]]) { const r = this.rooms.get(x); if (this.linked(x, y) && !r.met.has(y)) { r.met.add(y); r.join?.({ peerId: y }) } } }
  // The wire between two breaks: both notice, and what was on its way is lost.
  cut(a, b) { this.cuts.add(this.way(a, b)); this.cuts.add(this.way(b, a)); this.mail = this.mail.filter(m => !(m.from === a && m.to === b || m.from === b && m.to === a)); this.part(a, b) }
  mend(a, b) { this.cuts.delete(this.way(a, b)); this.cuts.delete(this.way(b, a)); this.meet(a, b) }
  others(id) { return [...this.rooms.keys()].filter(k => k !== id) }
  lose(id) { for (const k of this.others(id)) this.cut(id, k) }
  find(id) { for (const k of this.others(id)) this.mend(id, k) }
  // The library for one client.
  lib(id) {
    const wires = this
    return { joinRoom() {
      const room = { met: new Set(), heard: {}, join: null, leave: null, stream: null }
      wires.rooms.set(id, room)
      const targets = o => (o?.target ? [o.target] : [...room.met]).filter(k => room.met.has(k))
      queueMicrotask(() => { for (const k of wires.others(id)) wires.meet(id, k) })
      return {
        onError() {}, onPeerJoin: f => { room.join = f }, onPeerLeave: f => { room.leave = f }, onPeerStream: f => { room.stream = f },
        getSelf: async () => ({ peerId: id }),
        makeAction: kind => ({
          onMessage: f => { room.heard[kind] = f },
          send: async (data, o) => { for (const to of targets(o)) { const same = structuredClone(data); wires.bytes += same.byteLength ?? JSON.stringify(same).length; wires.post(id, to, r => r.heard[kind]?.(same.buffer ?? same, { peerId: id })) } }
        }),
        addStream(stream, o) { return targets(o).map(async to => { wires.streams.push({ from: id, to, stream }); wires.post(id, to, r => r.stream?.(stream, { peerId: id })) }) },
        async leave() { for (const k of [...room.met]) wires.part(id, k); if (wires.rooms.get(id) === room) wires.rooms.delete(id) }
      }
    } }
  }
}
