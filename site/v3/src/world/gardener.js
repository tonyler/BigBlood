// Hands the planting of squares to grower.js. Where there are no such threads, the caller plants by itself.
import { flora } from './flora.js'
let worker = null
const asked = new Set()
try {
  if (typeof document === 'object' && typeof Worker === 'function') {
    worker = new Worker(new URL('./grower.js', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data: [i, j, one] }) => { asked.delete(i * 4096 + j); if (!flora.has(i, j)) flora.put(i, j, one) }
    worker.onerror = () => { worker = null }
  }
} catch { worker = null }
// Whether somebody else plants this square. A few at a time, so that the nearest ones always come next.
export function ask(i, j) {
  if (!worker) return false
  const key = i * 4096 + j
  if (asked.size < 3 && !asked.has(key)) { asked.add(key); worker.postMessage([i, j]) }
  return true
}
