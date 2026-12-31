import { lays, whole } from './masonry.js'

// Lays what players have built in a thread of its own (layer.js), so that a house going up next door never stutters.
// The thread starts with the first plot somebody has built on. Where there are none, the page lays by itself.
let worker = null, broken = typeof document !== 'object' || typeof Worker !== 'function', count = 0
const asked = new Map()
function start() {
  try {
    worker = new Worker(new URL('./layer.js', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data: [n, made, why] }) => { const [yes, no] = asked.get(n); asked.delete(n); made ? yes(whole(made)) : no(Error(why)) }
    worker.onerror = () => { worker = null; broken = true; for (const [yes, , id, works] of asked.values()) yes(lays(id, works).then(whole)); asked.clear() }
  } catch { broken = true }
}
export function mason(id, works) {
  if (!worker && !broken) start()
  if (!worker) return lays(id, works).then(whole)
  return new Promise((yes, no) => { asked.set(++count, [yes, no, id, works]); worker.postMessage([count, id, works]) })
}
