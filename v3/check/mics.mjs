// For the checks with real sound (voices.mjs, hall.mjs): a referee on this computer only, and pages in a real Chrome
// that plays a beep for a microphone. CHROME=path of the browser, PORT=8160.
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { serve } from '../server/serve.js'

const root = fileURLToPath(new URL('..', import.meta.url)), port = +(process.env.PORT ?? 8160), TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript' }
const wait = ms => new Promise(done => setTimeout(done, ms))

// `html`: what every page is made of. `most`: seconds until this gives up.
export async function mics(html, most = 180) {
  const wrong = [], begun = Date.now(), say = (...a) => console.log(`${((Date.now() - begun) / 1000).toFixed(1).padStart(5)}s`, ...a)
  const must = (ok, what) => { say(ok ? 'fine:  ' : 'BROKEN:', what); if (!ok) wrong.push(what) }
  const hand = async (q, a) => {
    const path = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname))
    if (path === '/') { a.writeHead(200, { 'content-type': 'text/html' }).end(html); return }
    try { const body = await readFile(join(root, path)); a.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/plain' }).end(body) } catch { a.writeHead(404).end() }
  }
  const place = await serve({ port, hand }), judge = place.judges[0]
  const chrome = process.env.CHROME ?? ['/opt/google/chrome/chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync), folder = await mkdtemp(join(tmpdir(), 'sunvale-'))
  const child = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${folder}`, '--no-first-run', '--no-sandbox', '--mute-audio', '--disable-gpu', '--disable-dev-shm-usage', '--disable-background-networking', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
  const end = async code => { child.kill(); await wait(500); await rm(folder, { recursive: true, force: true, maxRetries: 5 }).catch(() => {}); process.exit(code) }
  setTimeout(() => { console.error('It took too long.'); end(1) }, most * 1000).unref()
  const address = await new Promise(done => { let text = ''; child.stderr.on('data', d => { text += d; const m = /DevTools listening on (ws:\S+)/.exec(text); if (m) done(m[1]) }) })
  const wire = new WebSocket(address), asked = new Map(); let number = 0
  await new Promise(done => { wire.onopen = done })
  wire.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { asked.get(m.id)(m); asked.delete(m.id) } else if (m.method === 'Runtime.exceptionThrown') { wrong.push('an error in a page'); say(m.params.exceptionDetails.exception?.description) } }
  const send = (method, params = {}, sessionId) => new Promise(done => { asked.set(++number, done); wire.send(JSON.stringify({ id: number, method, params, sessionId })) })
  const page = async name => {
    const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' }), { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true })
    await send('Runtime.enable', {}, sessionId); await send('Page.enable', {}, sessionId)
    const go = () => send('Page.navigate', { url: `http://127.0.0.1:${port}/?name=${name}` }, sessionId)
    await go()
    const run = async code => { const { result: { result, exceptionDetails } } = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, userGesture: true }, sessionId); if (exceptionDetails) throw Error(exceptionDetails.exception?.description); return result.value }
    return { name, run, go, dog: () => [...judge.players.values()].find(p => p.name === name) }
  }
  // How many milliseconds until it is so, or null.
  const until = async (ok, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ok()) return Date.now() - t; await wait(50) } return null }
  const done = async () => { console.log(wrong.length ? `\nBroken: ${wrong.join('; ')}` : '\nAll fine.'); await end(wrong.length ? 1 : 0) }
  return { place, judge, page, until, must, say, wait, wrong, done }
}
