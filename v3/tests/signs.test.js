// The signs: every letter can be written, equal ones share a picture, and what is painted larger lies where it should.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { brotliDecompressSync } from 'node:zlib'
import { dig } from '../src/world/terrain.js'
import { building } from '../src/world/village.js'
import { finish } from '../src/world/kit.js'
import { MAPS } from '../src/world/parkour.js'
import { MAPS as RACES } from '../src/world/race.js'
import { PAINT } from '../src/world/fields.js'
import { DODGE } from '../src/world/courts.js'
import { PITCHES } from '../src/world/pitches.js'
import { RUNS } from '../src/world/mailruns.js'
import { SLOPES } from '../src/world/slopes.js'
import { drawn } from '../src/game/stages.js'
import { made, paint } from '../src/graphics/signs.js'
import { CELL, Closer, LEVELS, RIM, Room, cell, shift } from '../src/graphics/closer.js'

dig()
const town = finish(building()), signs = town.signs

// The letters a font file holds: its first table is packed, the list of letters is not changed by that.
function letters(file) {
  const b = readFileSync(new URL('../fonts/' + file, import.meta.url)), all = new Set(), number = () => { let n = 0; for (;;) { const c = b[at++]; n = n * 128 + (c & 127); if (c < 128) return n } }
  let at = 48, off = 0, from = -1
  for (let i = b.readUInt16BE(12); i--;) {
    const flags = b[at++], kind = flags & 63; if (kind === 63) at += 4
    let long = number(); if ((kind === 10 || kind === 11) === (flags >> 6 === 0)) long = number()
    if (kind === 0) from = off
    off += long
  }
  const map = brotliDecompressSync(b.subarray(at, at + b.readUInt32BE(20))).subarray(from)
  for (let i = map.readUInt16BE(2); i--;) {
    const t = map.subarray(map.readUInt32BE(8 + i * 8)), kind = t.readUInt16BE(0)
    if (kind === 4) for (let k = 0, n = t.readUInt16BE(6); k < n; k += 2) for (let c = t.readUInt16BE(16 + n + k); c <= t.readUInt16BE(14 + k) && c < 65535; c++) all.add(c)
    if (kind === 12) for (let k = 0; k < t.readUInt32BE(12); k++) for (let c = t.readUInt32BE(16 + k * 12); c <= t.readUInt32BE(20 + k * 12); c++) all.add(c)
  }
  return all
}
// A pen that only remembers what is written, and in which lettering.
function writing(sign) {
  const said = [], slope = { addColorStop() {} }, state = { font: '' }
  const pen = new Proxy({}, { set: (_, k, v) => { state[k] = v; return true }, get: (_, k) => k === 'measureText' ? t => ({ width: t.length * 50, actualBoundingBoxAscent: 70, actualBoundingBoxDescent: 5 }) : k === 'fillText' || k === 'strokeText' ? t => said.push([state.font, t]) : /^create/.test(k) ? () => slope : k === 'font' ? state.font : () => {} })
  paint(pen, sign, sign.pw, sign.ph)
  return said
}

