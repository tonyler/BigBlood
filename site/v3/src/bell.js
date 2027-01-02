// Rings when something is ready that took a while, such as a building by Claude (studio.js): in the game, on the tab, and
// outside the game for whoever asked for that. Meanwhile it keeps the screen from going dark, which would stop the work.
// A phone only lets a service worker write outside of the page: bellboy.js, which does nothing else.
const boy = new URL('./bellboy.js', import.meta.url)
// Whoever leaves the page meanwhile is asked once more.
const stay = a => a.preventDefault()
export class Bell {
  // `tells(text)` says it in the game.
  constructor(tells, at = globalThis) {
    this.tells = tells; this.at = at; this.holds = false; this.lock = null; this.late = null; this.name = ''
    at.document.addEventListener('visibilitychange', () => { if (!at.document.hidden) this.back() })
  }
  // Has nobody said yes or no yet? Then it is worth a button.
  get asks() { return this.can && this.at.Notification.permission === 'default' }
  get can() { return !!this.at.Notification && !!this.at.navigator.serviceWorker }
  async ask() { try { await this.at.Notification.requestPermission(); await this.calls() } catch { /* then in the game only */ } }
  // The boy, as soon as he is there.
  async calls() {
    if (!this.can || this.at.Notification.permission !== 'granted') return null
    const r = await this.at.navigator.serviceWorker.register(boy), w = r.active ?? r.waiting ?? r.installing
    if (w.state !== 'activated') await new Promise((ok, no) => { w.onstatechange = () => { if (w.state === 'activated') ok(); else if (w.state === 'redundant') no(Error('gone')) } })
    return r
  }
  // While something is being made the screen stays on. A page that was hidden has to ask for that again.
  async wakes() {
    this.holds = true; this.at.addEventListener('beforeunload', stay)
    try {
      const lock = await this.at.navigator.wakeLock?.request('screen')
      if (!this.holds || this.lock && !this.lock.released) lock?.release(); else this.lock = lock ?? null
    } catch { /* an empty battery may say no */ }
  }
  rests() { this.holds = false; this.at.removeEventListener('beforeunload', stay); this.lock?.release().catch(() => {}); this.lock = null }
  async rings(text) {
    const { document } = this.at
    if (!document.hidden) { this.tells(text); return }
    if (!this.late) this.name = document.title
    this.late = text; document.title = `● ${text}`
    try { await (await this.calls())?.showNotification('Sunvale', { body: text, tag: 'sunvale-ready' }) } catch { /* it is said on the way back */ }
  }
  back() {
    if (this.holds) this.wakes()
    if (this.late) { const text = this.late; this.late = null; this.at.document.title = this.name; this.tells(text) }
  }
}
