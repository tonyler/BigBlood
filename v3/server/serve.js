import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { availableParallelism } from 'node:os'
import { pathToFileURL } from 'node:url'
import { RULES } from './judge.js'
import { CLOSES, HOME, LIMITS, rooms } from './rooms.js'
import { Office } from './land.js'
import { Chain } from './chain.js'

// Written beside it by update.sh, which asks for it afterwards: is it the new one that answers?
const VERSION = (() => { try { return readFileSync(new URL('../VERSION', import.meta.url), 'utf8').trim() } catch { return null } })()

// The referee on a wire: node server/serve.js. It listens on this computer only, unless HOST says otherwise.
export { CLOSES, LIMITS }
const { max, min } = Math
// The one door to all valleys: who may come in, and into which. `crews`: processes with valleys, this one or others (crews.js).
// `pages`: the addresses a game may come from. None given: only from this computer.
export function door({ host = '127.0.0.1', port = 8090, pages = [], most = RULES.most, hand = null, crews, office }) {
  const homes = new Map(), knocks = new Map(), numbers = crews.flatMap(c => c.numbers).sort((a, b) => a - b), crewOf = n => crews.find(c => c.numbers.includes(n))
  const http = createServer((q, a) => {
    // The whole book, for this computer only: update.sh carries it over. A web server in front says for whom it asks.
    // For whoever looks after this computer only: the whole book, and taking away what should not stand there:
    // curl -X POST http://127.0.0.1:8090/land/away/w12
    if (/^\/land(\/|$)/.test(q.url) && !q.headers['x-real-ip'] && !q.headers['x-forwarded-for'] && !q.headers.origin && office) {
      const away = q.method === 'POST' && /^\/land\/away\/(w\d{1,15})$/.exec(q.url)?.[1]
      if (away ? !office.away(away) : q.url !== '/land') { a.writeHead(404).end(); return }
      a.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(away ? '{"away":true}\n' : office.text()); return
    }
    if (q.url !== '/health') { if (hand) hand(q, a); else a.writeHead(404).end(); return }
    a.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify({ ok: crews.every(c => c.up !== false), version: VERSION, players: numbers.map(n => crewOf(n).size(n)), most, busy: Math.round(max(...crews.map(c => c.busy())) * 100), cores: crews.length, ...office && { land: office.counts() } }))
  })
  const local = origin => { try { return ['localhost', '127.0.0.1'].includes(new URL(origin).hostname) } catch { return false } }
  // Behind a web server on this computer everybody seems to come from here; that server says who it is.
  const from = (q, { remoteAddress: at }) => /^(::1|(::ffff:)?127\.)/.test(at ?? '') && q.headers['x-real-ip'] || at || '?'
  // The first four numbers of an address of the new kind are one and the same house. Zeros in the middle may be left out of it.
  const house = at => {
    if (!at.includes(':')) return at
    if (at.includes('.')) return at.slice(at.lastIndexOf(':') + 1)
    const [a, b] = at.toLowerCase().split('::').map(s => s ? s.split(':') : []), all = b ? [...a, ...Array(max(0, 8 - a.length - b.length)).fill('0'), ...b] : a
    return all.slice(0, 4).map(s => s.replace(/^0+(?=.)/, '')).join(':')
  }
  // Valleys of one's own that somebody at one house has opened and that are still there: a few each, for all share the room there is.
  const opened = new Map(), opens = (home, n) => {
    for (const [k, o] of opened) if (Date.now() - o.at > 5000 && !crews.some(c => c.owns.has(k))) opened.delete(k)
    if ([...opened.values()].filter(o => o.home === home).length >= LIMITS.opens) return false
    opened.set(n, { home, at: Date.now() }); return true
  }
  const knock = home => { const now = Date.now(), k = knocks.get(home) ?? { left: LIMITS.knocks, at: now }; k.left = min(LIMITS.knocks, k.left + (now - k.at) / 1000 / LIMITS.again); k.at = now; knocks.set(home, k); return k.left >= 1 && (k.left--, true) }
  // Back to the valley it was in, or else to the first with room, so that people meet: [crew, valley].
  const finds = key => {
    for (const c of crews) { const n = c.knows(key); if (n !== null) return [c, n] }
    for (const n of numbers) { const c = crewOf(n); if (c.up !== false && !c.crowded() && c.room(n) > 0) return [c, n] }
    return [crews.find(c => c.up !== false), null]
  }
  http.on('upgrade', (q, socket, head) => {
    // A line may break at any moment, also before it is one.
    socket.on('error', () => socket.destroy())
    let url
    try { url = new URL(q.url, 'http://here') } catch { socket.destroy(); return }
    const { origin } = q.headers, way = /^\/valley\/(\d{1,2}|any|own)$/.exec(url.pathname)?.[1], word = way === 'own' ? /^[\p{L}\p{N}-]{1,24}$/u.exec(url.searchParams.get('word') ?? '')?.[0] : undefined, home = house(from(q, socket)), key = (url.searchParams.get('key') ?? '').slice(0, 40)
    let no = way === undefined || way === 'own' && !word || /\d/.test(way) && !numbers.includes(+way) ? 404 : origin && !pages.includes(origin) && !(pages.length === 0 && local(origin)) ? 403 : (homes.get(home) ?? 0) >= LIMITS.home || !knock(home) ? 429 : 0, crew, n
    if (!no && way === 'any') [crew, n] = finds(key)
    else if (!no) {
      n = way === 'own' ? 'own-' + word : +way; crew = way === 'own' ? crews[[...word].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 9973, 7) % crews.length] : crewOf(n)
      const known = crew.knows(key) === n
      if (!known && (way === 'own' ? !crew.owns.has(n) && crew.owns.size >= LIMITS.own : crew.room(n) < 1)) no = 503; else if (!known && crew.crowded()) n = null
    }
    if (!no && (!crew || crew.up === false)) no = 503
    if (!no && way === 'own' && n !== null && !crew.owns.has(n) && !opened.has(n) && !opens(home, n)) no = 503
    if (no) { socket.end(`HTTP/1.1 ${no} No\r\nConnection: close\r\n\r\n`); return }
    homes.set(home, (homes.get(home) ?? 0) + 1); q.headers[HOME] = home
    crew.enters(n, q, socket, head, () => { const k = homes.get(home) - 1; if (k > 0) homes.set(home, k); else homes.delete(home) })
  })
  const forgets = setInterval(() => { for (const [home, k] of knocks) if (Date.now() - k.at > LIMITS.knocks * LIMITS.again * 1000) knocks.delete(home) }, 60000)
  return new Promise((yes, no) => { http.once('error', no); http.listen(port, host, () => yes({ port: http.address().port, close: () => { clearInterval(forgets); return new Promise(r => http.close(r)) } })) })
}
// Both in one process.
export async function serve({ slow, valley, log, most, folder, office = new Office({ log }), ...more } = {}) {
  const crew = rooms({ slow, valley, log, most, folder, office: (m, name, home, answers) => { Promise.resolve(office.hears(m, name, home)).then(answers, e => log?.('trouble', 'land: ' + e.message)) } }), at = await door({ most, office, ...more, crews: [crew] }).catch(e => { crew.close(); throw e }), sent = {}
  office.stands = () => crew.stands(office.news(sent))
  await office.stands()
  return { port: at.port, office, saves: crew.saves, judges: crew.judges, owns: crew.owns, close: () => { crew.close(); return at.close() } }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  // As many processes as the server gives it cores; with one, all is done here.
  const { HOST: host, PORT, PAGES, MOST, CORES } = process.env, log = (...a) => console.log(new Date().toISOString(), ...a), cores = max(1, min(8, +CORES || availableParallelism())), most = MOST ? +MOST : undefined
  // CHAIN: where the Chihuahua test network answers, as seen from here. It may come and go; without it land costs play tokens.
  const chain = new Chain(process.env.CHAIN || null, { log }), office = new Office({ folder: process.env.STATE_DIRECTORY || null, seed: process.env.SEED || 'land.json', chain, log })
  chain.looks(); if (chain.url) setInterval(() => chain.looks(), 60000).unref()
  const all = cores > 1 && await (await import('./crews.js')).crews(cores, { most, log, office })
  if (all) office.stands = () => { for (const c of all) c.stands() }
  const how = { office, host, port: PORT ? +PORT : undefined, most, pages: PAGES?.split(',') ?? [] }, s = cores > 1 ? await door({ ...how, crews: all }) : await serve({ ...how, log, folder: process.env.STATE_DIRECTORY || null })
  for (const end of ['SIGTERM', 'SIGINT']) process.once(end, () => { office.writes(); s.saves?.(); process.exit(0) })
  console.log(`The referee listens on port ${s.port}, on ${cores} ${cores > 1 ? 'cores' : 'core'}`)
}