test('every letter of every sign is there in the lettering it is written in, the mini games too', () => {
  const shelf = new Map(), missing = new Set(), marks = [['parkour', MAPS], ['race', RACES], ['sled', SLOPES], ['mail', RUNS], ['fight', [...PAINT, ...DODGE, ...PITCHES]]].flatMap(([kind, maps]) => maps.flatMap(map => drawn({ kind, map }).signs))
  let written = 0
  for (const s of [...signs, ...marks]) for (const [font, text] of writing({ pw: 200, ph: 100, ...s })) {
    const name = /px ([\w-]+)/.exec(font)?.[1]; assert.ok(name, `${s.text}: ${font}`)
    const file = name === 'Alegreya' ? 'alegreya-800.woff2' : name + '.woff2'
    if (!shelf.has(name)) { assert.ok(existsSync(new URL('../fonts/' + file, import.meta.url)), file); shelf.set(name, letters(file)) }
    for (const c of String(text)) { written++; if (c > ' ' && !shelf.get(name).has(c.codePointAt(0))) missing.add(`${name}: ${c} (${s.text})`) }
  }
  assert.deepEqual([...missing], []); assert.ok(written > 5000 && shelf.size > 10, `${written} letters in ${shelf.size} letterings`)
})
test('places do not all look the same: many materials, and none of them on most of the larger boards', () => {
  const count = new Map(), large = signs.filter(s => !s.draw && s.w * s.h > 0.25)
  for (const s of large) count.set(made(s), (count.get(made(s)) ?? 0) + 1)
  assert.ok(count.size >= 14, [...count.keys()].join()); assert.ok(Math.max(...count.values()) < large.length * 0.4, JSON.stringify([...count]))
})
test('signs that look the same share one picture and its number, others never do', () => {
  const looks = ({ kit, at, nr, x, y, pw, ph, spot, way, ...s }) => JSON.stringify(s), by = new Map(), seen = new Map()
  for (const s of signs) {
    if (by.has(s.nr)) assert.equal(looks(s), looks(by.get(s.nr))); else { assert.ok(!seen.has(looks(s)), s.text); by.set(s.nr, s); seen.set(looks(s), s.nr) }
    // The house carries the number in two colours: that is how the shader finds the larger picture.
    for (let k = 0; k < 4; k++) assert.equal(s.kit.tint[(s.at + k) * 4] + 256 * s.kit.tint[(s.at + k) * 4 + 1], s.nr)
    assert.ok(Math.hypot(...s.way) > 0.9, 'it looks somewhere')
  }
  assert.ok(by.size < signs.length * 0.7); assert.ok(Math.max(...by.keys()) < 64 * 16, 'the table has a place for each')
})
test('a larger picture is as sharp as eyes can use, has its rim and fits its sheet', () => {
  for (const size of [1024, 2048]) for (const s of signs) {
    const c = cell(s, size); assert.equal(c.wide % CELL + c.tall % CELL, 0); assert.ok(c.wide <= size && c.tall <= size, s.text)
    assert.ok(c.wide >= c.w + 2 * RIM && c.tall >= c.h + 2 * RIM); assert.ok(c.wide * c.tall < size * size / 3, s.text)
    if (size === 2048) assert.ok(c.w / s.w > 1.7 * s.pw / s.w, `${s.text}: ${c.w / s.w} instead of ${s.pw / s.w}`)
  }
  // Every size of it begins at a whole point.
  assert.equal(CELL % (1 << LEVELS - 1), 0)
})
test('corner lies on corner: from the sheet of all signs to the larger picture', () => {
  for (const s of signs.slice(0, 80)) for (const size of [1024, 2048]) {
    const c = cell(s, size), at = { x: 3 * CELL, y: CELL, w: c.w, h: c.h }, [x, y, z, w] = shift(s, at, size)
    const on = (u, v) => [((s.x + u) / 2048 * z + x) * size, ((s.y + v) / 2048 * w + y) * size], near = (a, b) => a.forEach((q, i) => assert.ok(Math.abs(q - b[i]) < 1e-6, `${a} is not ${b}`))
    near(on(0.5, 0.5), [at.x + RIM + 0.5, at.y + RIM + 0.5]); near(on(s.pw - 0.5, s.ph - 0.5), [at.x + RIM + c.w - 0.5, at.y + RIM + c.h - 0.5])
  }
})
test('room on the sheet is given once and can be given back', () => {
  const r = new Room(256), all = []
  for (;;) { const at = r.find(64, 96); if (!at) break; r.fill(at.x, at.y, 64, 96, 1); all.push(at) }
  assert.equal(all.length, 8); assert.equal(new Set(all.map(a => `${a.x},${a.y}`)).size, 8)
  assert.equal(r.find(96, 96), null); r.fill(all[1].x, all[1].y, 64, 96, 0); r.fill(all[2].x, all[2].y, 64, 96, 0); assert.deepEqual(r.find(96, 96), all[1])
})

