// The private test copy: node server/copy.js. The game as it is in site/, from this computer only, and
// joined to a referee on the same port. The live game does not know of it: only this server puts the
// line with the referee's address into the page. `?lag=150&shake=40` plays with a slow, uneven line.
import { guarded } from '../scripts/guard.mjs'
import { readFile } from 'node:fs/promises'
import { extname, normalize } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { serve } from './serve.js'

const SITE = fileURLToPath(new URL('../../site', import.meta.url)), KINDS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.wasm': 'application/wasm' }
const page = () => {
  const ask = new URLSearchParams(location.search), lag = +ask.get('lag') || 0
  window.sunvaleReferee = { at: location.origin.replace(/^http/, 'ws') + '/valley/any', ask: new URLSearchParams([...ask].filter(([k]) => k === 'lag' || k === 'shake')).toString() }
  addEventListener('DOMContentLoaded', () => {
    const box = document.createElement('div'), said = document.createElement('span')
    box.id = 'testcopy'; box.style.cssText = 'position:fixed;left:50%;top:4px;transform:translateX(-50%);z-index:99;font:12px/1.6 system-ui;color:#fff;background:#0009;border-radius:8px;padding:1px 9px;white-space:nowrap'
    box.append(said)
    for (const [ms, name] of [[0, 'as it is'], [80, '80 ms'], [150, '150 ms'], [300, '300 ms']]) { const a = document.createElement('a'); a.textContent = name; a.href = ms ? `?lag=${ms}&shake=${ms / 5}` : '?'; a.style.cssText = `margin-left:8px;color:${ms === lag ? '#ffd27a' : '#bcd'}`; box.append(a) }
    document.body.append(box)
    setInterval(() => { const c = window.sunvale?.company, n = c?.net; said.textContent = n?.up ? `Test copy: referee ${Math.round(n.lag * 1000)} ms, put right ${c.caller.fixes}, dogs ${n.size}. Line:` : 'Test copy: no referee. Line:' }, 500)
  })
}
export async function hand(q, a) {
  try {
    let path = normalize(decodeURIComponent(new URL(q.url, 'http://here').pathname))
    if (path.includes('\0') || path.includes('..')) throw 0
    if (path.endsWith('/')) path += 'index.html'
    let data = await readFile(SITE + path)
    if (path === '/index.html') data = guarded(String(data).replace('<script', () => `<script>(${page})()</script>\n<script`))
    a.writeHead(200, { 'content-type': KINDS[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(data)
  } catch { a.writeHead(404).end('Not here') }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const s = await serve({ port: +(process.env.PORT ?? 8140), most: 10, slow: true, hand, log: (...a) => console.log(new Date().toISOString(), ...a) })
  console.log(`The test copy: http://localhost:${s.port}/`)
}
