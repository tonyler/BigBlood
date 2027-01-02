import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { CHOICES, LOGO, SPECIAL, opens, special, surprise, tidy, without } from '../src/character/looks.js'
import { bears, dress } from '../src/character/wardrobe.js'
import { Body } from '../src/character/moves.js'
import { BONES } from '../src/character/huahua.js'
import { STYLE } from '../src/game/shelf.js'

const words = Object.keys(SPECIAL), of = word => ({ [SPECIAL[word][0]]: word })
// The switch is only held for the length of a test.
const opened = f => () => { opens(); try { f() } finally { if (!STYLE) opens(false) } }

test('while the switch is off no look knows a special piece, and the shop has none', { skip: !!STYLE }, () => {
  for (const word of words) { const [key] = SPECIAL[word]; assert.ok(!(word in CHOICES[key].options)); assert.equal(tidy(of(word))[key], 'none') }
  const before = JSON.stringify(CHOICES); opens(); assert.notEqual(JSON.stringify(CHOICES), before); opens(false); assert.equal(JSON.stringify(CHOICES), before)
})
test('the number of a special piece is its place in the list, so the list only grows at its end', () => {
  assert.deepEqual(words.slice(0, 6), ['astronaut', 'pilot', 'medal', 'parade', 'royal', 'dragon'])
  for (const [key, name] of Object.values(SPECIAL)) { assert.equal(LOGO[key], 'none'); assert.ok(name.length < 16) }
})
test('what one does not own is taken off, and nothing else', opened(() => {
  const all = tidy({ coat: 'mint', hat: 'pilot', neck: 'medal', top: 'tee', back: 'dragon', backColour: 'leaf' })
  assert.deepEqual(special(all), ['pilot', 'medal', 'dragon'])
  assert.deepEqual(without(all, word => word === 'medal'), { ...all, hat: 'none', back: 'none' })
  assert.deepEqual(special(without(all)), [])
  const free = tidy({ hat: 'cap', back: 'wings' }); assert.equal(without(free), free, 'a free look is left as it is'); assert.deepEqual(special(null), [])
  for (let i = 0; i < 200; i++) assert.deepEqual(special(surprise()), [], 'nobody is surprised with something to buy')
}))
test('every special piece can be drawn, moves with the dog and stays near it', opened(() => {
  const bare = dress(tidy({})).position.length
  for (const word of words) for (const more of [{}, { top: 'vest', weight: 1 }, { top: 'jumper', weight: -1 }, { hair: 'long', ears: 'floppy' }]) {
    const d = dress(tidy({ ...more, ...of(word) })), corners = d.position.length / 3, all = [...d.position, ...d.normal, ...d.share]
    assert.ok(all.every(Number.isFinite), word); assert.ok(d.position.length > bare && corners < 65536, word)
    assert.ok(d.index.every(i => i < corners) && d.bones.every(b => b < BONES.length), word)
    assert.ok(d.position.every(v => Math.abs(v) < 1.35), word + ' sticks out')
  }
  // Under a helmet no hair is seen: it would come out through it.
  for (const hat of ['astronaut', 'pilot']) assert.equal(dress(tidy({ hat, hair: 'mohawk' })).index.length, dress(tidy({ hat })).index.length)
}))
test('a medal hangs over thick clothes, and is as round on a round dog as on a slim one', opened(() => {
  const size = weight => {
    const look = tidy({ neck: 'medal', weight }), d = dress(look), box = [9, -9, 9, -9]
    for (let i = d.deep.length; i < d.info.length / 4; i++) if (d.info[i * 4] === 12 && d.rest[i * 3 + 1] < 0.51 && d.rest[i * 3 + 2] > 0.13 && d.rest[i * 3 + 1] > 0.38 && Math.abs(d.rest[i * 3]) < 0.06) { const [x, y] = [d.position[i * 3], d.position[i * 3 + 1]]; box[0] = Math.min(box[0], x); box[1] = Math.max(box[1], x); box[2] = Math.min(box[2], y); box[3] = Math.max(box[3], y) }
    return [box[1] - box[0], box[3] - box[2]]
  }
  const [slim, round] = [size(-1), size(1)]; slim.forEach((v, i) => assert.ok(Math.abs(v - round[i]) < 1e-4 && v > 0.05, `${slim} ${round}`))
  const ahead = top => { const d = dress(tidy({ neck: 'medal', top })); let most = 0; for (let i = 0; i < d.pieces.length; i++) if (d.pieces[i].startsWith('neck')) most = d.pieces[i]; return most }
  assert.equal(ahead('none'), 'neck:medal'); assert.equal(ahead('vest'), 'neck:medalOver')
}))
test('a cloak and dragon wings swing like the cape and the wings, and never lie in the ground', opened(() => {
  assert.equal(bears(tidy({ back: 'royal' })), 'cape'); assert.equal(bears(tidy({ back: 'dragon' })), 'wings'); assert.equal(bears(tidy({ back: 'satchel' })), 'satchel'); assert.equal(bears(tidy({})), '')
  const p = new Vector3(), sum = new Vector3()
  for (const back of ['royal', 'dragon']) for (const top of ['none', 'hoodie']) for (const weight of [-1, 1]) {
    const look = tidy({ back, top, weight }), d = dress(look)
    for (const doing of [{}, { low: 1 }, { sit: 1, spot: true }, { pace: 4.5, spot: true }, { aloft: true, rise: 4, high: 1, hop: 0.5 }]) {
      const body = new Body(0.3); body.bears = bears(look); body.fit(weight, [0, 0])
      for (let i = 0; i < 70; i++) body.update(1 / 60, doing)
      for (let j = d.deep.length; j < d.rest.length / 3; j += 5) {
        sum.set(0, 0, 0); for (let k = 0; k < 4; k++) if (d.share[j * 4 + k]) sum.addScaledVector(p.fromArray(d.position, j * 3).applyMatrix4(body.matrices[d.bones[j * 4 + k]]), d.share[j * 4 + k])
        assert.ok(sum.y > -0.02 && sum.length() < 2, `${back} is at ${sum.toArray().map(v => v.toFixed(2))} at ${JSON.stringify(doing)}, weight ${weight}`)
      }
    }
  }
}))
test('BUDGET: no special piece is heavier than the skirt always was, near or far', opened(() => {
  const cells = [0.018, 0.045], count = (look, cell) => dress(tidy(look), cell).index.length / 3, bare = cells.map(c => count({}, c)), skirt = cells.map((c, i) => count({ bottom: 'skirt' }, c) - bare[i])
  for (const word of words) cells.forEach((c, i) => { const more = count(of(word), c) - bare[i]; assert.ok(more <= skirt[i], `${word} adds ${more}, a skirt ${skirt[i]}`) })
}))
