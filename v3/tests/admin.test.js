// The script with which the settings of the prizes are changed (contracts/cup/admin.mjs), against an RPC that answers as one likes: whether a
// change is done, not done or not known yet has to be said as it is, and nothing is ever sent twice.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { base58, unbase58 } from '../src/game/chain.js'
import { CONFIG, readTransaction } from '../src/game/pot.js'
import { Drawer, address, secret } from './purses.js'

const ADMIN = address(secret(5)), FILE = fileURLToPath(new URL('../../contracts/cup/admin.mjs', import.meta.url)), yes = { confirmationStatus: 'confirmed', err: null }
// `states`: what is said about the transaction, one after the other, the last one for good; `null` is not known, 'x' no answer at all.
async function runs(words, { states = [yes], send = '', reads = true } = {}) {
  const folder = mkdtempSync(join(tmpdir(), 'admin-')), file = join(folder, 'key.json'), sent = [], odd = []; writeFileSync(file, JSON.stringify([...Buffer.alloc(32, 5), ...unbase58(ADMIN)]), { mode: 0o600 })
  const drawer = new Drawer({ server: address(secret(1)), clock: () => 1.8e9 }), left = [...states]
  const rpc = createServer(async (q, r) => {
    let text = ''; for await (const part of q) text += part; const { method, params } = JSON.parse(text), says = a => r.end(JSON.stringify({ jsonrpc: '2.0', id: 1, ...a })), gone = () => r.destroy()
    if (method === 'getLatestBlockhash') return says({ result: { value: { blockhash: base58(Buffer.alloc(32, 9)) } } })
    if (method === 'getAccountInfo') return reads && params[0] === CONFIG ? says({ result: { value: drawer.settings() } }) : gone()
    if (method === 'sendTransaction') { sent.push(Buffer.from(params[0], 'base64')); return send === 'no' ? says({ error: { code: -32002, message: 'x', data: { err: { InstructionError: [0, { Custom: 6000 }] } } } }) : send === 'x' ? gone() : says({ result: 'x' }) }
    if (method === 'getSignatureStatuses') { const s = left.length > 1 ? left.shift() : left[0]; if (params[0][0] !== base58(sent[0].subarray(1, 65))) odd.push(params); return s === 'x' ? gone() : says({ result: { value: [s] } }) }
    odd.push(method); gone()
  })
  await new Promise(go => rpc.listen(0, '127.0.0.1', go))
  try {
    const a = await new Promise(go => execFile(process.execPath, [FILE, ...words, ...words[0] === 'show' ? [] : [file]], { env: { CUP_RPC: `http://127.0.0.1:${rpc.address().port}/secret-word`, CUP_PATIENCE: '2' } }, (e, out, err) => go({ code: e?.code ?? 0, all: out + err })))
    assert.deepEqual(odd, []); assert.ok(!a.all.includes('secret-word')); return { ...a, sent, name: sent[0] && base58(sent[0].subarray(1, 65)) }
  } finally { rpc.close(); rpc.closeAllConnections(); rmSync(folder, { recursive: true }) }
}
test('a change that stands, also if the settings cannot be read afterwards: sent once', async () => {
  const a = await runs(['pause'], { states: [null, { confirmationStatus: 'processed', err: null }, yes] }); assert.equal(a.code, 0); assert.equal(a.sent.length, 1); assert.ok(a.all.includes('Done, reference ' + a.name)); assert.ok(a.all.includes('paused: false'))
  const b = await runs(['pause'], { reads: false }); assert.equal(b.code, 0); assert.equal(b.sent.length, 1); assert.ok(b.all.includes('Done, reference ' + b.name)); assert.ok(b.all.includes('Change confirmed, could not read the settings again'))
})
test('nobody knows how it ended: the reference is told', async () => {
  for (const how of [{ states: [null] }, { states: ['x'] }, { states: [{ confirmationStatus: 'processed', err: null }] }, { states: [{ err: null }] }, { states: [null], send: 'x' }]) { const a = await runs(['pause'], how); assert.equal(a.code, 3, a.all); assert.equal(a.sent.length, 1); assert.ok(a.all.includes('Not known yet, reference ' + a.name)) }
  const b = await runs(['pause'], { send: 'x', states: ['x', yes] }); assert.equal(b.code, 0, 'it had arrived'); assert.equal(b.sent.length, 1)
})
test('not done is said too, and what is asked for wrongly is not even sent', async () => {
  const a = await runs(['pause'], { send: 'no' }); assert.equal(a.code, 1); assert.ok(a.all.includes('Not done: not allowed')); assert.equal(a.sent.length, 1)
  const b = await runs(['pause'], { states: [{ confirmationStatus: 'confirmed', err: { InstructionError: [0, { Custom: 6003 }] } }] }); assert.equal(b.code, 1); assert.ok(b.all.includes('Not done: paused'))
  for (const words of [['dance'], ['server'], ['limits', '5', '300'], ['server', 'nobody']]) { const c = await runs(words); assert.ok([1, 2].includes(c.code)); assert.equal(c.sent.length, 0) }
  const d = await runs(['show'], { reads: false }); assert.equal(d.code, 1); assert.ok(d.all.includes('Could not read'))
})
test('days may have a point in them', async () => {
  const { sent } = await runs(['limits', '0.3', '300', '1.1']), [{ data }] = readTransaction(new Uint8Array(sent[0])).steps, v = new DataView(data.buffer, data.byteOffset); assert.deepEqual([8, 16, 24].map(i => Number(v.getBigUint64(i, true))), [3e8, 300, 95040])
})