// Somebody walks through the village, from sign to sign.
const eye = ([x, y, z], [u, , w]) => ({ position: { x, y, z }, fov: 60, matrixWorld: { elements: [0, 0, 0, 0, 0, 0, 0, 0, -u, 0, -w, 0] } })
const brush = () => { const b = { asked: [], worker: {}, near: (s, how) => new Promise(done => b.asked.push({ s, how, done: fine => done(fine ? Array.from({ length: how.levels }, () => ({ close() { b.closed++ } })) : null) })), closed: 0 }; return b }
const chip = () => ({ copied: 0, copyTextureToTexture() { this.copied++ } })
const before = (s, far = 1.5) => eye(s.spot.map((v, i) => v + s.way[i] * far), s.way.map(v => -v))
async function stand(c, b, view, screen, n = 400) { for (let i = 0; i < n; i++) { c.update(screen, view, 1080, 1 / 60); b.asked.shift()?.done(true); await null; await null } }

test('what one stands before is painted large, one job at a time and one size in each picture', async () => {
  const b = brush(), c = new Closer(signs, 2048, b), screen = chip(), s = signs.find(s => s.text?.startsWith('SUNVALE SCHOOL')), view = before(s, 5); assert.ok(s)
  for (let i = 0; i < 8; i++) c.update(screen, view, 1080, 1 / 60)
  assert.equal(b.asked.length, 1); for (let i = 0; i < 100; i++) c.update(screen, view, 1080, 1 / 60)
  assert.equal(b.asked.length, 1, 'the next only when this one is done')
  const first = c.job.nr; b.asked.shift().done(true); await null; await null
  for (let i = 1; i <= LEVELS; i++) { assert.ok(!c.here.has(first)); c.update(screen, view, 1080, 1 / 60); assert.equal(screen.copied, i) }
  assert.ok(c.here.has(first)); assert.ok(c.table.image.data[first * 4 + 2] > 0, 'the shader knows'); assert.equal(b.closed, LEVELS)
  await stand(c, b, view, screen); assert.ok(c.here.has(s.nr)); const { copied } = screen
  await stand(c, b, view, screen); assert.equal(screen.copied, copied, 'and then there is nothing left to do'); assert.equal(b.asked.length, 0)
})
test('through the whole valley: never two on one place, and never more than there is room for', async () => {
  const b = brush(), c = new Closer(signs, 1024, b), screen = chip()
  for (let i = 0; i < signs.length; i += 9) {
    await stand(c, b, before(signs[i]), screen, 90)
    const all = [...c.here.values()], n = all.reduce((a, h) => a + h.wide * h.tall, 0) / CELL / CELL, busy = c.job ? c.job.how.wide * c.job.how.tall / CELL / CELL : 0
    assert.equal(c.room.taken.reduce((a, v) => a + v, 0), n + busy)
    for (let nr = 1; nr <= c.pictures.size; nr++) assert.equal(c.table.image.data[nr * 4 + 2] > 0, c.here.has(nr))
  }
  assert.ok(screen.copied > 200, `${screen.copied}`)
})
test('from behind and from far away nothing is painted, and without the thread nothing is asked for', async () => {
  const s = signs.find(s => s.text === 'KEEP OUT'), b = brush(), c = new Closer([s], 2048, b), screen = chip()
  await stand(c, b, before(s, -3), screen, 40); await stand(c, b, before(s, 80), screen, 40); assert.equal(screen.copied, 0)
  const alone = { worker: null, near: () => assert.fail('nobody can paint') }; await stand(new Closer([s], 2048, alone), b, before(s, 2), screen, 40)
  // A job that failed gives its place back and is tried again.
  const d = new Closer([s], 2048, b); for (let i = 0; i < 8; i++) d.update(screen, before(s, 2), 1080, 1 / 60)
  b.asked.shift().done(false); await null; await null; assert.equal(d.job, null); assert.ok(!d.room.taken.includes(1))
  await stand(d, b, before(s, 2), screen, 40); assert.ok(d.here.has(s.nr))
})
