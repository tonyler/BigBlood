// A device short of memory may take the picture away. Some give it back, some never do. Everything
// on the graphics chip is gone then, so the page starts again, one step plainer than before, and it
// does not go round in circles: after three times within a few minutes it says what is wrong.
const SOON = 4 * 60000, MOST = 3, KEY = 'sunvale-lost'
// The times of the last losses, and whether to start again.
export function tally(was, now) {
  const times = [...(Array.isArray(was) ? was : []).filter(t => Number.isFinite(t) && t <= now && now - t < SOON), now]
  return [times, times.length < MOST]
}
// `plainer` is called when it happened in full view; behind other pages phones take it from anybody.
export function guard(canvas, { plainer, giveUp, reload = () => location.reload(), store = sessionStorage, now = Date.now, seen = () => !document.hidden, wait = setTimeout }) {
  let gone = false, over = false
  const start = () => { if (over) return; over = true; reload() }
  canvas.addEventListener('webglcontextlost', a => {
    a.preventDefault()
    if (gone) return
    gone = true
    if (seen()) plainer()
    let before = null
    try { before = JSON.parse(store.getItem(KEY)) } catch { /* nothing kept */ }
    const [times, again] = tally(before, now())
    try { store.setItem(KEY, JSON.stringify(times)) } catch { /* private windows may refuse */ }
    if (!again && seen()) { over = true; giveUp(); return }
    // Who looks elsewhere gets it back when the page is seen again.
    const look = () => wait(() => { if (seen()) start(); else look() }, 3000)
    look()
  })
  canvas.addEventListener('webglcontextrestored', () => { if (seen()) start() })
}
