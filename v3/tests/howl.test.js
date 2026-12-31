import test from 'node:test'
import assert from 'node:assert/strict'
import { BYTES, RATE, SAMPLES, pack, sounds, unpack } from '../src/audio/packets.js'
import { KEEP, Listener, Narrow, PAUSE, Teller } from '../src/audio/flow.js'

// A voice on its way to the hall: from the microphone into packets and out of them again.
const { sin, sqrt, PI } = Math
const tone = (hz, seconds, rate, loud = 0.3) => Float32Array.from({ length: seconds * rate }, (_, i) => sin(2 * PI * hz * i / rate) * loud)
const strength = a => sqrt(a.reduce((sum, v) => sum + v * v, 0) / a.length)
const parts = (sound, size) => Array.from({ length: Math.floor(sound.length / size) }, (_, i) => sound.subarray(i * size, i * size + size))
const packets = (sound, s = { at: 0, step: 0 }) => parts(sound, SAMPLES).map((p, i, all) => pack(p, s, i === all.length - 1))
// Something like a voice: a buzz with overtones that gets louder and softer.
const talk = (seconds, rate) => Float32Array.from({ length: seconds * rate }, (_, i) => { const t = i / rate; return [1, 2, 3, 5, 8, 12].reduce((sum, k) => sum + sin(2 * PI * 140 * k * t + k) / k, 0) * 0.16 * (0.6 + 0.4 * sin(t * 19)) })

