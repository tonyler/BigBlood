import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { CHOICES, SPECIAL, TABS } from '../src/character/looks.js'
import { Closet, DYED, framed, placesOf } from '../src/closet.js'
import { TILES, WIDE } from '../src/tiles.js'

const words = key => Object.keys(CHOICES[key].options ?? {}).filter(word => word !== 'none' && !Object.hasOwn(SPECIAL, word))
test('everything one can choose has its place in the shop, once', () => {
  const places = TABS.flatMap(placesOf), dyes = Object.values(DYED)
  for (const key of Object.keys(CHOICES)) assert.equal(places.filter(p => p === key).length + dyes.includes(key), 1, key)
  for (const [place, dye] of Object.entries(DYED)) { assert.ok(places.includes(place), place); assert.ok(CHOICES[dye].colours, dye) }
  assert.deepEqual(TABS.map(name => placesOf(name).length), [2, 1, 7, 7, 1])
})
test('every piece has its picture on the sheet: after a new one `node check/dress.mjs tiles` makes them anew', async () => {
  assert.deepEqual([...TILES].sort(), Object.keys(CHOICES).flatMap(key => words(key).map(word => key + ':' + word)).sort())
  const file = new URL('../wear.webp', import.meta.url), head = await readFile(file), rows = Math.ceil(TILES.length / WIDE)
  assert.ok((await stat(file)).size < 300e3, 'it is loaded in a shop on a phone')
  assert.equal(head.toString('latin1', 8, 12), 'WEBP')
  assert.equal(head.toString('latin1', 12, 16), 'VP8X'); assert.ok(head[20] & 16, 'it is cut out')
  const side = at => head.readUIntLE(at, 3) + 1; assert.equal(side(24) / WIDE, side(27) / rows, 'its pictures are square')
  assert.equal(framed(...TILES[0].split(':')), '0% 0%'); assert.equal(framed('hat', 'a hat of next year'), '')
})
test('every place has its drawing and its view, and the panel is as wide as the page believes', async () => {
  const [code, page] = await Promise.all(['../src/closet.js', '../index.html'].map(f => readFile(new URL(f, import.meta.url), 'utf8'))), signs = code.slice(code.indexOf('const SIGNS'), code.indexOf('// Where a piece is'))
  for (const tab of TABS) { const all = placesOf(tab); if (all.length > 1) for (const key of all) assert.match(signs, new RegExp(`\\n  ${key}: '`), key) }
  assert.ok(page.includes('--closet:min(max(calc(47*var(--w)),320px),430px)'))
  assert.equal(Closet.share(740) * 740, 740 * 0.47); assert.equal(Closet.share(568) * 568, 320); assert.equal(Closet.share(1920) * 1920, 430)
})
