// A real Chrome with what is built in ../site, for browser.mjs and race.mjs. No packages needed.
// CHROME=path of the browser, SITE=folder to look at another build.
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url)), site = process.env.SITE ?? join(here, '../../site')
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' }

// ---- The page comes from here, and nothing else is reached: no relays, no other players.
const server = createServer(async (q, r) => {
  let path = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname))
  if (path.endsWith('/')) path += 'index.html'
  try { const body = await readFile(join(site, path)); r.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(body) } catch { r.writeHead(404).end() }
})
await new Promise(done => server.listen(0, '127.0.0.1', done))
const home = `http://127.0.0.1:${server.address().port}/`

// ---- The browser, spoken to in its own language.
const chrome = process.env.CHROME ?? ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync)
if (!chrome) { console.error('No Chrome found: set CHROME to its path.'); process.exit(1) }
const folder = await mkdtemp(join(tmpdir(), 'sunvale-'))
const child = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${folder}`, '--no-first-run', '--no-sandbox', '--mute-audio', '--disable-dev-shm-usage', '--disable-background-networking', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-extensions', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', '--window-size=480,222', ...process.env.FLAGS?.split(' ') ?? [], 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
export const end = async code => { child.kill(); server.close(); server.closeAllConnections?.(); await new Promise(r => setTimeout(r, 500)); await rm(folder, { recursive: true, force: true, maxRetries: 5 }).catch(() => {}); process.exit(code) }
for (const sign of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sign, () => end(1))
export const within = minutes => setTimeout(() => { console.error(`It took more than ${minutes} minutes.`); end(1) }, minutes * 60000).unref()
const address = await new Promise((done, no) => { let text = ''; child.stderr.on('data', d => { text += d; const m = /DevTools listening on (ws:\S+)/.exec(text); if (m) done(m[1]) }); child.on('exit', () => no(Error('Chrome ended: ' + text.slice(-800)))) })
const wire = new WebSocket(address), asked = new Map(), heard = []
await new Promise((done, no) => { wire.onopen = done; wire.onerror = no })
let number = 0
const send = (method, params = {}, sessionId) => new Promise((done, no) => { asked.set(++number, [done, no, method]); wire.send(JSON.stringify({ id: number, method, params, sessionId })) })
wire.onmessage = ({ data }) => {
  const m = JSON.parse(data)
  if (m.id) { const [done, no, method] = asked.get(m.id); asked.delete(m.id); m.error ? no(Error(`${method}: ${m.error.message}`)) : done(m.result) } else for (const f of heard) f(m)
}

// Frames only come when they are asked for, so that every run sees the same (`__now`: one at once, whose dots can still be read). `blind(true)`: everything is
// done as always, also handed to the graphics chip, only that no dots are drawn. Without a real chip those
// take nearly all the time. `__paints`: how many paints were made ready for the chip so far; a new one stops the picture.
// `__chip`: how many bytes of shapes the chip holds.
const gate = `addEventListener('securitypolicyviolation',e=>console.error('The page may not: '+e.violatedDirective+' '+e.blockedURI+' '+e.sourceFile));{let q=[],t=0;const real=requestAnimationFrame.bind(window)
const all=()=>{const c=q;q=[];for(const f of c)f(t)}
window.requestAnimationFrame=f=>{if(!window.sunvale)real(n=>{if(!window.sunvale){t=n;all()}});return q.push(f)}
window.__now=ms=>{t+=ms;all()}
window.__step=async(n=1,ms=33)=>{for(let i=0;i<n;i++){__now(ms);await new Promise(r=>setTimeout(r,0))}}
window.__paints=0;const G=WebGL2RenderingContext.prototype,link=G.linkProgram;G.linkProgram=function(p){window.__paints++;link.call(this,p)}
window.__chip=0;const sizes=new WeakMap(),on={},{bindBuffer:bind,bufferData:fill,deleteBuffer:drop}=G
G.bindBuffer=function(t,b){on[t]=b;bind.call(this,t,b)}
G.bufferData=function(t,d,...more){const b=on[t],n=typeof d==='number'?d:d?.byteLength??0;if(b){window.__chip+=n-(sizes.get(b)??0);sizes.set(b,n)}fill.call(this,t,d,...more)}
G.deleteBuffer=function(b){if(b){window.__chip-=sizes.get(b)??0;sizes.delete(b)}drop.call(this,b)}
const own={},names=['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','drawRangeElements','clear','blitFramebuffer']
window.blind=on=>{const gl=sunvale.view.renderer.getContext();for(const n of names){own[n]??=gl[n];gl[n]=on?()=>{}:own[n]}
const many=gl.getExtension('WEBGL_multi_draw');if(many){const n='multiDrawElementsWEBGL';own[n]??=many[n].bind(many);many[n]=on?()=>{}:own[n]}}}`
// `alone`: with a drawer of its own, like the browser of somebody else. Otherwise all pages are one player's.
export async function page(quality, more = '', from = home, alone = false) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', ...alone && await send('Target.createBrowserContext', {}) }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
  const ask = (method, params) => send(method, params, sessionId), errors = []
  heard.push(m => {
    if (m.sessionId !== sessionId) return
    if (m.method === 'Runtime.exceptionThrown') { const { exception, text } = m.params.exceptionDetails; errors.push((exception?.description ?? text).slice(0, 500)) }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') { const text = m.params.args.map(a => a.value ?? a.description ?? '').join(' '); if (!/WebSocket|relay|nostr/i.test(text)) errors.push(text.slice(0, 500)) }
  })
  await ask('Runtime.enable'); await ask('Page.enable')
  await ask('Emulation.setDeviceMetricsOverride', { width: 480, height: 216, deviceScaleFactor: 1, mobile: false }) // As wide as a phone held sideways.
  await ask('Page.addScriptToEvaluateOnNewDocument', { source: gate })
  const run = async code => {
    const { result, exceptionDetails: no } = await ask('Runtime.evaluate', { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true })
    if (no) throw Error(no.exception?.description ?? no.text)
    return result.value
  }
  const until = async (code, seconds, what) => { for (const t = Date.now(); Date.now() - t < seconds * 1000; await new Promise(r => setTimeout(r, 400))) if (await run(code).catch(() => false)) return; throw Error(`${what}: not within ${seconds} s. ${errors.join(' | ')}`) }
  // Everything the page holds, for a closer look: written as a heap snapshot.
  const snapshot = async file => { let text = ''; const f = m => { if (m.sessionId === sessionId && m.method === 'HeapProfiler.addHeapSnapshotChunk') text += m.params.chunk }; heard.push(f); await ask('HeapProfiler.takeHeapSnapshot', { reportProgress: false }); heard.splice(heard.indexOf(f), 1); await writeFile(file, text) }
  const held = async () => { await ask('HeapProfiler.collectGarbage'); const h = await ask('Runtime.getHeapUsage'); return [h.usedSize / 1e6, h.backingStorageSize / 1e6] }
  await ask('Page.navigate', { url: `${from}?quality=${quality}&valley=check${more}` })
  return { run, until, held, snapshot, ask, errors, close: () => send('Target.closeTarget', { targetId }) }
}
