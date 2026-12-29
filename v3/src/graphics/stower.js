// Presses lists of numbers into a quarter of their size and unfolds them again, in a thread of its own, see stowed.js.
const through = (list, how) => new Response(new Blob([list]).stream().pipeThrough(how)).arrayBuffer()
export const press = async lists => Object.fromEntries(await Promise.all(Object.entries(lists).map(async ([k, list]) => [k, [list.constructor.name, new Uint8Array(await through(list, new CompressionStream('deflate-raw')))]])))
export const unfold = async lists => Object.fromEntries(await Promise.all(Object.entries(lists).map(async ([k, [type, list]]) => [k, new globalThis[type](await through(list, new DecompressionStream('deflate-raw')))])))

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
