import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { availableParallelism } from 'node:os'
import { pathToFileURL } from 'node:url'
import { WebSocketServer } from 'ws'
import { STYLE } from '../src/game/shelf.js'
import { SPEAKS } from '../src/game/steps.js'
import { STAMP } from '../src/game/stamp.js'
import { crews, whose } from './crews.js'
import { RULES } from './judge.js'
import { CLOSES, HOME, LIMITS, rooms } from './rooms.js'
import { Office, who } from './land.js'
import { opens as prizesOf } from './prizes.js'
import { Solana } from './solana.js'
import { world } from './world.js'

// Written beside it by update.sh, which asks for it afterwards: is it the new one that answers?
const VERSION = (() => { try { return readFileSync(new URL('../VERSION', import.meta.url), 'utf8').trim() } catch { return null } })()

// The referee on a wire: node server/serve.js. It listens on this computer only, unless HOST says otherwise.
export { CLOSES, LIMITS }
const { max, min } = Math
// What a valley asks at the door: about land, or about the prizes of its Cup Night (cup.js), if there are any here (prizes.js).
const asks = (office, prizes) => ({ hears: (m, name, home) => m.t !== 'prize' ? office.hears(m, name, home) : prizes ? prizes.hears(m, name, home) : { no: 'off' }, news: sent => office.news(sent) })
// The one door to all valleys: who may come in, and into which. `crews`: processes with valleys, this one or others (crews.js).
// `pages`: the addresses a game may come from. None given: only from this computer.
// `lines`: it does not listen itself, for the lines come from the gate (gate.js): { takes, next }.
export function door({ host = '127.0.0.1', port = 8090, pages = [], most = RULES.most, hand = null, crews, office, prizes = null, lines = null }) {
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
    if (office?.deeds?.buildings?.hand(q, a)) return          // what the token of a building says about itself
    if (q.url !== '/health') { if (hand) hand(q, a); else a.writeHead(404).end(); return }
    a.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify({ ok: crews.every(c => c.up !== false), version: VERSION, players: numbers.map(n => crewOf(n).size(n)), most, busy: Math.round(max(...crews.map(c => c.busy())) * 100), cores: crews.length, ...office && { land: office.counts() }, prizes: prizes?.counts() ?? { on: false }, ...lines && { next: lines.next } }))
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
  // On the title nobody is in a valley yet, but a wallet may be asked already. A short line for one question: the number for
  // its letter (chain.js). What it says is the number of its browser, as a message, for addresses get written down here and there.
  const desk = new WebSocketServer({ noServer: true, maxPayload: 256, perMessageDeflate: false })
  const writes = (line, ask) => {
    const late = setTimeout(() => line.terminate(), LIMITS.desk * 1000)
    line.on('error', () => line.terminate()); line.on('close', () => clearTimeout(late))
    if (ask.get('v') !== String(SPEAKS) || ask.get('s') !== STAMP) { line.close(CLOSES.old); return }
    line.once('message', (data, binary) => {
      let key = null
      try { key = JSON.parse(binary ? '' : data).key } catch { /* then it is no number */ }
      line.send(JSON.stringify(office.hears({ key, do: 'once' }, '', line.home))); line.close(1000)
    })
  }
  http.on('upgrade', (q, socket, head) => {
    // A line may break at any moment, also before it is one.
    socket.on('error', () => socket.destroy())
    let url
    try { url = new URL(q.url, 'http://here') } catch { socket.destroy(); return }
    const { origin } = q.headers, way = /^\/valley\/(\d{1,2}|any|own|letter)$/.exec(url.pathname)?.[1], word = way === 'own' ? /^[\p{L}\p{N}-]{1,24}$/u.exec(url.searchParams.get('word') ?? '')?.[0] : undefined, home = house(from(q, socket)), key = (url.searchParams.get('key') ?? '').slice(0, 40)
    let no = way === undefined || way === 'own' && !word || way === 'letter' && !office || /\d/.test(way) && !numbers.includes(+way) ? 404 : origin && !pages.includes(origin) && !(pages.length === 0 && local(origin)) ? 403 : (homes.get(home) ?? 0) >= LIMITS.home || !knock(home) ? 429 : 0, crew, n
    const comes = () => { homes.set(home, (homes.get(home) ?? 0) + 1) }, goes = () => { const k = homes.get(home) - 1; if (k > 0) homes.set(home, k); else homes.delete(home) }
    if (!no && way === 'letter') { comes(); socket.once('close', goes); desk.handleUpgrade(q, socket, head, line => writes(Object.assign(line, { home }), url.searchParams)); return }
    if (!no && way === 'any') [crew, n] = finds(key)
    else if (!no) {
      n = way === 'own' ? 'own-' + word : +way; crew = way === 'own' ? whose(crews, n) : crewOf(n)
      const known = crew.knows(key) === n
      if (!known && (way === 'own' ? !crew.owns.has(n) && crew.owns.size >= LIMITS.own : crew.room(n) < 1)) no = 503; else if (!known && crew.crowded()) n = null
    }
    if (!no && (!crew || crew.up === false)) no = 503
    if (!no && way === 'own' && n !== null && !crew.owns.has(n) && !opened.has(n) && !opens(home, n)) no = 503
    if (no) { socket.end(`HTTP/1.1 ${no} No\r\nConnection: close\r\n\r\n`); return }
    comes(); q.headers[HOME] = home
    crew.enters(n, q, socket, head, goes)
  })
  const forgets = setInterval(() => { for (const [home, k] of knocks) if (Date.now() - k.at > LIMITS.knocks * LIMITS.again * 1000) knocks.delete(home) }, 60000)
  if (lines) { lines.takes = line => http.emit('connection', line); return { close: () => clearInterval(forgets) } }
  return new Promise((yes, no) => { http.once('error', no); http.listen(port, host, () => yes({ port: http.address().port, close: () => { clearInterval(forgets); return new Promise(r => http.close(r)) } })) })
}
// Both in one process.
export async function serve({ slow, valley, log, most, folder, stays, office = new Office({ log }), prizes = null, ...more } = {}) {
  const desk = asks(office, prizes), crew = rooms({ slow, valley, log, most, folder, stays, office: (m, name, home, answers) => { Promise.resolve(desk.hears(m, name, home)).then(answers, e => log?.('trouble', `${m.t ?? 'land'}: ${e.message}`)) } }), at = await door({ most, office, prizes, ...more, crews: [crew] }).catch(e => { crew.close(); throw e }), sent = {}
  office.stands = () => crew.stands(office.news(sent))
  await office.stands()
  return { port: at.port, office, prizes, saves: crew.saves, judges: crew.judges, owns: crew.owns, ends: crew.ends, close: () => { crew.close(); return at.close() } }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  // As many processes as the server gives it cores; with one, all is done here.
  const { HOST: host, PORT, PAGES, MOST, CORES, LAND, RPC } = process.env, log = (...a) => console.log(new Date().toISOString(), ...a), cores = max(1, min(8, +CORES || availableParallelism())), most = MOST ? +MOST : undefined
  // Land is kept on Solana's Devnet, for its test money. `RPC`: who answers for it, if not its own public server. With LAND=off nobody is asked:
  // for tests and for a village without a net. Then no land is for sale.
  const folder = process.env.STATE_DIRECTORY || null, pages = PAGES?.split(',') ?? [], how = { host, port: PORT ? +PORT : undefined, most, pages, log }
  // Behind the gate (gate.js) it first builds its valleys and says so. Only when it is told to go on it reads what the referee before it
  // has written, and the gate brings the lines. Without a gate it does all that at once.
  const gate = process.env.GATE && process.connected, tells = m => { if (process.connected) process.send(m, () => {}) }, lines = how.lines = gate ? { next: null } : null
  let s = null, goes, ending = false
  const told = new Promise(yes => { goes = yes })
  const opens = async () => {
    if (gate) tells({ ready: true })
    const { stays = [] } = gate ? await told : {}, deeds = LAND === 'off' ? null : (await import('./deeds.js')).deeds({ rpc: RPC, folder, log, buildings: (await import('./buildings.js')).buildings })
    // One line to Solana for all the desks. The special clothes have one when their contract is there (src/game/shelf.js). Without both prize settings no prizes are offered.
    const { PRIZES, PRIZES_KEY } = process.env; let line = deeds?.chain; const chain = () => line ??= new Solana({ rpc: RPC })
    const tailor = STYLE ? new (await import('./tailor.js')).Tailor({ chain: chain(), log }) : null
    const office = how.office = new Office({ folder, seed: process.env.SEED || 'land.json', pages, log, deeds, tailor }); deeds?.buildings?.starts()
    const prizes = how.prizes = prizesOf({ program: PRIZES, file: PRIZES_KEY, log, folder, wallet: key => office.book.links[who(key)], chain })
    return { office: asks(office, prizes), stays }
  }
  // The last thing it does: what was played is written down, and whoever comes next hears who was where.
  const ends = async () => {
    if (ending) return
    ending = true
    // Who came through the gate in the last moment still asks, and gets an answer.
    if (gate) await new Promise(yes => setTimeout(yes, 100))
    if (s) { const stays = all ? (await Promise.all(all.map(c => c.ends()))).flat() : s.ends(); how.prizes?.stops(); how.office.writes(); how.office.saves.writes(); if (gate && process.connected) await new Promise(yes => process.send({ ended: stays }, yes)) }
    process.exit(0)
  }
  for (const end of ['SIGTERM', 'SIGINT']) process.on(end, ends)
  if (gate) { process.on('disconnect', ends); process.on('message', (m, line) => { if (m.line) { if (s && !ending) lines.takes(line); else line?.destroy() } else if (m.go) goes(m.go); else if (m.next) lines.next = m.next; else if (m.end) ends() }) }
  let all = null
  if (cores > 1) {
    all = await crews(cores, { most, log, ready: opens, gently: process.env.GATE === 'gently' })
    how.office.stands = () => { for (const c of all) c.stands() }
    s = await door({ ...how, crews: all })
  } else { const valley = world(), { stays } = await opens(); s = await serve({ ...how, valley, stays, folder }) }
  how.prizes?.begins(); tells({ up: true })
  console.log(`The referee ${gate ? 'plays' : `listens on port ${s.port}`}, on ${cores} ${cores > 1 ? 'cores' : 'core'}`)
}
