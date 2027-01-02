import test from 'node:test'
import assert from 'node:assert/strict'
import { CHOICES, LOGO, POTS, TABS, colours, surprise, tidy } from '../src/character/looks.js'
import { FLOWERY, NORDIC, dress, shapeless } from '../src/character/wardrobe.js'
import { Discs, Dog, short } from '../src/graphics/dogs.js'
import { BONES } from '../src/character/huahua.js'
import { Body, Doing, MOVES } from '../src/character/moves.js'
import { Scene, Vector3 } from 'three'
import { Watch, room } from '../src/game/watch.js'
import { ground } from '../src/world/terrain.js'
import { village } from '../src/world/village.js'
import { Blocks } from '../src/world/blocks.js'
import { Walker } from '../src/game/walker.js'

const fine = list => list.every(Number.isFinite)
const wear = change => dress(tidy({ ...LOGO, ...change }))

test('a look is always complete, whatever was saved', () => {
  assert.deepEqual(tidy(null), LOGO)
  assert.deepEqual(tidy({ coat: 'constructor', hat: 7, weight: 'x', extra: 1 }), LOGO)
  assert.equal(tidy({ weight: 9 }).weight, 1)
  assert.equal(tidy({ hat: 'cap' }).hat, 'cap')
  for (let i = 0; i < 40; i++) { const look = surprise(); assert.deepEqual(tidy(look), look) }
  assert.deepEqual(TABS, ['Colour', 'Hair', 'Face', 'Clothes', 'Weight'])
})

test('every colour of every part paints', () => {
  for (const [key, choice] of Object.entries(CHOICES)) for (const word of Object.keys(choice.colours ?? {})) {
    const { lit, dim } = colours(tidy({ [key]: word }))
    assert.equal(lit.length, POTS.length); assert.equal(dim.length, POTS.length)
    assert.ok([...lit, ...dim].every(c => c.length === 3 && fine(c)), key + ' ' + word)
  }
})

test('every hair, face, hat and piece of clothing can be drawn and moves with the dog', () => {
  // The rest is paint on the face and needs no shape.
  assert.deepEqual(shapeless.filter(s => !/^(eyes|mouth):/.test(s)), [])
  const bare = wear({}).position.length
  for (const [key, choice] of Object.entries(CHOICES)) for (const word of Object.keys(choice.options ?? {})) {
    const d = wear({ [key]: word }), what = key + ' ' + word
    assert.ok(fine(d.position) && fine(d.normal) && fine(d.share), what)
    const corners = d.position.length / 3
    assert.ok(d.index.every(i => i < corners) && d.bones.every(b => b < BONES.length), what)
    assert.ok(corners < 60000, what + ' is too heavy')
    // No corner is somewhere in the valley.
    assert.ok(d.position.every(v => Math.abs(v) < 1.45), what + ' sticks out')
    if (['hair', 'brows', 'beard', 'hat', 'glasses', 'neck', 'top', 'bottom', 'shoes', 'back'].includes(key) && word !== 'none') assert.ok(d.position.length > bare, what + ' adds nothing')
  }
})

test('every move keeps the dog in one piece at every weight', () => {
  for (const weight of [-1, 0, 1]) for (const [name, [label, doing]] of Object.entries(MOVES)) {
    const body = new Body()
    body.fit(weight, [0, 0])
    assert.ok(label)
    for (let i = 0; i < 90; i++) body.update(0.033, { ...doing, gaze: [0.5, -0.5] })
    for (const m of body.matrices) assert.ok(fine(m.elements ?? [...m]), name)
  }
  assert.ok(new Doing())
})

