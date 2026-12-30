// Presses lists of numbers into less than a tenth of their size and unfolds them again, in a thread of its own, see stowed.js.
const through = (list, how) => new Response(new Blob([list]).stream().pipeThrough(how)).arrayBuffer()
// Neighbours are nearly alike, so what is pressed is how each number differs from the one before: from the last
// corner's in places and ways, whose bytes then lie apart by their weight, and from the last number in the order of
// the corners. Nothing gets lost, it is counted in whole bits. Of eighteen million bytes that leaves six.
const APART = { position: 3, normal: 3, index: 1 }
const bits = list => new [, Uint8Array, Uint16Array, , Uint32Array][list.BYTES_PER_ELEMENT](list.buffer, list.byteOffset, list.length)
const differ = (list, w) => {
  const from = bits(list), to = from.slice()
  for (let i = w; i < to.length; i++) to[i] = from[i] - from[i - w]
  const bytes = new Uint8Array(to.buffer)
  if (w === 1) return bytes
  const out = new Uint8Array(bytes.length), wide = w * list.BYTES_PER_ELEMENT
  for (let b = 0, n = 0; b < wide; b++) for (let i = b; i < bytes.length; i += wide) out[n++] = bytes[i]
  return out
}
const same = (bytes, type, w) => {
  let whole = bytes
  if (w > 1) {
    whole = new Uint8Array(bytes.length)
    for (let b = 0, n = 0, wide = w * type.BYTES_PER_ELEMENT; b < wide; b++) for (let i = b; i < whole.length; i += wide) whole[i] = bytes[n++]
  }
  const list = new type(whole.buffer), to = bits(list)
  for (let i = w; i < to.length; i++) to[i] += to[i - w]
  return list
}
export const press = async lists => Object.fromEntries(await Promise.all(Object.entries(lists).map(async ([k, list]) => [k, [list.constructor.name, new Uint8Array(await through(APART[k] ? differ(list, APART[k]) : list, new CompressionStream('deflate-raw')))]])))
export const unfold = async lists => Object.fromEntries(await Promise.all(Object.entries(lists).map(async ([k, [type, list]]) => { const out = await through(list, new DecompressionStream('deflate-raw')); return [k, APART[k] ? same(new Uint8Array(out), globalThis[type], APART[k]) : new globalThis[type](out)] })))

// One after the other: what somebody waits for goes before what is only put away.
if (typeof WorkerGlobalScope === 'function' && self instanceof WorkerGlobalScope) {
  const soon = [], later = []
  let busy = false
  const go = async () => {
    if (busy) return
    busy = true
    for (let job; job = soon.shift() ?? later.shift();) {
      const [n, open, lists] = job, out = await (open ? unfold : press)(lists)
      job.length = 0
      postMessage([n, out], Object.values(out).map(l => (open ? l : l[1]).buffer))
    }
    busy = false
  }
  postMessage([0])
  onmessage = ({ data }) => { (data[1] ? soon : later).push(data); go() }
}
