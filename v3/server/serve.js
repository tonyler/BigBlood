// The referee on a wire: node server/serve.js. It listens on this computer only, unless HOST says
// otherwise. Every valley has its own judge; the ground, the trees and the houses are there once.
import { createServer } from 'node:http'
import { performance } from 'node:perf_hooks'
import { pathToFileURL } from 'node:url'
import { WebSocketServer } from 'ws'
import { SPEAKS } from '../src/game/steps.js'
import { STAMP } from '../src/game/stamp.js'
import { Judge, RULES } from './judge.js'
import { lays } from './races.js'
import { world } from './world.js'

const { max, min } = Math
// `home`: lines from one address at once; `knocks`: how many it may open in a row, and `again` seconds for each more.
// `all`: players in all valleys; `rounds`: fights at once, the dearest thing there is; `busy`: the part of its time the server may be at work before it takes nobody new.
export const LIMITS = { all: 24, rounds: 8, busy: 0.75, valleys: 6, own: 12, bytes: 4096, messages: 150, home: 12, knocks: 30, again: 2, behind: 262144, quiet: 20 }
// Why it closes a line: the page is older or newer than this; it went on too long with nonsense; no room.
export const CLOSES = { old: 4001, rude: 1008, full: 1013 }
// `pages`: the addresses a game may come from. None given: only from this computer.
// `most`: players in one valley. `slow`: a page may ask for a slow line, `?lag=150&shake=40` in thousandths of a second; for tests only.
export function serve({ host = '127.0.0.1', port = 8090, pages = [], most = RULES.most, slow = false, hand = null, valley = world(), log = () => {} } = {}) {
  const lines = new Map(), homes = new Map(), knocks = new Map(), owns = new Map(), makes = () => Object.assign(new Judge(valley, (id, m) => {
    const line = lines.get(id)
    if (!line) return
    // Whoever cannot keep up hears less about others, and is let go when even that is too much.
    if (line.bufferedAmount > LIMITS.behind) { if (!(m instanceof Uint8Array)) line.terminate(); return }
    line.says(m instanceof Uint8Array ? m : JSON.stringify(m))
  }, undefined, most), { tight: kind => tight(kind) }), judges = Array.from({ length: LIMITS.valleys }, makes)
  lays(valley)
  // How much there is to do. Everybody who plays already goes before whoever wants to come in.
  const every = () => [...judges, ...owns.values()], load = { is: 0, last: performance.eventLoopUtilization() }
  const weighs = setInterval(() => { const now = performance.eventLoopUtilization(); load.is += (performance.eventLoopUtilization(now, load.last).utilization - load.is) * 0.5; load.last = now }, 1500)
  const crowded = () => load.is > LIMITS.busy || every().reduce((n, j) => n + j.players.size, 0) >= LIMITS.all
  const tight = kind => kind !== 'parkour' && (load.is > LIMITS.busy || kind !== 'race' && every().reduce((n, j) => n + j.games.fights.size, 0) >= LIMITS.rounds)
  const http = createServer((q, a) => {
    if (q.url !== '/health') { if (hand) hand(q, a); else a.writeHead(404).end(); return }
    a.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify({ ok: true, players: judges.map(j => j.players.size), most, busy: Math.round(load.is * 100) }))
  })
  const wires = new WebSocketServer({ noServer: true, maxPayload: LIMITS.bytes, perMessageDeflate: false })
  const local = origin => { try { return ['localhost', '127.0.0.1'].includes(new URL(origin).hostname) } catch { return false } }
  // Behind a web server on this computer everybody seems to come from here; that server says who it is.
  const from = (q, { remoteAddress: at }) => /^(::1|(::ffff:)?127\.)/.test(at ?? '') && q.headers['x-real-ip'] || at || '?'
  // Six numbers of an address of the new kind belong to one and the same house.
  const house = at => at.includes(':') && !at.includes('.') ? at.split(':').slice(0, 4).join(':') : at
  const knock = home => { const now = Date.now(), k = knocks.get(home) ?? { left: LIMITS.knocks, at: now }; k.left = min(LIMITS.knocks, k.left + (now - k.at) / 1000 / LIMITS.again); k.at = now; knocks.set(home, k); return k.left >= 1 && (k.left--, true) }
  http.on('upgrade', (q, socket, head) => {
    // A line may break at any moment, also before it is one.
    socket.on('error', () => socket.destroy())
    let url
    try { url = new URL(q.url, 'http://here') } catch { socket.destroy(); return }
    const { origin } = q.headers, way = /^\/valley\/([0-5]|any|own)$/.exec(url.pathname)?.[1], own = way === 'own' ? /^[\p{L}\p{N}-]{1,24}$/u.exec(url.searchParams.get('word') ?? '')?.[0] : undefined, asked = way === 'own' ? undefined : way, home = house(from(q, socket)), key = (url.searchParams.get('key') ?? '').slice(0, 40)
    // Back to the valley it was in, or else to the first with room, so that people meet.
    const n = own ? 'own-' + own : asked !== 'any' ? asked : String(max(0, judges.findIndex(j => j.knows(key)) >= 0 ? judges.findIndex(j => j.knows(key)) : judges.findIndex(j => j.players.size < most)))
    const no = !asked && !own ? 404 : origin && !pages.includes(origin) && !(pages.length === 0 && local(origin)) ? 403 : (homes.get(home) ?? 0) >= LIMITS.home || !knock(home) ? 429 : own ? (!owns.has(own) && owns.size >= LIMITS.own ? 503 : 0) : asked !== 'any' && judges[n].players.size >= most ? 503 : 0
    if (no) { socket.end(`HTTP/1.1 ${no} No\r\nConnection: close\r\n\r\n`); return }
    wires.handleUpgrade(q, socket, head, line => {
      if (crowded() && !every().some(j => j.knows(key))) { line.on('error', () => {}); line.close(CLOSES.full); return }
      if (own && !owns.has(own)) owns.set(own, makes())
      const judge = own ? owns.get(own) : judges[n], { searchParams: ask } = url, late = k => slow ? max(0, min(2000, +ask.get(k) || 0)) : 0, lag = late('lag') / 2, shake = late('shake')
      // Words keep their order, however late they are.
      const way = does => { const queue = []; let last = 0; return lag + shake ? what => { last = max(last, Date.now() + lag + Math.random() * shake); queue.push(what); setTimeout(() => does(queue.shift()), last - Date.now()) } : does }
      line.says = way(m => { if (line.readyState === 1) line.send(m) })
      // Page and referee must play the very same game.
      if ((ask.get('v') ?? String(SPEAKS)) !== String(SPEAKS) || (ask.get('s') ?? STAMP) !== STAMP) { line.on('error', () => {}); line.close(CLOSES.old); return }
      homes.set(home, (homes.get(home) ?? 0) + 1)
      let id = null, left = LIMITS.messages, at = Date.now(), heard = at, back = true
      // Its line has to be known before the judge says the first word.
      const tell = judge.tell; judge.tell = (to, m) => { if (id === null && m.t === 'you') { id = to; m = { ...m, valley: own ? 1 : +n + 1 }; const old = lines.get(to); lines.set(to, line); old?.terminate() } tell(to, m) }
      let p = null
      try { p = judge.join(ask.get('name') ?? '', key) } catch (e) { log('trouble', e.stack) } finally { judge.tell = tell }
      const less = () => { const k = homes.get(home) - 1; if (k) homes.set(home, k); else homes.delete(home) }
      if (!p) { less(); line.close(CLOSES.full); return }
      log('in', own ? 'own' : n, judge.players.size)
      // A page in the background says next to nothing, but its browser still answers this.
      const tick = setInterval(() => { if (Date.now() - heard > LIMITS.quiet * 1000) line.terminate(); else line.ping() }, 5000)
      line.on('pong', () => { heard = Date.now() })
      const does = way(({ data, binary }) => {
        if (lines.get(id) !== line) return
        // Whatever one page sends, the game goes on for all others.
        let fine = false
        try { fine = judge.hear(id, binary ? data : data.toString()) } catch (e) { log('trouble', e.stack) }
        if (!fine) { back = false; line.close(CLOSES.rude) }
      })
      line.on('message', (data, binary) => {
        const now = Date.now(); heard = now
        left = min(LIMITS.messages, left + (now - at) / 1000 * LIMITS.messages); at = now
        if (left < 1) { back = false; line.close(CLOSES.rude); return }
        left--
        // On purpose, so nobody waits for it.
        if (!binary && data.length === 11 && data.toString() === '{"t":"bye"}') { back = false; line.close(); return }
        does({ data, binary })
      })
      line.on('error', () => line.terminate())
      line.on('close', () => { clearInterval(tick); if (lines.get(id) === line) { try { judge.leave(id, back) } catch (e) { log('trouble', e.stack); judge.players.delete(id) } lines.delete(id) } less(); log('out', own ? 'own' : n, judge.players.size) })
    })
  })
  const beat = setInterval(() => { for (const [word, j] of owns) if (!j.players.size && !j.naps.size) owns.delete(word); for (const j of [...judges, ...owns.values()]) if (j.players.size || j.naps.size) { try { j.step() } catch (e) { log('trouble', e.stack) } } else j.last = null }, 50)
  const forgets = setInterval(() => { for (const [home, k] of knocks) if (Date.now() - k.at > LIMITS.knocks * LIMITS.again * 1000) knocks.delete(home) }, 60000)
  return new Promise((yes, no) => { http.once('error', no); http.listen(port, host, () => yes({ port: http.address().port, judges, owns, close: () => { clearInterval(beat); clearInterval(forgets); clearInterval(weighs); for (const l of wires.clients) l.terminate(); return new Promise(r => http.close(r)) } })) })
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { HOST: host, PORT: port, PAGES, MOST: most = 10 } = process.env, s = await serve({ host, port: port ? +port : undefined, most: +most, pages: PAGES?.split(',') ?? [], log: (...a) => console.log(new Date().toISOString(), ...a) })
  console.log(`The referee listens on port ${s.port}`)
}