test('clothes stay over the skin and off the ground in every move', () => {
  const p = new Vector3(), sum = new Vector3()
  const moved = (d, i, m) => {
    sum.set(0, 0, 0)
    for (let k = 0; k < 4; k++) if (d.share[i * 4 + k]) sum.addScaledVector(p.fromArray(d.position, i * 3).applyMatrix4(m[d.bones[i * 4 + k]]), d.share[i * 4 + k])
    return sum.clone()
  }
  const poses = [{}, { low: 1 }, { pace: 4.5, spot: true }, { sit: 1, spot: true }, { aloft: true, rise: -4, high: 1, hop: 0.5 }]
  for (const weight of [-1, 0, 1]) for (const [top, bottom] of [['tee', 'shorts'], ['hoodie', 'trousers'], ['vest', 'skirt']]) {
    const d = wear({ top, bottom, weight, neck: 'none', shoes: 'none', hat: 'none' }), skin = d.deep.length, used = new Set(d.index), pairs = []
    // What is left of the covered skin, each with the nearest corner of cloth over it.
    for (let i = 0; i < skin; i += 5) if (used.has(i) && d.deep[i] > 0.5) {
      let best = 9, over = 0
      for (let j = skin; j < d.rest.length / 3; j++) { const far = Math.hypot(d.rest[j * 3] - d.rest[i * 3], d.rest[j * 3 + 1] - d.rest[i * 3 + 1], d.rest[j * 3 + 2] - d.rest[i * 3 + 2]); if (far < best) { best = far; over = j } }
      // The crease under the arm folds: no cloth can follow it there, and none of it is seen.
      const crease = Math.abs(d.rest[i * 3]) > 0.1 && d.rest[i * 3 + 1] > 0.4 && d.rest[i * 3 + 1] < 0.49
      // Between the legs the two sides go two ways: compare within one side.
      if (best < 0.03 && !crease && d.rest[i * 3] * d.rest[over * 3] > 0) pairs.push([i, over])
    }
    assert.ok(pairs.length > 20 || top === 'vest', top + ' covers nothing')
    for (const doing of poses) {
      const body = new Body(0.3); body.fit(weight, [0, 0])
      for (let i = 0; i < 60; i++) body.update(1 / 60, doing)
      for (const [i, j] of pairs) { const far = moved(d, i, body.matrices).distanceTo(moved(d, j, body.matrices)); const near = Math.hypot(...[0, 1, 2].map(k => d.position[i * 3 + k] - d.position[j * 3 + k])); assert.ok(far - near < 0.045, `${top} leaves the skin by ${far.toFixed(3)} at ${JSON.stringify(doing)}, weight ${weight}, ${[0, 1, 2].map(k => d.rest[i * 3 + k].toFixed(3))} under ${[0, 1, 2].map(k => d.rest[j * 3 + k].toFixed(3))}`) }
      if (bottom === 'skirt' && !doing.aloft) for (let j = skin; j < d.rest.length / 3; j += 3) if (d.bones[j * 4 + 1] >= BONES.findIndex(b => b[0] === 'hemF')) assert.ok(moved(d, j, body.matrices).y > -0.02, 'the skirt is in the ground at ' + JSON.stringify(doing) + ' ' + weight + ' ' + moved(d, j, body.matrices).y)
    }
  }
})

test('the camera behind the dog stays out of walls and the ground', () => {
  const x = -4, z = 2, y = ground(x, z) + 0.9
  assert.equal(room(new Float32Array(), x, y, z, 0, 1, 0, 2), 2)
  assert.ok(room(new Float32Array(), x, y, z, 0, -1, 0, 2) < 0.9)
  assert.ok(room(new Float32Array([x + 1, z, 0, 0, 0.3, y + 5, 0]), x, y, z, 1, 0, 0, 2) < 0.7)
  const walker = { x, z, foot: ground(x, z), eye: ground(x, z) + 0.82, yaw: 0.4, pitch: 0.1, low: 0 }, watch = new Watch(new Float32Array())
  watch.update(walker, 0.1)
  assert.ok(!watch.shown && watch.x === x && watch.eye === walker.eye && watch.yaw === 0.4)
  watch.outside = true
  for (let i = 0; i < 20; i++) watch.update(walker, 0.1)
  assert.ok(watch.shown && Math.hypot(watch.x - x, watch.z - z) > 1 && watch.eye > ground(watch.x, watch.z) + 0.1)
  // Binoculars are for one's own eyes.
  for (let i = 0; i < 20; i++) watch.update(walker, 0.1, true)
  assert.ok(!watch.shown)
  watch.open(walker)
  for (let i = 0; i < 20; i++) watch.update(walker, 0.1)
  assert.ok(watch.shown)
})

