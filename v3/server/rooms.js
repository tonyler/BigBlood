// The valleys of one process and the lines of all who are in them. Every valley has its own judge; the ground,
// the trees and the houses are there once.
import { performance } from 'node:perf_hooks'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { WebSocketServer } from 'ws'
import { SPEAKS } from '../src/game/steps.js'
import { STAMP } from '../src/game/stamp.js'
import { Judge, RULES } from './judge.js'
import { lays } from './races.js'
import { world } from './world.js'
import { Estate, plans } from '../src/game/estate.js'

const { max, min } = Math
// `parcel`: thousandths of a second pictures wait for each other. `home`: lines from one address at once; `knocks`: how many it may open in a row, and `again` seconds for each more.
// For one process, that is one core: `all`, players; `valleys`; `own`, valleys with a word; `rounds`, fights at once, the dearest thing
// there is; `busy`, the part of its time it may be at work before it takes nobody new.
// `messages`: from one page in a second, and `burst` at once: when a line that stood still comes back, all that waited there comes
// together, seventy for every second and up to `quiet` seconds of it. `desk`: seconds for whoever only asks for the number of a letter.
export const LIMITS = { all: 60, rounds: 16, busy: 0.75, valleys: 4, own: 12, opens: 4, bytes: 4096, messages: 150, burst: 1500, home: 12, knocks: 30, again: 2, behind: 262144, quiet: 20, parcel: 15, saves: 10, desk: 10 }
// Under this name the door tells the valleys which address somebody comes from.
export const HOME = 'x-home'
// Why it closes a line: the page is older or newer than this; it went on too long with nonsense; no room; another referee goes on, dial at once.
export const CLOSES = { old: 4001, rude: 1008, full: 1013, next: 1012 }
// Some valleys and all who are in them, in one process. `numbers`: which ones; `most`: players in one valley.
// `office`: whom to ask about land, see land.js.
// `folder`: where it is kept in which valley which ride was left, if there is a place that lasts.
// `stays`: who was in which valley, and where, when the referee before ended (`ends`).
// `slow`: a page may ask for a slow line, `?lag=150&shake=40` in thousandths of a second; for tests only.
export function rooms({ most = RULES.most, numbers = Array.from({ length: LIMITS.valleys }, (_, n) => n), slow = false, valley = world(), log = () => {}, changed = () => {}, office = null, folder = null, stays = [] } = {}) {
  const lines = new Map(), owns = new Map(), makes = () => Object.assign(new Judge(valley, (id, m) => {
    const line = lines.get(id)
    if (!line) return
    // Whoever cannot keep up hears less about others, and is let go when even that is too much.
    if (line.bufferedAmount > LIMITS.behind) { if (!(m instanceof Uint8Array)) line.terminate(); return }
    line.says(m instanceof Uint8Array ? m : JSON.stringify(m))
  }, undefined, most), { tight: kind => tight(kind), office }), judges = numbers.map(makes)
  // Where the rides stand outlives this process; in valleys with a word only for as long as it runs.
  const written = new Map(), words = new Map(), file = n => join(folder, `rides-${n}.json`)
  let writing = false, held = office ? null : new Set()
  for (const j of judges) j.fleet.held = held
  if (folder) numbers.forEach((n, i) => {
    let text = null
    try { text = readFileSync(file(n), 'utf8') } catch { return }
    try { judges[i].road.loads(JSON.parse(text)) } catch (e) { log('trouble', `${file(n)}: ${e.message}`) }
    written.set(n, judges[i].road.news)
  })
  const saves = async () => {
    if (writing) return
    writing = true
    for (const [i, n] of numbers.entries()) { const { road } = judges[i]; if (written.get(n) !== road.news) try { written.set(n, road.news); await writeFile(file(n) + '.new', JSON.stringify(road.keeps())); await rename(file(n) + '.new', file(n)) } catch (e) { log('trouble', `${file(n)}: ${e.message}`) } }
    writing = false
  }
  const savings = folder && setInterval(saves, LIMITS.saves * 1000)
  const savesNow = () => { if (folder) for (const [i, n] of numbers.entries()) try { writeFileSync(file(n) + '.last', JSON.stringify(judges[i].road.keeps())); renameSync(file(n) + '.last', file(n)) } catch (e) { log('trouble', `${file(n)}: ${e.message}`) } }
  lays(valley)
  // Who was in a valley with a word comes back when somebody opens it again.
  const expects = n => { const now = Date.now(), list = stays.filter(s => s?.n === n); if (list.length && now - list[0].when < RULES.nap * 1000) judgeOf(n).expects(list) }
  // What players have built stands in all valleys alike. One plot after the other, so that no game waits long for it.
  const estate = valley.estate = new Estate(valley.walls.blocks)
  let built = {}, busy = Promise.resolve()
  const stands = ({ of, plots, held: now }) => {
    if (now) { held = new Set(now); for (const j of every()) j.road.holds(held) }
    return busy = busy.then(() => builds(of, plots))
  }
  const builds = async (of, plots) => {
    if (!Object.keys(plots).length) return      // only whose the land is has changed
    for (const [id, works] of Object.entries(plots)) try {
      const was = (estate.of(id) ?? '').split(' ')
      if (works.length) estate.puts(id, of[id], await plans(id, works)); else estate.clears(id)
      for (const j of every()) j.site(id, works.filter(w => !was.includes(w.work + '.' + w.v)))
      await new Promise(setImmediate)
    } catch (e) { log('trouble', `what stands on ${id}: ${e.message}`) }
    built = of
    for (const j of every()) j.all({ t: 'built', of })
  }
  const piled = new Map(), sends = line => { piled.get(line)?.uncork(); piled.delete(line) }, parcels = setInterval(() => { for (const line of piled.keys()) sends(line) }, LIMITS.parcel)
  // How much there is to do. Everybody who plays already goes before whoever wants to come in.
  const every = () => [...judges, ...owns.values()], load = { is: 0, last: performance.eventLoopUtilization() }
  const weighs = setInterval(() => { const now = performance.eventLoopUtilization(); load.is += (performance.eventLoopUtilization(now, load.last).utilization - load.is) * 0.5; load.last = now }, 1500)
  const crowded = () => load.is > LIMITS.busy || every().reduce((n, j) => n + j.players.size, 0) >= LIMITS.all
  const tight = kind => kind !== 'parkour' && (load.is > LIMITS.busy || !['race', 'sled', 'mail'].includes(kind) && every().reduce((n, j) => n + j.games.fights.size, 0) >= LIMITS.rounds)
  const wires = new WebSocketServer({ noServer: true, maxPayload: LIMITS.bytes, perMessageDeflate: false }), judgeOf = n => owns.get(n) ?? judges[numbers.indexOf(n)]
  // Lets one in. `n`: the number of its valley, a word for a valley of its own, or null when there is no room. `gone` is told when the line is closed.
  const enters = (n, q, socket, head, gone = () => {}) => {
    socket.on('error', () => socket.destroy())
    socket.once('close', gone)
    wires.handleUpgrade(q, socket, head, line => {
      const ask = new URL(q.url, 'http://here').searchParams, key = (ask.get('key') ?? '').slice(0, 40), closes = why => { line.on('error', () => {}); line.close(why) }
      if (n === null) { closes(CLOSES.full); return }
      // Page and referee must play the very same game.
      if ((ask.get('v') ?? String(SPEAKS)) !== String(SPEAKS) || (ask.get('s') ?? STAMP) !== STAMP) { closes(CLOSES.old); return }
      if (typeof n === 'string' && !owns.has(n)) { const j = makes(); j.fleet.held = held; j.road.loads(words.get(n)); owns.set(n, j); expects(n) }
      const judge = judgeOf(n), late = k => slow ? max(0, min(2000, +ask.get(k) || 0)) : 0, lag = late('lag') / 2, shake = late('shake')
      // Words keep their order, however late they are.
      const way = does => { const queue = []; let last = 0; return lag + shake ? what => { last = max(last, Date.now() + lag + Math.random() * shake); queue.push(what); setTimeout(() => does(queue.shift()), last - Date.now()) } : does }
      // Pictures wait a moment for each other and leave in one parcel, for every parcel costs the server the same,
      // small or large. Words go at once, and take along what waits.
      line.says = way(m => {
        if (line.readyState !== 1) return
        if (typeof m === 'string') { line.send(m); sends(line); return }
        if (!piled.has(line)) { piled.set(line, socket); socket.cork() }
        line.send(m)
      })
      let id = null, left = LIMITS.burst, at = Date.now(), heard = at, back = true
      // Its line has to be known before the judge says the first word.
      const tell = judge.tell; judge.tell = (to, m) => { if (id === null && m.t === 'you') { id = to; m = { ...m, valley: typeof n === 'string' ? 1 : n + 1, most, built }; const old = lines.get(to); lines.set(to, line); old?.terminate() } tell(to, m) }
      let p = null
      try { p = judge.join(ask.get('name') ?? '', key, q.headers[HOME]) } catch (e) { log('trouble', e.stack) } finally { judge.tell = tell }
      if (!p) { closes(CLOSES.full); return }
      const named = typeof n === 'string' ? 'own' : n
      log('in', named, judge.players.size); changed()
      // A page in the background says next to nothing, but its browser still answers this.
      const tick = setInterval(() => { if (Date.now() - heard > LIMITS.quiet * 1000) line.terminate(); else line.ping() }, 5000)
      line.on('pong', () => { heard = Date.now() })
      const does = way(({ data, binary }) => {
        if (lines.get(id) !== line) return
        // Whatever one page sends, the game goes on for all others, and for this one too unless it does so again and again.
        let fine = false
        try { fine = judge.hear(id, binary ? data : data.toString()) } catch (e) { log('trouble', e.stack); fine = judge.strikes(p, 'trouble') }
        if (!fine) { back = false; line.close(CLOSES.rude) }
      })
      line.on('message', (data, binary) => {
        const now = Date.now(); heard = now
        left = min(LIMITS.burst, left + (now - at) / 1000 * LIMITS.messages); at = now
        if (left < 1) { back = false; line.close(CLOSES.rude); return }
        left--
        // On purpose, so nobody waits for it.
        if (!binary && data.length === 11 && data.toString() === '{"t":"bye"}') { back = false; line.close(); return }
        does({ data, binary })
      })
      line.on('error', () => line.terminate())
      line.on('close', () => { clearInterval(tick); piled.delete(line); if (lines.get(id) === line) { try { judge.leave(id, back) } catch (e) { log('trouble', e.stack); judge.players.delete(id) } lines.delete(id) } log('out', named, judge.players.size); changed() })
    })
  }
  for (const n of numbers) expects(n)
  const beat = setInterval(() => { for (const [word, j] of owns) if (!j.players.size && !j.naps.size) { words.delete(word); words.set(word, j.road.keeps()); if (words.size > 50) words.delete(words.keys().next().value); owns.delete(word) } for (const j of [...judges, ...owns.values()]) if (j.players.size || j.naps.size) { try { j.step() } catch (e) { log('trouble', e.stack) } } else j.last = null }, 50)
  const stops = () => { savesNow(); clearInterval(savings); clearInterval(beat); clearInterval(parcels); clearInterval(weighs) }, close = () => { stops(); for (const l of wires.clients) l.terminate() }
  return {
    numbers, judges, owns, enters, stands, crowded, saves: savesNow, busy: () => load.is,
    // Places for somebody new. Whoever lost the line a moment ago finds its own still free.
    room: n => { const j = judgeOf(n); return j ? most - j.players.size - j.naps.size : most }, size: n => judgeOf(n)?.players.size ?? 0,
    knows: key => key ? [...owns.keys(), ...numbers].find(n => judgeOf(n).knows(key)) ?? null : null,
    close,
    // The same, and for whoever goes on here: who was in which valley, and where.
    ends: () => {
      const all = [], when = Date.now()
      for (const n of [...numbers, ...owns.keys()]) try { for (const s of judgeOf(n).packs()) all.push({ n, when, ...s }) } catch (e) { log('trouble', e.stack) }
      for (const l of wires.clients) l.close(CLOSES.next)
      stops(); return all
    }
  }
}
