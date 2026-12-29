// Carves the caves in a thread of its own, see world/carve.js: it is seconds of work, and nobody should
// feel them. The thread ends when it is through, and with it goes all it needed.
import { hew } from '../world/carve.js'
import { maps } from '../world/under.js'

const listsOf = one => Object.values(one ?? {}).flatMap(l => l?.buffer ?? (l?.position ? Object.values(l).map(m => m.buffer) : []))
if (typeof WorkerGlobalScope === 'function' && self instanceof WorkerGlobalScope) {
  const eye = { x: 0, z: 0 }
  let going = false
  // Now and then it listens whether whoever looks has gone somewhere else.
  const rest = () => new Promise(r => setTimeout(r)), go = async lamps => {
    let since = performance.now()
    for (const one of hew(lamps, eye)) {
      if (one) { const [what, how] = one; postMessage([what, what === 'dug' ? maps() : how], what === 'rock' || what === 'day' ? listsOf(how) : what === 'light' ? [how.buffer] : []) }
      if (performance.now() - since > 25) { await rest(); since = performance.now() }
    }
    postMessage(['end']); close()
  }
  onmessage = ({ data: [lamps, x, z] }) => { eye.x = x; eye.z = z; if (!going) { going = true; go(lamps) } }
}
// Null where there are no threads; `lost` if this one breaks: then the caller carves by itself.
export function carver(lamps, eye, take, lost) {
  if (typeof document !== 'object' || typeof Worker !== 'function') return null
  let x = eye.x, z = eye.z
  try {
    const worker = new Worker(new URL('./carver.js', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => take(data)
    worker.onerror = () => { worker.terminate(); lost() }
    worker.postMessage([lamps, x, z])
    return { see(eye) { if (Math.hypot(eye.x - x, eye.z - z) > 30) { x = eye.x; z = eye.z; worker.postMessage([null, x, z]) } } }
  } catch { return null }
}