test('the eyes ride on a body: they shake in a run, dip on landing and rest otherwise', () => {
  const film = (ticks, { pace = 0, run = 0, calm = false, outside = false, zoom = 1, fall = 0 } = {}) => {
    const watch = new Watch(new Float32Array()), out = []
    const walker = { x: 0, z: 0, foot: ground(0, 0), eye: ground(0, 0) + 0.82, yaw: 0, pitch: 0, low: 0, rise: 0, grounded: true, immersion: 0, climb: null, go: [0, -pace / 60] }
    const paws = { stride: 0, run, sly: 0, zoom }
    watch.outside = outside
    for (let i = 0; i < ticks; i++) {
      paws.stride += pace / 60 / (run ? 1.16 : 0.8)
      walker.grounded = !fall || i > 60; walker.rise = walker.grounded ? 0 : -fall
      watch.update(walker, 1 / 60, zoom > 1); const [eye, x] = [watch.eye, watch.x]
      watch.jolt(walker, paws, 1 / 60, calm)
      if (i > 40) out.push([watch.eye - eye, watch.x - x, watch.roll])
    }
    assert.ok(out.flat().every(Number.isFinite))
    return [0, 1, 2].map(k => Math.max(...out.map(o => o[k])) - Math.min(...out.map(o => o[k])))
  }
  const still = film(300), walk = film(300, { pace: 2.5 }), sprint = film(300, { pace: 4.5, run: 1 }), landing = film(120, { fall: 4.6 })
  assert.ok(still[0] < 0.006 && walk[0] > 0.02 && sprint[0] > 1.6 * walk[0] && sprint[0] < 0.07)
  assert.ok(sprint[1] > 0.02 && sprint[2] > 0.015 && sprint[2] < 0.05)
  assert.ok(landing[0] > 0.04 && landing[0] < 0.13, `dips ${landing[0]}`)
  assert.equal(Math.max(...film(300, { pace: 4.5, run: 1, calm: true })), 0)
  assert.equal(Math.max(...film(300, { pace: 4.5, run: 1, outside: true })), 0)
  assert.ok(film(300, { pace: 2.5, zoom: 6 })[2] < 0.001)
})
test('no pattern of the coat is worked out only at some places, that draws a dotted line there', async () => {
  const text = await (await import('node:fs/promises')).readFile(new URL('../src/graphics/dogs.js', import.meta.url), 'utf8')
  const coat = text.slice(text.indexOf('if(kind==${0})'), text.indexOf('else if(kind==${1})')), asks = [...coat.matchAll(/\bif\(([^)]*)\)/g)].slice(1).map(m => m[1])
  assert.ok(asks.length > 6)
  for (const ask of asks) assert.match(ask, /^(patched|spots|blaze|belly|socks|cheeks==\d|mouth==\d|open>\.02)$/, `'if (${ask})' depends on the place`)
})
test('no piece of clothing is torn off its dog when its numbers are made short, not even where a skirt opens', () => {
  let least = 0
  for (const part of ['top', 'bottom', 'neck', 'hat', 'hair', 'beard', 'shoes', 'glasses', 'back']) for (const name of Object.keys(CHOICES[part].options)) {
    const d = dress({ ...LOGO, [part]: name }, 0.045), { share: [share] } = short(d)
    let off = 0
    for (let i = 0; i < share.length; i++) { off = Math.max(off, Math.abs(share[i] / 32767 - d.share[i])); least = Math.min(least, d.share[i]) }
    assert.ok(off < 0.0001, `${part} ${name}: ${off}`)
  }
  assert.ok(least < -0.1, 'no skirt opens any more, so this says nothing about one')
})
test('BUDGET: the short numbers of a body say the same as the long ones, in two thirds of the room', () => {
  const d = dress(LOGO, 0.018), s = short(d), n = d.position.length / 3
  let off = 0, bent = 0
  for (let i = 0; i < n * 4; i++) off = Math.max(off, Math.abs(s.info[0][i] / (i % 4 < 2 ? 1024 : 2048) - d.info[i]), Math.abs(s.share[0][i] / 32767 - d.share[i]) * 8)
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) bent = Math.max(bent, Math.abs(s.normal[0][i * 4 + k] / 32767 - d.normal[i * 3 + k]))
  assert.ok(off < 0.0004 && bent < 0.0001, `${off}, ${bent}`)
  for (let i = 0; i < n; i++) assert.equal(s.share[0].slice(i * 4, i * 4 + 4).reduce((a, b) => a + b), 32767, 'a dog far from the middle of the valley would tremble')
  assert.deepEqual([...s.index], [...d.index])
  const bytes = [s.position, s.rest, s.normal, s.info, s.carry, s.share].reduce((b, [l]) => b + l.byteLength, s.index.byteLength), was = Object.entries(d).reduce((b, [k, l]) => b + (['position', 'rest', 'normal', 'info', 'bones', 'share', 'index'].includes(k) ? l.byteLength : 0), 0)
  assert.ok(bytes < was * 0.7, `${bytes} of ${was}`)
})

