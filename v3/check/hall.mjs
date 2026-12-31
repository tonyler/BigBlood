// node check/hall.mjs: a talk in the Town Howl between real pages of Chrome. As in voices.mjs a referee runs here, on
// this computer only. The pages hold the line, the microphone and the hall
// with its real sound (howl.js, audio/hall.js); the dogs are put on their chairs by the referee itself.
// CHROME=path of the browser, PORT=8160.
import { mics } from './mics.mjs'

const PAGE = `<!doctype html><meta charset=utf-8><title>hall</title><script type=importmap>{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script><script type=module>
import { Wire } from '/src/wire.js'
import { Mic } from '/src/net.js'
import { Howl } from '/src/howl.js'
import { mute } from '/src/audio/sound.js'
const Real = RTCPeerConnection, lines = window.lines = []
window.RTCPeerConnection = class extends Real { constructor(...a) { super(...a); lines.push(this) } }
const mic = new Mic(), walker = { x: 0, z: 0, foot: 0, ride: null }, friends = [], got = {}
const company = { boss: true, mic, walker, friends, spots: { seats: [], taken: () => false }, get: id => friends.find(f => f.id === id) }
const on = new Proxy({ speaks(id, bytes) { got[id] = (got[id] ?? 0) + 1; hall.packet(id, bytes) }, stage: m => hall.hears(m) }, { get: (o, k) => o[k] ?? (() => {}) })
const wire = company.net = new Wire(on, { at: 'ws://' + location.host + '/valley/0' }), hall = new Howl(company)
Object.assign(window, { wire, hall, mic, got, mute })
// This dog is there, with these others.
window.sits = (at, chair, others) => { Object.assign(walker, at, { ride: chair && { chair } }); friends.length = 0; for (const o of others) friends.push({ here: true, muted: false, ...o }) }
// Instead of a microphone a whistle, three tenths of a second in every one: what Chrome beeps comes too seldom to be timed.
navigator.mediaDevices.getUserMedia = async () => {
  const ctx = new AudioContext(), tone = ctx.createOscillator(), gain = ctx.createGain(), to = ctx.createMediaStreamDestination()
  tone.frequency.value = 700; gain.gain.value = 0; tone.connect(gain).connect(to); tone.start()
  for (let t = Math.ceil(ctx.currentTime) + 0.2; t < 200; t++) { gain.gain.setTargetAtTime(0.4, t, 0.005); gain.gain.setTargetAtTime(0, t + 0.3, 0.005) }
  return to.stream
}
window.talk = () => mic.start()
// How loud each of them is right now, and how loud this page's own beep.
const level = m => { const d = new Float32Array(1024); m.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length) }
const heard = id => { const one = hall.box.all.get(id); return one ? level(one.sound.meter) : 0 }
window.loudest = async (id, ms = 1500) => { let most = 0; for (const end = Date.now() + ms; Date.now() < end; await new Promise(r => setTimeout(r, 20))) most = Math.max(most, heard(id)); return most }
// When a beep began, on the clock both pages share: here at the microphone, or there at the loudspeaker.
window.begins = async (id, ms = 6000) => {
  let meter; if (!id) { const ctx = new AudioContext(); meter = ctx.createAnalyser(); meter.fftSize = 1024; ctx.createMediaStreamSource(mic.stream).connect(meter) }
  const all = []; let was = true
  for (const end = Date.now() + ms; Date.now() < end; await new Promise(r => setTimeout(r, 4))) { const is = (id ? heard(id) : level(meter)) > 0.02; if (is && !was) all.push(Date.now()); was = is }
  return all
}
setInterval(() => hall.update(), 50)
wire.open({ name: new URLSearchParams(location.search).get('name'), look: {} })
</script>`
const { place, judge, page, until, must, say, wait, wrong, done } = await mics(PAGE, 100), { stage } = judge
const middle = a => a.toSorted((x, y) => x - y)[a.length >> 1]
try {
  const a = await page('Rex'), b = await page('Ada'), c = await page('Bo'), d = await page('Cy'), all = [a, b, c, d]
  must(await until(() => all.every(p => p.dog())) !== null, 'four pages are in the valley')
  const { seats } = a.dog().spots, above = i => seats.findIndex(s => s.panel === i), below = seats.map((s, i) => i).filter(i => seats[i].panel === undefined && seats[i].at[0] < -33.5 && seats[i].at[0] > -49.5 && Math.abs(seats[i].at[2] - 103.4) < 7)
  // On that chair, for the referee and for all pages; without one: outside by the pond.
  const puts = async (p, i) => {
    const w = p.dog(), [x, y, z] = i === undefined ? [40, null, 85] : seats[i].at, at = { x, z, foot: y ?? w.w.foot }
    Object.assign(w.w, at); Object.assign(w.place, at); w.seat = i === undefined ? null : { i }; stage.moved(w, Date.now()); p.at = at; p.chair = i === undefined ? null : seats[i]
    for (const q of all) if (q.at) await q.run(`sits(${JSON.stringify(q.at)}, ${JSON.stringify(q.chair)}, ${JSON.stringify(all.filter(o => o !== q && o.at).map(o => ({ id: o.dog().id, name: o.name, ...o.at })))}), 1`)
  }
  await puts(a, above(2)); await puts(b, below[0]); await puts(c, below[39]); await puts(d)
  const id = p => p.dog().id, counts = (p, o) => p.run(`got[${JSON.stringify(id(o))}] ?? 0`), loud = (p, o, ms) => p.run(`loudest(${JSON.stringify(id(o))}, ${ms ?? 1500})`), wants = (p, deed, o) => p.run(`hall.wants('${deed}', ${o ? JSON.stringify(id(o)) : 'undefined'}), 1`)
  must(await until(() => a.run('hall.hosts')) !== null, 'the first on the stage is the host')
  await wait(600); must(await counts(b, a) === 0, 'no microphone on: nothing is sent')

  must(await a.run('talk()'), 'the host turns the microphone on')
  const first = await until(async () => await b.run(`hall.loud(${JSON.stringify(id(a))})`)); must(first !== null, `the first row hears the host after ${first} ms`)
  const [near, far] = await Promise.all([loud(b, a), loud(c, a)])
  must(near > 0.05 && Math.abs(near / far - 1) < 0.25, `the first row and the last hear the host equally loud: ${near.toFixed(3)} and ${far.toFixed(3)}`)
  must(await counts(d, a) === 0, 'outside not a single packet arrives')
  const [said, came] = await Promise.all([a.run('begins()'), b.run(`begins(${JSON.stringify(id(a))})`)])
  const late = said.map(t => came.find(u => u >= t) - t).filter(ms => ms < 900)
  must(late.length >= 3 && came.length >= said.length - 1 && middle(late) < 400, `${said.length} beeps said, ${came.length} heard, each ${middle(late)} ms later (at most ${Math.max(...late)})`)

  await b.run('talk()'); await wait(800); must(await counts(c, b) === 0, 'a microphone in the first row without the right to speak: nothing')
  await wants(b, 'hand'); must(await until(() => a.run('hall.now.hands.length === 1')) !== null, 'the host sees the raised paw')
  await wants(a, 'give', b); must(await until(() => loud(c, b, 400).then(l => l > 0.05)) !== null && await loud(a, b) > 0.05, 'with the word, the last row and the host hear the question')
  must(await loud(c, a) > 0.05, 'and the host at the same time')

  await c.run('mute(true), 1'); must(await loud(c, a) > 0.05, 'a muted game goes on hearing the talk')
  await a.run('mute(true), 1'); await wait(300); must(await loud(b, a) > 0.05, 'and a host with a muted game goes on being heard')

  await wants(a, 'take', b); await wait(500); const had = await counts(c, b); await wait(800); must(await counts(c, b) === had && await until(() => c.run(`!hall.box.all.has(${JSON.stringify(id(b))})`)) !== null, 'the word is over: silence')
  await puts(c); await wait(400); const out = await counts(c, a); await wait(800); must(await counts(c, a) === out && await c.run('hall.box.all.size === 0 || !hall.inside'), 'who goes out hears nothing more')
  await a.run('mic.toggle(false), 1'); await wait(500); const off = await counts(b, a); await wait(800); must(await counts(b, a) === off, 'the microphone off: nothing is sent')
  await a.run('mic.toggle(true), 1'); must(await until(() => loud(b, a, 300).then(l => l > 0.05)) !== null, 'and on again: heard again')
  must((await Promise.all(all.map(p => p.run('lines.length')))).every(n => n === 0), 'no page was ever joined to another one directly')
  must(all.every(p => p.dog()?.name), 'nobody was sent away')
  for (const p of judge.notes) say('refused', JSON.stringify(p))
  await place.close()
} catch (e) { wrong.push(e.message); say('FAILED', e.stack) }
await done()
