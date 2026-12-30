// The referee on a wire: node server/serve.js. It listens on this computer only, unless HOST says
// otherwise. Every valley has its own judge; the ground, the trees and the houses are there once.
import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'
import { WebSocketServer } from 'ws'
import { SPEAKS } from '../src/game/steps.js'
import { Judge, RULES } from './judge.js'
import { world } from './world.js'

const { max, min } = Math
export const LIMITS = { valleys: 6, bytes: 4096, messages: 150, home: 24, behind: 262144, quiet: 20 }
// Why it closes a line: the page is older or newer than this; it went on too long with nonsense; no room.
export const CLOSES = { old: 4001, rude: 1008, full: 1013 }
// `pages`: the addresses a game may come from. None given: only from this computer.
// `most`: players in one valley. `slow`: a page may ask for a slow line, `?lag=150&shake=40` in thousandths of a second; for tests only.
export function serve({ host = '127.0.0.1', port = 8090, pages = [], most = RULES.most, slow = false, hand = null, valley = world(), log = () => {} } = {}) {
  const lines = new Map(), homes = new Map(), judges = Array.from({ length: LIMITS.valleys }, () => new Judge(valley, (id, m) => {
    const line = lines.get(id)
    if (!line) return
    // Whoever cannot keep up hears less about others, and is let go when even that is too much.
    if (line.bufferedAmount > LIMITS.behind) { if (!(m instanceof Uint8Array)) line.terminate(); return }
    line.says(m instanceof Uint8Array ? m : JSON.stringify(m))
  }, undefined, most))
  const http = createServer((q, a) => {
    if (q.url !== '/health') { if (hand) hand(q, a); else a.writeHead(404).end(); return }
    a.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify({ ok: true, players: judges.map(j => j.players.size), most }))
  })
  const wires = new WebSocketServer({ noServer: true, maxPayload: LIMITS.bytes, perMessageDeflate: false })
  const local = origin => { try { return ['localhost', '127.0.0.1'].includes(new URL(origin).hostname) } catch { return false } }
  http.on('upgrade', (q, socket, head) => {
    const { origin } = q.headers, url = new URL(q.url, 'http://here'), asked = /^\/valley\/([0-5]|any)$/.exec(url.pathname)?.[1], home = socket.remoteAddress, key = (url.searchParams.get('key') ?? '').slice(0, 40)
    // Back to the valley it was in, or else to the first with room, so that people meet.
    const n = asked !== 'any' ? asked : String(max(0, judges.findIndex(j => j.naps.has(key)) >= 0 ? judges.findIndex(j => j.naps.has(key)) : judges.findIndex(j => j.players.size < most)))
    const no = !asked ? 404 : origin && !pages.includes(origin) && !(pages.length === 0 && local(origin)) ? 403 : (homes.get(home) ?? 0) >= LIMITS.home ? 429 : asked !== 'any' && judges[n].players.size >= most ? 503 : 0
    if (no) { socket.end(`HTTP/1.1 ${no} No\r\nConnection: close\r\n\r\n`); return }
    wires.handleUpgrade(q, socket, head, line => {
      const judge = judges[n], { searchParams: ask } = url, late = k => slow ? max(0, min(2000, +ask.get(k) || 0)) : 0, lag = late('lag') / 2, shake = late('shake')
      // Words keep their order, however late they are.
      const way = does => { const queue = []; let last = 0; return lag + shake ? what => { last = max(last, Date.now() + lag + Math.random() * shake); queue.push(what); setTimeout(() => does(queue.shift()), last - Date.now()) } : does }
      line.says = way(m => { if (line.readyState === 1) line.send(m) })
      if ((ask.get('v') ?? String(SPEAKS)) !== String(SPEAKS)) { line.close(CLOSES.old); return }
      homes.set(home, (homes.get(home) ?? 0) + 1)
      let id = null, left = LIMITS.messages, at = Date.now(), heard = at, back = true
      // Its line has to be known before the judge says the first word.
      const tell = judge.tell; judge.tell = (to, m) => { if (id === null && m.t === 'you') { id = to; m = { ...m, valley: +n + 1 }; lines.set(to, line) } tell(to, m) }
      const p = judge.join(ask.get('name') ?? '', key); judge.tell = tell
      const less = () => { const k = homes.get(home) - 1; if (k) homes.set(home, k); else homes.delete(home) }
      if (!p) { less(); line.close(CLOSES.full); return }
      log('in', n, judge.players.size)
      const tick = setInterval(() => { if (Date.now() - heard > LIMITS.quiet * 1000) line.terminate() }, 5000)
      const does = way(({ data, binary }) => {
        if (lines.get(id) === line && !judge.hear(id, binary ? data : data.toString())) { back = false; line.close(CLOSES.rude) }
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
      line.on('close', () => { clearInterval(tick); judge.leave(id, back); lines.delete(id); less(); log('out', n, judge.players.size) })
    })
  })
  const beat = setInterval(() => { for (const j of judges) if (j.players.size || j.naps.size) { try { j.step() } catch (e) { log('trouble', e.stack) } } else j.last = null }, 50)
  return new Promise((yes, no) => { http.once('error', no); http.listen(port, host, () => yes({ port: http.address().port, judges, close: () => { clearInterval(beat); for (const l of wires.clients) l.terminate(); return new Promise(r => http.close(r)) } })) })
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { HOST: host, PORT: port, PAGES } = process.env, s = await serve({ host, port: port ? +port : undefined, pages: PAGES?.split(',') ?? [], log: (...a) => console.log(new Date().toISOString(), ...a) })
  console.log(`The referee listens on port ${s.port}`)
}
