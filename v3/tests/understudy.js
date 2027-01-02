// A small server in place of the referee, for tests/gate.test.js and update.test.js: it speaks with the gate like server/serve.js,
// and by itself it listens like it. `extra` runs for every question, `goes` when it takes over, `begins` at its start.
export const understudy = ({ extra = '', goes = '', begins = '' } = {}) => `import { createServer } from 'node:http'
import { readFileSync, writeFileSync } from 'node:fs'
const version = readFileSync(new URL('../VERSION', import.meta.url), 'utf8').trim(), gate = !!process.env.GATE, live = process.env.CORES !== '1', book = process.env.STATE
let next = null, was = null, stays = null
${begins}
const http = createServer((q, a) => { ${extra}
  if (q.url === '/land') { a.end('{"n":7,"owners":{},"plots":{},"deeds":[],"links":{},"works":{}}'); return }
  if (q.url === '/breaks') { a.end('x'); setTimeout(() => process.exit(3), 20); return }
  a.end(JSON.stringify({ ok: true, version, from: q.socket.remoteAddress, was, stays, ...gate && { next } })) })
if (!gate) http.listen(+process.env.PORT, '127.0.0.1')
else {
  process.on('disconnect', () => process.exit(0))
  process.on('message', (m, line) => {
    if (m.line) http.emit('connection', line); else if (m.next) next = m.next
    else if (m.go) { ${goes}; stays = m.go.stays; try { was = readFileSync(book, 'utf8') } catch {} process.send({ up: true }) }
    else if (m.end) setTimeout(() => { if (book) writeFileSync(book, version); process.send({ ended: [{ n: 0, key: version }] }, () => process.exit(0)) }, 100)
  })
  process.send({ ready: true })
}`
