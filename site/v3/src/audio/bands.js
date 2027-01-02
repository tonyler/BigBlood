import { desk, keys, rest } from './sound.js'
import { houseAt } from '../world/plan.js'

// The village plays its own music, all of it in major: a bright beat in the club, swing in the cabaret,
// a lilting waltz in the café, a doo-wop jukebox in the diner, and a warm old film score. All of it is written here as
// numbers and made by oscillators, noise and the seven piano notes of the recordings.
const hz = m => 440 * 2 ** ((m - 69) / 12), { max, min, floor } = Math
let noise
const hiss = ctx => {
  if (noise) return noise
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const d = noise.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return noise
}
// One note: when, how high, how loud, how long, and its voice.
function tone(d, out, t, midi, loud, long, wave = 'triangle', cut = 0) {
  const o = d.ctx.createOscillator(), g = d.ctx.createGain()
  o.type = wave; o.frequency.value = hz(midi)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.012); g.gain.setTargetAtTime(0, t + long * 0.6, long * 0.22)
  if (cut) {
    const f = d.ctx.createBiquadFilter()
    f.type = 'lowpass'; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(cut * 0.3, t + long); f.Q.value = 5
    o.connect(f).connect(g)
  } else o.connect(g)
  g.connect(out); o.start(t); o.stop(t + long * 1.7 + 0.1); o.onended = () => g.disconnect()
}
function hit(d, out, t, loud, long, low, high = 0) {
  const s = d.ctx.createBufferSource(), f = d.ctx.createBiquadFilter(), g = d.ctx.createGain()
  s.buffer = hiss(d.ctx); f.type = high ? 'bandpass' : 'highpass'; f.frequency.value = low; if (high) f.Q.value = high
  g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0008, t + long)
  s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5, long + 0.02); s.onended = () => g.disconnect()
}
function kick(d, out, t, loud) {
  const o = d.ctx.createOscillator(), g = d.ctx.createGain()
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.11)
  g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3)
  o.connect(g).connect(out); o.start(t); o.stop(t + 0.32); o.onended = () => g.disconnect()
}
function piano(d, out, t, midi, loud) {
  if (!d.piano) { tone(d, out, t, midi, loud * 0.4, 0.5); return }
  const [root, from, length] = keys.reduce((a, b) => Math.abs(b[0] - midi) < Math.abs(a[0] - midi) ? b : a), s = d.ctx.createBufferSource(), g = d.ctx.createGain()
  s.buffer = d.piano; s.playbackRate.value = 2 ** ((midi - root) / 12); g.gain.value = loud
  s.connect(g).connect(out); s.start(t, from, length); s.onended = () => g.disconnect()
}
const pick = (list, n) => list[((n % list.length) + list.length) % list.length]
// Each tune: seconds per step, loudness, and what sounds on step n.
const TUNES = {
  // Four to the floor; the lights in the club follow the same beat. F, C, D minor, B flat: it never sinks.
  club: [1 / 2.0667 / 4, 0.42, (d, o, t, n) => {
    const s = n % 16, bar = floor(n / 16), [root, third] = pick([[41, 4], [48, 4], [50, 3], [46, 4]], bar), part = floor(bar / 4) % 4
    if (s % 4 === 0 && part !== 3) kick(d, o, t, 0.85)
    if (s % 4 === 2) hit(d, o, t, 0.16, 0.07, 7000)
    if (s % 8 === 4) hit(d, o, t, 0.28, 0.14, 1700, 0.8)
    if ([0, 3, 6, 10, 11, 14].includes(s)) tone(d, o, t, root - (root > 45 ? 12 : 0) + (s === 11 ? 12 : 0), 0.34, 0.16, 'triangle', 900)
    if ([0, 3, 6, 10].includes(s)) for (const a of [0, third, 7]) piano(d, o, t, root + 12 + a, s ? 0.1 : 0.15)
    if (part > 0) { const a = pick([0, 7, 12, 12 + third, 12, 7, 19, 12 + third], n); if (s % 2 === 0 || part > 1) tone(d, o, t, root + 24 + a, 0.1, 0.13, 'triangle', 4200) }
    const tune = pick([[81, 0, 0, 79, 0, 0, 77, 0, 79, 0, 0, 0, 72, 0, 0, 0], [79, 0, 0, 76, 0, 0, 79, 0, 84, 0, 0, 0, 82, 0, 0, 0], [81, 0, 0, 77, 0, 0, 81, 0, 79, 0, 77, 0, 74, 0, 0, 0], [74, 0, 0, 77, 0, 0, 82, 0, 81, 0, 79, 0, 77, 0, 0, 0]], bar)[s]
    if (tune && part > 1) piano(d, o, t, tune, 0.26)
  }],
  // A walking bass, brushes, and a piano that answers itself: C, A7, D minor, G7, and round again.
  cabaret: [0.16, 0.5, (d, o, t, n) => {
    const s = n % 12, bar = floor(n / 12), chord = pick([[48, 52, 55, 57], [45, 49, 52, 55], [50, 53, 57, 60], [43, 47, 50, 53]], bar)
    if (s % 3 === 0) { tone(d, o, t, pick(chord, s / 3) - (bar % 4 < 3 ? 12 : 0), 0.32, 0.3); hit(d, o, t, 0.08, 0.09, 5200) }
    if (s % 3 === 2) hit(d, o, t, 0.05, 0.05, 6500)
    if (s === 3 || s === 9) hit(d, o, t, 0.1, 0.12, 1500, 0.7)
    if (s === 2 || s === 8) for (const c of chord.slice(1)) piano(d, o, t, c + 12, 0.16)
    const tune = pick([[76, 0, 79, 81, 0, 79, 76, 0, 0, 72, 0, 74], [76, 0, 0, 73, 0, 76, 79, 0, 0, 0, 0, 0], [77, 0, 81, 84, 0, 81, 77, 0, 74, 0, 0, 77], [79, 0, 77, 74, 0, 71, 0, 0, 67, 0, 71, 74],
      [72, 0, 76, 79, 0, 84, 0, 0, 81, 79, 0, 0], [81, 0, 79, 76, 0, 73, 0, 0, 0, 76, 0, 0], [74, 0, 77, 81, 0, 0, 84, 0, 81, 77, 0, 0], [79, 0, 0, 83, 0, 79, 84, 0, 0, 0, 0, 0]], bar)[s]
    if (tune && floor(bar / 8) % 3 < 2) piano(d, o, t, tune, 0.32)
  }],
  // A waltz with a tune one can hum: eight bars that ask, eight that answer.
  cafe: [0.34, 0.42, (d, o, t, n) => {
    const s = n % 3, bar = floor(n / 3), chord = pick([[48, 64, 67], [41, 60, 69], [48, 64, 67], [43, 62, 65], [48, 64, 67], [41, 60, 69], [43, 59, 65], [48, 64, 67], [48, 64, 67], [45, 60, 64], [41, 60, 69], [43, 62, 67], [48, 64, 67], [41, 60, 69], [43, 59, 65], [48, 64, 67]], bar)
    if (s === 0) piano(d, o, t, chord[0], 0.3); else for (const c of chord.slice(1)) piano(d, o, t, c, 0.12)
    const tune = pick([79, 0, 76, 77, 0, 81, 79, 76, 72, 74, 0, 0, 76, 0, 79, 81, 79, 77, 76, 74, 71, 72, 0, 0,
      72, 76, 79, 84, 0, 79, 81, 0, 77, 79, 0, 0, 76, 77, 79, 81, 0, 84, 83, 81, 79, 84, 0, 0], n)
    if (tune) piano(d, o, t, tune, 0.28)
  }],
  // The diner's jukebox: C, A minor, F and G, as on a summer night in 1958.
  jukebox: [0.165, 0.24, (d, o, t, n) => {
    const s = n % 8, bar = floor(n / 8), [root, third] = pick([[48, 4], [48, 4], [45, 3], [45, 3], [41, 4], [41, 4], [43, 4], [43, 4]], bar)
    if (s % 2 === 0) { const a = [0, third, 7, 9][s / 2]; tone(d, o, t, root - 12 + (a === 9 && third === 3 ? 7 : a), 0.3, 0.2); for (const c of [third, 7]) piano(d, o, t, root + 12 + c, s % 4 ? 0.22 : 0.12) }
    if (s === 0 || s === 5) kick(d, o, t, 0.5)
    if (s === 2 || s === 6) hit(d, o, t, 0.22, 0.12, 1800, 0.8)
    hit(d, o, t, s % 2 ? 0.04 : 0.08, 0.05, 7000)
    const tune = pick([76, 0, 0, 79, 0, 76, 0, 74, 72, 0, 74, 0, 76, 0, 0, 0, 72, 0, 0, 76, 0, 72, 0, 71, 69, 0, 71, 0, 72, 0, 0, 0,
      69, 0, 0, 72, 0, 77, 0, 76, 74, 0, 72, 0, 69, 0, 0, 0, 71, 0, 0, 74, 0, 79, 0, 77, 76, 0, 74, 0, 71, 0, 74, 0], n)
    if (tune && floor(n / 64) % 3) { piano(d, o, t, tune, 0.5); tone(d, o, t, tune - 12, 0.1, 0.25) }
  }],
  // Slow strings, a harp of piano notes, and a tune above them that comes home.
  cinema: [0.5, 0.24, (d, o, t, n) => {
    const s = n % 8, bar = floor(n / 8), chord = pick([[48, 64, 67, 74], [47, 62, 67, 74], [45, 60, 67, 72], [41, 60, 65, 69], [48, 64, 67, 72], [41, 60, 65, 72], [43, 62, 65, 71], [48, 64, 67, 72]], bar)
    if (s === 0) for (const c of chord) { tone(d, o, t, c, 0.05, 3.4, 'sawtooth', 800); tone(d, o, t, c, 0.06, 3.4) }
    piano(d, o, t, pick(chord, [0, 1, 2, 3, 2, 3, 2, 1][s]), s ? 0.13 : 0.2)
    const tune = pick([[79, 0, 0, 0, 76, 0, 77, 0], [79, 0, 0, 0, 74, 0, 0, 0], [76, 0, 0, 0, 72, 0, 74, 0], [77, 0, 76, 0, 72, 0, 0, 0], [79, 0, 0, 0, 84, 0, 83, 0], [81, 0, 0, 0, 77, 0, 0, 0], [79, 0, 77, 0, 74, 0, 71, 0], [72, 0, 0, 0, 0, 0, 0, 0]], bar)[s]
    if (tune) piano(d, o, t, tune, 0.34)
  }]
}
const FAR = 16
const playing = new Map()
export function bands(songs, walker) {
  const d = desk(), here = houseAt(walker.x, walker.z, walker.foot)?.key ?? null
  let loudest = 0
  for (const song of songs) {
    const { distance, pan } = d ? d.at(song.at[0], song.at[2]) : { distance: 99, pan: 0 }, inside = here === song.house
    const near = d && (inside || distance < FAR) ? (inside ? max(0.55, 1 - distance / 24) : here ? 0.04 : 0.6 * max(0, 1 - distance / FAR) ** 1.5) : 0
    let b = playing.get(song)
    if (!near) { if (b) { b.gain.gain.setTargetAtTime(0, b.gain.context.currentTime, 0.15); setTimeout(() => b.pan.disconnect(), 900); playing.delete(song) } continue }
    const [step, level, play] = TUNES[song.name], { ctx } = d, now = ctx.currentTime
    if (!b) {
      b = { gain: ctx.createGain(), wall: ctx.createBiquadFilter(), pan: ctx.createStereoPanner(), n: Math.ceil(now / step) }
      b.gain.gain.value = 0; b.wall.type = 'lowpass'; b.wall.frequency.value = inside ? 15000 : 480
      b.gain.connect(b.wall).connect(b.pan).connect(d.out)
      playing.set(song, b)
    }
    loudest = max(loudest, near)
    b.gain.gain.setTargetAtTime(near * level * 0.5, now, 0.15)
    // Through the walls only the low notes come.
    b.wall.frequency.setTargetAtTime(inside ? 15000 : 480, now, 0.12)
    b.pan.pan.setTargetAtTime(max(-1, min(1, pan * (inside ? 0.5 : 1))), now, 0.1)
    // Written a fifth of a second ahead; after a pause it goes on where the clock is.
    if (b.n * step < now - 0.1) b.n = Math.ceil(now / step)
    while (b.n * step < now + 0.2) { play(d, b.gain, max(now, b.n * step), b.n); b.n++ }
  }
  rest(loudest > 0.12)
}
