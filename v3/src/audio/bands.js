import { desk, keys, rest } from './sound.js'
import { houseAt } from '../world/plan.js'

// The village plays its own music: a beat in the club, swing in the cabaret, a soft waltz in
// the café, a jukebox in the diner, and an old film score. All of it is written here as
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
  // Four to the floor; the lights in the club follow the same beat.
  club: [1 / 2.0667 / 4, 0.42, (d, o, t, n) => {
    const s = n % 16, bar = floor(n / 16), root = pick([45, 45, 41, 43], bar), part = floor(bar / 4) % 4
    if (s % 4 === 0 && part !== 3) kick(d, o, t, 0.9)
    if (s % 4 === 2) hit(d, o, t, 0.22, 0.07, 7000)
    if (s % 8 === 4) hit(d, o, t, 0.35, 0.14, 1700, 0.8)
    if ([0, 3, 6, 10, 11, 14].includes(s)) tone(d, o, t, root - 12 + (s === 11 ? 12 : 0), 0.3, 0.16, 'sawtooth', 700)
    if (part > 0) { const a = pick([0, 7, 12, 15, 12, 7, 19, 15], n); if (s % 2 === 0 || part > 1) tone(d, o, t, root + 24 + a, 0.075, 0.11, 'square', 2600) }
    if (part === 2 && s === 0) for (const a of [0, 3, 7]) tone(d, o, t, root + 12 + a, 0.05, 1.7, 'sawtooth', 1200)
  }],
  // A walking bass, brushes, and a piano that answers itself.
  cabaret: [0.17, 0.5, (d, o, t, n) => {
    const s = n % 12, bar = floor(n / 12), chord = pick([[48, 52, 55, 58], [53, 57, 60, 63], [48, 52, 55, 58], [55, 59, 62, 65]], bar)
    if (s % 3 === 0) { tone(d, o, t, chord[pick([0, 1, 2, 3], s / 3)] - 12, 0.32, 0.3); hit(d, o, t, 0.09, 0.09, 5200) }
    if (s % 3 === 2) hit(d, o, t, 0.06, 0.05, 6500)
    if (s === 3 || s === 9) hit(d, o, t, 0.13, 0.12, 1500, 0.7)
    if (s === 2 || s === 8) for (const c of chord.slice(1)) piano(d, o, t, c + 12, 0.17)
    const tune = pick([[72, 0, 0, 75, 76, 0, 79, 0, 81, 0, 0, 79], [77, 0, 0, 0, 81, 0, 84, 0, 0, 82, 0, 0], [84, 0, 82, 79, 0, 76, 0, 0, 75, 0, 72, 0], [74, 0, 0, 77, 0, 79, 0, 83, 0, 0, 0, 0]], bar)[s]
    if (tune && floor(bar / 8) % 3) piano(d, o, t, tune, 0.32)
  }],
  // A quiet waltz.
  cafe: [0.42, 0.42, (d, o, t, n) => {
    const s = n % 3, bar = floor(n / 3), chord = pick([[48, 64, 67], [45, 60, 64], [41, 60, 65], [43, 59, 65]], bar)
    if (s === 0) piano(d, o, t, chord[0], 0.3); else for (const c of chord.slice(1)) piano(d, o, t, c, 0.13)
    const tune = pick([76, 0, 79, 72, 0, 0, 77, 76, 74, 71, 0, 0, 79, 0, 76, 81, 0, 0, 77, 0, 74, 72, 0, 0], n)
    if (tune) piano(d, o, t, tune, 0.26)
  }],
  // The diner's jukebox: twelve bars, over and over.
  jukebox: [0.165, 0.3, (d, o, t, n) => {
    const s = n % 8, bar = floor(n / 8) % 12, root = [45, 45, 45, 45, 50, 50, 45, 45, 52, 50, 45, 52][bar]
    if (s % 2 === 0) { const a = pick([0, 0, 9, 9], s / 2); tone(d, o, t, root + 7 + (a ? 2 : 0), 0.13, 0.14, 'square', 1500); tone(d, o, t, root, 0.2, 0.15, 'sawtooth', 900) }
    if (s === 0 || s === 5) kick(d, o, t, 0.6)
    if (s === 2 || s === 6) hit(d, o, t, 0.3, 0.12, 1800, 0.8)
    hit(d, o, t, s % 2 ? 0.05 : 0.1, 0.05, 7000)
    const tune = pick([0, 69, 72, 74, 75, 74, 72, 69, 0, 0, 67, 69, 0, 72, 0, 0], n + (bar % 3 ? 0 : 3))
    if (tune && floor(n / 96) % 2) tone(d, o, t, tune + 12, 0.09, 0.15, 'square', 3200)
  }],
  cinema: [0.6, 0.34, (d, o, t, n) => {
    const s = n % 8, chord = pick([[45, 60, 64, 71], [41, 60, 65, 69], [48, 64, 67, 74], [43, 62, 67, 71]], floor(n / 8))
    if (s === 0) for (const c of chord) tone(d, o, t, c, 0.07, 4, 'sawtooth', 700)
    piano(d, o, t, pick(chord, [1, 2, 3, 2, 1, 3, 2, 1][s]) + 12, 0.16)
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
