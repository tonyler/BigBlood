// Paints the signs in a thread of its own, for that is nearly a second of work: the sheet with all of them while
// the valley is made, those of the mini games, and whatever one comes close to once more, large (closer.js).
import { lettering } from './letters.js'
import { draw, finer } from './signs.js'

if (typeof WorkerGlobalScope === 'function' && self instanceof WorkerGlobalScope) {
  // Letters first: nothing is written before they are there, or have been waited for.
  const ready = lettering(), make = (w, h) => new OffscreenCanvas(w, h)
  onmessage = async ({ data: [n, signs, how] }) => {
    await ready
    const all = (how.levels ? finer(signs, how, make) : [draw(signs, how.used, make(1, 1))]).map(c => c.transferToImageBitmap())
    postMessage([n, all], all)
  }
}

export class Signwriter {
  constructor() {
    this.asked = new Map(); this.count = 0; this.worker = null
    if (typeof document !== 'object' || typeof Worker !== 'function' || typeof OffscreenCanvas !== 'function') return
    try {
      const worker = this.worker = new Worker(new URL('./signwriter.js', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data: [n, all] }) => { const done = this.asked.get(n); this.asked.delete(n); if (done) done(all); else for (const one of all) one.close() }
      worker.onerror = () => this.lost()
    } catch { this.worker = null }
  }
  // Where it cannot work, whoever waits hears so at once.
  lost() { this.worker?.terminate(); this.worker = null; const all = [...this.asked.values()]; this.asked.clear(); for (const done of all) done(null) }
  ask(signs, how, patience) {
    if (!this.worker) return Promise.resolve(null)
    return new Promise(done => {
      const n = ++this.count
      this.asked.set(n, done); this.worker.postMessage([n, signs, how])
      if (patience) setTimeout(() => { if (this.asked.delete(n)) done(null) }, patience)
    })
  }
  // One sheet with all these signs; without the thread the page paints it.
  async sheet(signs, used, patience = 15000) {
    const [there] = await this.ask(signs.map(({ kit, at, spot, way, ...s }) => s), { used }, patience) ?? []
    if (there) return there
    await this.letter()
    return draw(signs, used)
  }
  // The page has no case of letters of its own unless it paints signs itself.
  letter() { return this.letters ??= lettering() }
  // One sign, large, in all its sizes; null when it cannot be had.
  near(sign, how) { return this.ask(sign, how) }
}
