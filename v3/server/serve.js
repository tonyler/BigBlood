// The referee on a wire: node server/serve.js. It listens on this computer only, unless HOST says
// otherwise. Every valley has its own judge; the ground, the trees and the houses are there once.
import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'
import { WebSocketServer } from 'ws'
import { Judge, RULES } from './judge.js'
import { world } from './world.js'

export const LIMITS = { valleys: 6, bytes: 1024, messages: 60, home: 24, behind: 262144, quiet: 20 }
// `pages`: the addresses a game may come from. None given: only from this computer.
export function serve({ host = '127.0.0.1', port = 8090, pages = [], valley = world(), log = () => {} } = {}) {
  const lines = new Map(), homes = new Map(), judges = Array.from({ length: LIMITS.valleys }, () => new Judge(valley, (id, m) => {
    const line = lines.get(id)
    if (!line) return
    // Whoever cannot keep up hears less about others, and is let go when even that is too much.
    if (line.bufferedAmount > LIMITS.behind) { if (m.t !== 'go') line.terminate(); return }
    line.send(JSON.stringify(m))
  }))
  const http = createServer((q, a) => {
    if (q.url !== '/health') { a.writeHead(404).end(); return }
    a.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify({ ok: true, players: judges.map(j => j.players.size), most: RULES.most }))
  })
  const wires = new WebSocketServer({ noServer: true, maxPayload: LIMITS.bytes, perMessageDeflate: false })
  const local = origin => { try { return ['localhost', '127.0.0.1'].includes(new URL(origin).hostname) } catch { return false } }
  http.on('upgrade', (q, socket, head) => {
    const { origin } = q.headers, url = new URL(q.url, 'http://here'), n = /^\/valley\/([0-5])$/.exec(url.pathname)?.[1], home = socket.remoteAddress
    const no = !n ? 404 : origin && !pages.includes(origin) && !(pages.length === 0 && local(origin)) ? 403 : (homes.get(home) ?? 0) >= LIMITS.home ? 429 : judges[n].players.size >= RULES.most ? 503 : 0
    if (no) { socket.end(`HTTP/1.1 ${no} No\r\nConnection: close\r\n\r\n`); return }
    wires.handleUpgrade(q, socket, head, line => {
      const judge = judges[n]
      homes.set(home, (homes.get(home) ?? 0) + 1)
      let id = null, left = LIMITS.messages, at = Date.now(), heard = at
      // Its line has to be known before the judge says the first word.
      const tell = judge.tell; judge.tell = (to, m) => { if (id === null && m.t === 'you') { id = to; lines.set(to, line) } tell(to, m) }
      const p = judge.join(url.searchParams.get('name') ?? ''); judge.tell = tell
      if (!p) { line.close(1013); homes.set(home, homes.get(home) - 1); return }
      log('in', n, judge.players.size)
      const tick = setInterval(() => { if (Date.now() - heard > LIMITS.quiet * 1000) line.terminate() }, 5000)
      line.on('message', (data, binary) => {
        const now = Date.now(); heard = now
        left = Math.min(LIMITS.messages, left + (now - at) / 1000 * LIMITS.messages); at = now
        if (left < 1) { line.close(1008); return }
        left--
        if (!judge.hear(id, binary ? data : data.toString())) line.close(1008)
      })
      line.on('error', () => line.terminate())
      line.on('close', () => { clearInterval(tick); judge.leave(id); lines.delete(id); const k = homes.get(home) - 1; if (k) homes.set(home, k); else homes.delete(home); log('out', n, judge.players.size) })
    })
  })
  const beat = setInterval(() => { for (const j of judges) if (j.players.size) { try { j.step() } catch (e) { log('trouble', e.stack) } } else j.last = null }, 50)
  return new Promise((yes, no) => { http.once('error', no); http.listen(port, host, () => yes({ port: http.address().port, judges, close: () => { clearInterval(beat); for (const l of wires.clients) l.terminate(); return new Promise(r => http.close(r)) } })) })
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { HOST: host, PORT: port, PAGES } = process.env, s = await serve({ host, port: port ? +port : undefined, pages: PAGES?.split(',') ?? [], log: (...a) => console.log(new Date().toISOString(), ...a) })
  console.log(`The referee listens on port ${s.port}`)
}