test('a shape made ahead for a dog nobody then looked at does not lie about', () => {
  const dog = new Dog(new Scene(), { uniforms: {} }), near = 9, some = () => dog.levels.map(l => !!l).join()
  dog.wear(LOGO, '', true)
  const all = d => { for (let i = 0; i < 3; i++) dog.sharpen(d, Infinity) }, looked = g => { for (const a of [...Object.values(g.attributes), g.index]) a.onUploadCallback() }
  all(near * 1.4); assert.equal(some(), 'true,true,true', 'the finest is made before one is there')
  looked(dog.levels[1])
  all(near * 1.9); assert.equal(some(), 'true,true,true', 'a step back changes nothing')
  all(near * 2.4); assert.equal(some(), 'false,true,true', 'whoever walks on leaves nothing behind')
  all(near * 6.5); assert.equal(some(), 'false,true,true', 'what the chip has stays there')
  dog.clear()
})
test('The soft shadows under all Huahuas of a scene are one drawing, of those who are seen', () => {
  const scene = new Scene(), dogs = Array.from({ length: 40 }, () => new Dog(scene, { uniforms: {} })), discs = Discs.of(scene), { mesh, geometry } = discs
  assert.equal(scene.children.filter(m => m === mesh).length, 1)
  assert.equal(scene.children.length, 81, 'a body and its outline each, and one for all shadows')
  assert.equal(mesh.visible, false, 'nobody is there yet')
  dogs.forEach((d, i) => { d.wear({}, '', true); d.stand(i, 2, -i, 0); d.follow(); d.show(i !== 3) })
  discs.fill()
  assert.equal(geometry.instanceCount, 39); assert.equal(mesh.visible, true)
  const { spot, weight } = geometry.attributes
  assert.deepEqual([spot.getX(3), +spot.getY(3).toFixed(3), spot.getZ(3)], [4, 2.012, -4], 'the next one takes the place of who is not seen')
  assert.ok(weight.getX(38) > 0.4)
  for (const d of dogs) d.hide(true)
  discs.fill(); assert.equal(mesh.visible, false)
  for (const d of dogs) d.hide(false)
  discs.fill(); assert.equal(geometry.instanceCount, 39)
})