test('a voice survives the packets: the noise they add is far below it', () => {
  const sound = talk(3, RATE), back = packets(sound).flatMap(p => [...unpack(p).sound]), off = back.map((v, i) => v - sound[i])
  const db = 20 * Math.log10(strength(sound) / strength(off))
  assert.ok(db > 25, `${db.toFixed(1)} dB`)
  assert.equal(BYTES, 726)
})
test('each packet is good by itself, and only packets are packets', () => {
  const all = packets(talk(1, RATE)), alone = unpack(all[9]).sound
  assert.ok(alone.every(v => Math.abs(v) <= 1)); assert.ok(!unpack(all[0]).last && unpack(all.at(-1)).last)
  for (const bad of [new Uint8Array(0), all[0].subarray(1), Uint8Array.from([...all[0], 0]), ...[[0, 6], [2, 2], [3, 89]].map(([i, v]) => all[0].slice().fill(v, i, i + 1))]) { assert.equal(sounds(bad), false); assert.equal(unpack(bad), null) }
  // Anything else inside is noise, never more than that.
  const wild = Uint8Array.from({ length: BYTES }, (_, i) => i * 97 & 255); wild[0] = all[0][0]; wild[2] = 0; wild[3] = 88
  assert.ok(unpack(wild).sound.every(v => v >= -1 && v <= 1))
})
for (const rate of [44100, 48000, 96000]) test(`from ${rate} to ${RATE} samples a second: the right length, the same loudness, and no whistle from above`, () => {
  const through = sound => { const out = [], n = new Narrow(rate); for (const p of parts(sound, 128)) n.feed(p, v => out.push(v)); return out }
  const low = through(tone(1000, 1, rate)), high = through(tone(15000, 1, rate))
  assert.ok(Math.abs(low.length - RATE) < 100, String(low.length))
  assert.ok(Math.abs(strength(low.slice(200)) / (0.3 / sqrt(2)) - 1) < 0.02)
  assert.ok(strength(high.slice(200)) < 0.3 / sqrt(2) / 100, `${strength(high.slice(200))}`)
})
test('pauses are not sent, first words are not cut off, and the end is said', () => {
  const sent = [], t = new Teller(48000, p => sent.push(unpack(p))), feed = sound => { for (const p of parts(sound, 128)) t.feed(p) }
  const hum = seconds => Float32Array.from({ length: seconds * 48000 }, (_, i) => sin(i * 0.07) * 0.002)
  feed(tone(300, 1, 48000)); assert.equal(sent.length, 0, 'nobody listens yet')
  t.opens(true); feed(hum(2)); assert.equal(sent.length, 0)
  feed(tone(300, 1, 48000)); const spoken = sent.length; assert.ok(spoken >= 16 && spoken <= 19, String(spoken))
  assert.ok(strength(sent[0].sound) < 0.15, 'the moment before the word goes along')
  feed(hum(3)); assert.ok(sent.length <= spoken + PAUSE.after + 1); assert.deepEqual(sent.map(p => p.last).indexOf(true), sent.length - 1)
  feed(tone(300, 0.5, 48000)); const n = sent.length; t.opens(false); assert.equal(sent.length, n + 1); assert.ok(sent.at(-1).last)
  feed(tone(300, 1, 48000)); assert.equal(sent.length, n + 1)
})
test('a room that hums all the time falls silent after a while', () => {
  let n = 0; const t = new Teller(48000, () => n++), fan = tone(120, 20, 48000, 0.012)
  t.opens(true); for (const p of parts(fan, 128)) t.feed(p)
  const early = n; for (const p of parts(fan, 128)) t.feed(p)
  assert.ok(early < 250, String(early)); assert.equal(n, early)
})
// Packets come `late(i)` seconds after they were spoken; what is heard is written down.
function listens(sound, late, rate = 48000) {
  const l = new Listener(rate), all = packets(sound).map((p, i) => ({ p, at: (i + 1) * 0.06 + late(i) })).sort((a, b) => a.at - b.at), out = [], waits = []
  for (let i = 1; i < all.length; i++) all[i].at = Math.max(all[i].at, all[i - 1].at)
  for (let t = 0, buffer = new Float32Array(128); t < sound.length / RATE + 2.5; t += 128 / rate) {
    while (all[0]?.at <= t) l.hears(all.shift().p)
    l.plays(buffer); out.push(...buffer); waits.push(l.wait)
  }
  return { out, waits, l }
}
const gaps = out => { let n = 0, quiet = 0, begun = false; for (const v of out) { if (Math.abs(v) > 0.002) { if (begun && quiet > 240) n++; begun = true; quiet = 0 } else quiet++ } return n }
test('on an even line a voice is heard whole, without a gap or a click', () => {
  const { out } = listens(tone(200, 4, RATE), () => 0.05), first = out.findIndex(v => Math.abs(v) > 0.01) / 48000
  assert.equal(gaps(out), 0); assert.ok(first < 0.32, `${first.toFixed(2)} s behind`)
  assert.ok(out.every((v, i) => !i || Math.abs(v - out[i - 1]) < 0.03), 'a jump is a click')
  assert.ok(Math.abs(out.filter(v => Math.abs(v) > 0.001).length / 48000 - 4) < 0.1)
})
test('on an uneven line it learns to wait a little longer, and comes back when the line is good again', () => {
  const uneven = listens(tone(200, 20, RATE), i => i % 5 ? 0.02 : 0.2)
  assert.ok(gaps(uneven.out) <= 3, `${gaps(uneven.out)} gaps`); assert.ok(uneven.l.keep > KEEP.least)
  const { l } = uneven, s = { at: 0, step: 0 }, buffer = new Float32Array(128)
  for (let k = 0; k < 40; k++) { for (let i = 0; i < 4; i++) l.hears(pack(new Float32Array(SAMPLES), s, i === 3)); for (let i = 0; i < 200; i++) l.plays(buffer) }
  assert.equal(l.keep, KEEP.least)
})
test('after the line stood still nobody hears old sentences, and it catches up', () => {
  const { waits } = listens(talk(20, RATE), i => i > 40 && i < 90 ? (90 - i) * 0.06 : 0.03)
  assert.ok(waits.every(w => w <= KEEP.lost + 0.001))
  assert.ok(waits[Math.floor(waits.length * 0.85)] < 0.35, `${waits[Math.floor(waits.length * 0.85)]} s`)
})
