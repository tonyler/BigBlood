// node check/voices.mjs: real voices between two real pages of Chrome. A referee runs here, on this computer only; the
// pages hold nothing of the game but the line to it (wire.js), the microphone (net.js) and the voices (voices.js), and
// Chrome plays a beep for a microphone. The two dogs are put near each other and far apart by the referee itself.
// CHROME=path of the browser, PORT=8160, SAY=1 for more words.
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { serve } from '../server/serve.js'
import { VOICES } from '../server/voices.js'

const root = fileURLToPath(new URL('..', import.meta.url)), port = +(process.env.PORT ?? 8160), wrong = [], begun = Date.now()
const say = (...a) => console.log(`${((Date.now() - begun) / 1000).toFixed(1).padStart(5)}s`, ...a), must = (ok, what) => { say(ok ? 'fine:  ' : 'BROKEN:', what); if (!ok) wrong.push(what) }
const wait = ms => new Promise(done => setTimeout(done, ms))
const PAGE = `<!doctype html><meta charset=utf-8><title>voices</title><script type=importmap>{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script><script type=module>
import { Wire } from '/src/wire.js'
import { Mic } from '/src/net.js'
const Real = RTCPeerConnection, all = window.all = []
window.RTCPeerConnection = class extends Real { constructor(...a) { super(...a); all.push(this) } }
const heard = window.heard = {}, mic = new Mic(), on = new Proxy({ sound(id, stream) { heard[id] = stream; if (stream) { const a = new Audio(); a.srcObject = stream; a.play().catch(() => {}); window.keep = a } } }, { get: (o, k) => o[k] ?? (() => {}) })
const wire = window.wire = new Wire(on, { at: 'ws://' + location.host + '/valley/0' })
window.talk = async () => { const ok = await mic.start(); wire.speak(mic.stream); wire.voices.mic(mic.on); return ok }
window.hush = () => { mic.toggle(false); wire.voices.mic(mic.on) }
window.stats = async () => { let got = 0, sent = 0, level = 0; for (const p of all) if (p.connectionState !== 'closed') for (const s of (await p.getStats()).values()) { if (s.type === 'inbound-rtp') { got += s.bytesReceived; level = Math.max(level, s.audioLevel ?? 0) } if (s.type === 'outbound-rtp') sent += s.bytesSent } return { got, sent, level, live: wire.voices.lines.size, states: all.map(p => p.connectionState) } }
wire.open({ name: new URLSearchParams(location.search).get('name'), look: {} })
</script>`
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript' }
const hand = async (q, a) => {
  const path = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname))
  if (path === '/') { a.writeHead(200, { 'content-type': 'text/html' }).end(PAGE); return }
  try { const body = await readFile(join(root, path)); a.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/plain' }).end(body) } catch { a.writeHead(404).end() }
}
const place = await serve({ port, hand }), { judges } = place, judge = judges[0]
const chrome = process.env.CHROME ?? ['/opt/google/chrome/chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync), folder = await mkdtemp(join(tmpdir(), 'sunvale-'))
const child = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${folder}`, '--no-first-run', '--no-sandbox', '--mute-audio', '--disable-gpu', '--disable-dev-shm-usage', '--disable-background-networking', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
const end = async code => { child.kill(); await wait(500); await rm(folder, { recursive: true, force: true, maxRetries: 5 }).catch(() => {}); process.exit(code) }
setTimeout(() => { console.error('It took too long.'); end(1) }, 180000).unref()
const address = await new Promise(done => { let text = ''; child.stderr.on('data', d => { text += d; const m = /DevTools listening on (ws:\S+)/.exec(text); if (m) done(m[1]) }) })
const wire = new WebSocket(address), asked = new Map(); let number = 0
await new Promise(done => { wire.onopen = done })
wire.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { asked.get(m.id)(m); asked.delete(m.id) } else if (m.method === 'Runtime.exceptionThrown') { wrong.push('an error in a page'); say(m.params.exceptionDetails.exception?.description) } }
const send = (method, params = {}, sessionId) => new Promise(done => { asked.set(++number, done); wire.send(JSON.stringify({ id: number, method, params, sessionId })) })
async function page(name) {
  const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' }), { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true })
  await send('Runtime.enable', {}, sessionId); await send('Page.enable', {}, sessionId)
  const go = () => send('Page.navigate', { url: `http://127.0.0.1:${port}/?name=${name}` }, sessionId)
  await go()
  const run = async code => { const { result: { result, exceptionDetails } } = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, userGesture: true }, sessionId); if (exceptionDetails) throw Error(exceptionDetails.exception?.description); return result.value }
  return { name, run, go, dog: () => [...judge.players.values()].find(p => p.name === name) }
}
const until = async (ok, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ok()) return Date.now() - t; await wait(50) } return null }
const puts = (p, x, z = 85) => { const d = p.dog(), at = { x, z, foot: judge.world.ground ? judge.world.ground(x, z) : d.w.foot }; Object.assign(d.w, at); Object.assign(d.place, at) }
try {
  const a = await page('Rex'), b = await page('Ada')
  must(await until(() => a.dog() && b.dog()) !== null, 'both pages are in the valley')
  puts(a, 40); puts(b, 45); await wait(800)
  must((await a.run('all.length')) + (await b.run('all.length')) === 0, 'near, but nobody has a microphone on: no line')
  puts(b, 140); must(await a.run('talk()'), 'a microphone'); await wait(1200)
  must((await a.run('all.length')) === 0, '100 metres apart with a microphone on: no line')
  puts(b, 45)
  const took = await until(async () => (await b.run('stats()')).got > 500)
  must(took !== null, `5 metres apart: the first sound after ${took} ms`)
  const one = await b.run('stats()'); await wait(3000); const two = await b.run('stats()')
  must(two.got > one.got + 2000 && two.level > 0, `${two.got - one.got} bytes of sound came in 3 s, loudness ${two.level.toFixed(3)}`)
  must((await b.run('stats()')).sent === 0, 'the page whose microphone is off sends nothing')
  await b.run('talk()'); const back = await until(async () => (await a.run('stats()')).got > 500)
  must(back !== null && (await b.run('all.length')) === 1, `the other microphone goes over the same line, after ${back} ms`)
  puts(b, 40 + (VOICES.near + VOICES.far) / 2); await wait(1200); must((await a.run('stats()')).live === 1, `${(VOICES.near + VOICES.far) / 2} metres, going away: still connected`)
  puts(b, 40 + VOICES.far + 2)
  const cut = await until(async () => (await a.run('stats()')).live + (await b.run('stats()')).live === 0, 4000), gone = await a.run('stats()')
  must(cut !== null && gone.states.every(s => s === 'closed'), `${VOICES.far + 2} metres: both closed after ${cut} ms`)
  puts(b, 45); must(await until(async () => (await b.run('stats()')).got > 500) !== null, 'near again: sound again')
  await b.go(); must(await until(async () => (await a.run('stats()')).live === 0, 5000) !== null, 'one page is loaded again: the other one closes')
  must(await until(() => b.dog(), 20000) !== null, 'it is back'); puts(b, 45); must(await until(async () => { try { return (await b.run('stats()')).got > 500 } catch { return false } }) !== null, 'and hears again')
  for (const { w } of judge.players.values()) if (process.env.SAY) say(w.x, w.z)
  // The referee goes away while they talk.
  // A page that does not want to let go: it hears nothing more all the same, because the honest one stops.
  const talks = async () => { puts(b, 45); return await until(async () => (await a.run('stats()')).got > 500 && (await b.run('stats()')).got > 500) !== null }
  await b.run('talk()'); must(await talks(), 'both talk')
  await a.run('window.real = wire.voices.hears.bind(wire.voices), wire.voices.hears = m => { if (m.on !== false) real(m) }, 1')
  puts(b, 140); must(await until(async () => (await b.run('stats()')).live === 0, 4000) !== null, 'far from a cheating page: the honest one closes')
  const had = (await a.run('all.at(-1).getStats().then(s => [...s.values()].find(x => x.type === "inbound-rtp")?.bytesReceived ?? 0)')); await wait(2000)
  const has = (await a.run('all.at(-1).getStats().then(s => [...s.values()].find(x => x.type === "inbound-rtp")?.bytesReceived ?? 0)')); must(had > 0 && has === had, `the cheating page had ${had} bytes, and got ${has - had} more in the next 2 s`)
  await a.run('delete wire.voices.hears, 1'); must(await talks(), 'near again: both talk')
  // The line to the referee hangs without closing: this page hears no word from it.
  await a.run('wire.line.onmessage = null, 1')
  const hung = await until(async () => (await a.run('stats()')).live === 0, 16000); must(hung !== null, `no word from the referee: closed after ${hung} ms`)
  await a.go(); await wait(1500); await until(() => a.dog()); puts(a, 40); await b.run('talk()'); must(await until(async () => { try { return (await a.run('stats()')).got > 500 } catch { return false } }) !== null, 'loaded again: sound')
  await place.close()
  const lost = await until(async () => (await a.run('stats()')).live + (await b.run('stats()')).live === 0, 12000); must(lost !== null, `the referee is gone: no sound after ${lost} ms`)
  for (const p of judge.notes) say('refused', JSON.stringify(p))
} catch (e) { wrong.push(e.message); say('FAILED', e.stack) }
console.log(wrong.length ? `\nBroken: ${wrong.join('; ')}` : '\nAll fine.')
await end(wrong.length ? 1 : 0)