test('the numbers of a body are short, but there is room in them for every pot and every paint', () => {
  assert.ok(POTS.length <= 32 && Math.max(FLOWERY, NORDIC) < 32)
  const n = POTS.length, d = { ...dress(LOGO, 0.045) }; d.info = d.info.slice()
  for (let i = 0; i < n; i++) { d.info[i * 4] = 31; d.info[i * 4 + 1] = i }
  const { info: [info] } = short(d)
  for (let i = 0; i < n; i++) { assert.equal(info[i * 4] / 1024, 31); assert.equal(info[i * 4 + 1] / 1024, i, POTS[i]) }
})
test('a look from before there were capes is the same look now, and new pieces are off', () => {
  const old = { coat: 'mint', marks: 'spots', hair: 'bun', hat: 'straw', hatColour: 'leaf', top: 'hoodie', shoes: 'boots', weight: 0.4 }, now = tidy(old)
  for (const [key, word] of Object.entries(old)) assert.equal(now[key], word)
  assert.equal(now.back, 'none'); assert.equal(LOGO.back, 'none')
  // And a page that does not know a piece yet leaves it out, and nothing else.
  assert.deepEqual(tidy({ ...old, hat: 'a hat of next year', tail: 'ribbon' }), { ...now, hat: 'none' })
})
test('what is on the back makes room for a pack that is carried, and never lies in the ground', () => {
  const n = look => dress({ ...tidy(look), ...look }, 0.045).position.length, bare = n({})
  for (const back of ['cape', 'satchel', 'wings']) {
    assert.ok(n({ back }) > bare, back); assert.equal(n({ back, pack: 'pack' }), n({ pack: 'pack' }), back + ' and a pack at once')
    // Over thick clothes, too.
    for (const top of ['none', 'hoodie']) for (const weight of [-1, 1]) {
      const d = wear({ back, top, weight }), skin = d.deep.length, p = new Vector3(), sum = new Vector3()
      for (const doing of [{}, { low: 1 }, { sit: 1, spot: true }, { pace: 4.5, spot: true }, { aloft: true, rise: 4, high: 1, hop: 0.5 }]) {
        const body = new Body(0.3); body.bears = back; body.fit(weight, [0, 0])
        for (let i = 0; i < 70; i++) body.update(1 / 60, doing)
        for (let j = skin; j < d.rest.length / 3; j += 5) {
          sum.set(0, 0, 0); for (let k = 0; k < 4; k++) if (d.share[j * 4 + k]) sum.addScaledVector(p.fromArray(d.position, j * 3).applyMatrix4(body.matrices[d.bones[j * 4 + k]]), d.share[j * 4 + k])
          assert.ok(sum.y > -0.02 && sum.length() < 2, `${back} is at ${sum.toArray().map(v => v.toFixed(2))} at ${JSON.stringify(doing)}, weight ${weight}`)
        }
      }
    }
  }
})
test('a chain of daisies lies on the hair, not in it', () => {
  const wide = hair => { const a = wear({ hat: 'daisies', hair }), b = wear({ hair }), list = a.position; let most = 0; for (let i = b.deep.length * 3; i < list.length; i += 3) if (list[i + 1] > 0.9) most = Math.max(most, Math.hypot(list[i], list[i + 2])); return most }
  const bare = wide('none')
  assert.ok(wide('long') > bare && wide('curls') > wide('long') - 0.01)
})
test('BUDGET: a dressed Huahua is no heavier than one could be before there were new pieces', () => {
  // In thousands of triangles, near, in the middle and far. Nothing that one piece adds is more than the skirt always was.
  const cells = [0.018, 0.045], count = (look, cell) => dress(tidy(look), cell).index.length / 3, bare = cells.map(c => count({}, c)), skirt = cells.map((c, i) => count({ bottom: 'skirt' }, c) - bare[i])
  for (const [part, words] of Object.entries({ hat: ['beret', 'daisies', 'wizard'], glasses: ['hearts'], neck: ['bow'], top: ['jumper', 'flowery'], shoes: ['sneakers', 'slippers'], back: ['cape', 'satchel', 'wings'] })) for (const word of words) cells.forEach((c, i) => { const more = count({ [part]: word }, c) - bare[i]; assert.ok(more <= skirt[i], `${word} adds ${more}, a skirt ${skirt[i]}`) })
})
test('before the mirror the dog turns round, and the eye goes near to what is chosen', () => {
  const walker = { x: 0, z: 0, foot: ground(0, 0), eye: ground(0, 0) + 0.82, yaw: 0, pitch: 0, low: 0 }, watch = new Watch(new Float32Array())
  watch.open(walker)
  const film = sight => { for (let i = 0; i < 90; i++) { watch.sees(sight, 1 / 60); watch.update(walker, 1 / 60) } return { x: watch.x, z: watch.z, eye: watch.eye, far: Math.hypot(watch.x - walker.x, watch.z - walker.z), to: Math.cos(watch.swivel - watch.facing) } }
  const front = film([0.3, 0.58]); watch.turns(1); const back = film([0.3, 0.58])
  assert.ok(front.to > 0.99 && back.to < -0.8, 'its back is seen'); assert.ok(Math.hypot(front.x - back.x, front.z - back.z) < 0.01, 'the eye stays in its place')
  watch.turns(0); const hat = film([0.9, 0.88]); assert.ok(hat.to > 0.99 && hat.far < front.far - 0.3 && hat.eye > front.eye + 0.2)
  // Whoever has turned it three times round does not wait for it to turn back three times.
  watch.turn = 6 * Math.PI + 1; watch.turns(0); assert.ok(Math.abs(watch.goal - watch.turn) <= Math.PI)
})
test('wherever one stands before the mirror of Fur & Thread, no curtain and no wall comes between the eye and the dog', () => {
  const town = village(), walls = new Float32Array(0), at = town.uses.find(u => u.does === 'closet').at; walls.blocks = new Blocks(town.solids)
  // The curtain of the cabin: nobody bumps into it, but nobody sees through it.
  walls.blocks.add([at[0] + 0.68, at[2] + 1.72, at[0] + 0.84, at[2] + 2.11, at[1] - 0.12, at[1] + 1.63, 0, 0])
  for (let i = 0; i < 16; i++) for (const far of [0.3, 0.9]) for (const aspect of [1.6, 2.2]) {
    const w = new Walker(walls); w.x = at[0] + far * Math.sin(i * Math.PI / 8); w.z = at[2] + far * Math.cos(i * Math.PI / 8); w.foot = at[1]; w.eye = w.foot + 0.82
    const watch = new Watch(walls); watch.aspect = aspect; watch.open(w)
    for (const [near, aim] of [[0.3, 0.58], [1, 0.84], [0.9, 0.3]]) {
      for (let n = 0; n < 90; n++) { watch.sees([near, aim], 1 / 30); watch.update(w, 1 / 30) }
      const d = [w.x - watch.x, w.foot + aim - watch.eye, w.z - watch.z], l = Math.hypot(...d), where = `${i}, ${far} from the middle, near ${near}`
      assert.ok(l > (2.15 - 0.95 * near) * 0.75, `only ${l.toFixed(2)} away: ${where}`)
      assert.ok(room(walls, watch.x, watch.eye, watch.z, ...d.map(v => v / l), l) > l - 0.01, `something in between: ${where}`)
      const to = Math.atan2(d[0], d[2]); for (let k = -2; k <= 2; k++) assert.ok(room(walls, watch.x, watch.eye, watch.z, Math.sin(to + k * 0.35), 0, Math.cos(to + k * 0.35), 0.31) > 0.3, `something right before the eye, ${k}: ${where}, ${aspect}`)
    }
  }
})
