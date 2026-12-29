// Has mapper.js draw the map. Where there are no such threads it is drawn here and now.
import { chart } from './plan.js'
export const mapped = shade => new Promise(done => {
  const here = () => done(chart(shade))
  if (typeof document !== 'object' || typeof Worker !== 'function') return here()
  try {
    const worker = new Worker(new URL('./mapper.js', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => { done(data); worker.terminate() }
    worker.onerror = () => { worker.terminate(); here() }
    worker.postMessage(shade)
  } catch { here() }
})
