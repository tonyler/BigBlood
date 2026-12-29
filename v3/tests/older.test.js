import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const LATE = ['withResolvers', 'toSorted', 'toReversed']
test('phones without the newest functions of the language get them', async () => {
  const was = [Promise.withResolvers, AbortSignal.any, Array.prototype.toSorted, Array.prototype.toReversed]
  delete Promise.withResolvers; delete AbortSignal.any; delete Array.prototype.toSorted; delete Array.prototype.toReversed
  try {
    await import('../src/older.js')
    const p = Promise.withResolvers(); p.resolve(3); assert.equal(await p.promise, 3)
    const q = Promise.withResolvers(); q.reject(Error('no')); await assert.rejects(q.promise)
    const a = new AbortController(), b = new AbortController(), any = AbortSignal.any([a.signal, b.signal])
    assert.equal(any.aborted, false); b.abort('enough'); assert.equal(any.aborted, true); assert.equal(any.reason, 'enough')
    assert.equal(AbortSignal.any([b.signal]).aborted, true)
    const list = [3, 1, 2]
    assert.deepEqual([list.toSorted(), list.toReversed(), list], [[1, 2, 3], [2, 1, 3], [3, 1, 2]])
    for (const k in list) assert.match(k, /^\d$/, 'nothing new shows up in loops')
  } finally { [Promise.withResolvers, AbortSignal.any] = was; Array.prototype.toSorted = was[2]; Array.prototype.toReversed = was[3] }
})
test('the library asks for nothing newer than what older.js knows', () => {
  const NEW = /\b(withResolvers|toSorted|toReversed|toSpliced|fromAsync|groupBy|escapeHTML|fromBase64\(|toBase64\(|Iterator\.from|Promise\.try|AbortSignal\.any)\b/g
  for (const part of ['core', 'nostr']) {
    const dir = new URL(`../node_modules/@trystero-p2p/${part}/dist/`, import.meta.url)
    for (const file of readdirSync(dir).filter(f => f.endsWith('.mjs'))) for (const [word] of readFileSync(new URL(file, dir), 'utf8').matchAll(NEW)) assert.ok([...LATE, 'AbortSignal.any'].includes(word), `${word} in ${part}/${file}`)
  }
})
