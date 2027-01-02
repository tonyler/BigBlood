import test from 'node:test'
import assert from 'node:assert/strict'
import { finds } from '../src/pictures.js'

// Somebody who answers like the picture library and like Wikipedia.
const json = all => new Response(JSON.stringify(all)), jpeg = (n = 20) => new Response(new Blob([new Uint8Array(n).fill(7)], { type: 'image/jpeg' }))
const file = (i, url = `https://thumb.wikimedia.org/${i}.jpg`) => ({ index: i, title: `File:Castle ${i}.jpg`, imageinfo: [{ thumburl: url, descriptionurl: `https://commons.wikimedia.org/wiki/File:Castle_${i}.jpg` }] })

test('the best pictures come first, and only from where they should', async () => {
  const asked = [], get = async url => { asked.push(url); return url.includes('/w/api.php') ? json({ query: { pages: [file(3), file(1), file(2, 'https://elsewhere.example/2.jpg')] } }) : jpeg() }
  const all = await finds('red castle', { get }); assert.deepEqual(all.map(p => p.title), ['Castle 1', 'Castle 3']); assert.equal(all[0].data, btoa('\x07'.repeat(20))); assert.equal(all[0].type, 'image/jpeg')
  assert.ok(asked.every(u => /^https:\/\/(commons|thumb)\.wikimedia\.org\//.test(u))); assert.match(asked[0], /gsrsearch=filetype%3Abitmap\+red\+castle/)
})
test('if the library is too busy, Wikipedia helps out; if both are, there is none', async () => {
  const get = async url => url.startsWith('https://commons') ? json({ error: { code: 'busy' } }) : url.includes('/w/api.php') ? json({ query: { pages: [{ index: 1, title: 'Castle', fullurl: 'https://en.wikipedia.org/wiki/Castle', thumbnail: { source: 'https://upload.wikimedia.org/c.jpg' } }, { index: 2, title: 'Bare' }] } }) : jpeg()
  assert.deepEqual((await finds('castle', { get })).map(p => p.page), ['https://en.wikipedia.org/wiki/Castle'])
  assert.deepEqual(await finds('castle', { get: async () => { throw TypeError('down') } }), [])
})
test('what is too heavy or no picture is left out; whoever stops it is heard', async () => {
  const get = async url => url.includes('/w/api.php') ? json({ query: { pages: [file(1), file(2), file(3)] } }) : url.includes('1.jpg') ? jpeg(4e6) : url.includes('2.jpg') ? new Response('<svg/>', { headers: { 'content-type': 'image/svg+xml' } }) : jpeg()
  assert.deepEqual((await finds('castle', { get })).map(p => p.title), ['Castle 3'])
  const off = new AbortController(); off.abort(); await assert.rejects(finds('castle', { signal: off.signal, get: async () => { throw off.signal.reason } }))
})
