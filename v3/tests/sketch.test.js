import test from 'node:test'
import assert from 'node:assert/strict'
import { SAMPLES } from '../src/world/samples.js'
import { sketch } from '../src/sketch.js'

test('every example has a small picture, whole and in its own colours', () => {
  const had = globalThis.document
  globalThis.document = { createElement: () => { const c = { getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: i => { c.data = i.data } }) }; return c } }
  for (const { title, list, size } of SAMPLES) {
    const { width: w, height: h, data } = sketch(list, size, 84, 56), seen = (x, y) => data[(y * w + x) * 4 + 3] === 255, paints = new Set(); let n = 0
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (seen(x, y)) { n++; const i = (y * w + x) * 4; paints.add(data[i] >> 5 << 6 | data[i + 1] >> 5 << 3 | data[i + 2] >> 5); assert(x && y && x < w - 1 && y < h - 1, `${title} is cut at ${x}, ${y}`) }
    assert(n > w * h * 0.15 && n < w * h * 0.85, `${title} fills ${(n / w / h).toFixed(2)} of it`); assert(paints.size > 8, `${title} has ${paints.size} colours`)
  }
  globalThis.document = had
})
