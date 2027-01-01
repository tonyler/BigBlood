// The loading screen, for whoever wants to play before the valley stands (first.js): a Huahua, a bar and a word about what is going on.
// Everything is made on the page's own thread, piece by piece; before each piece the browser gets a
// moment to show how far it is. What moves on the card it moves by itself, also while the page works.
const now = () => performance.now(), body = globalThis.document?.body
const card = body?.querySelector('#load'), bar = card?.querySelector('i'), word = card?.querySelector('p')

// A page in the background gets no pictures; the clock goes on there as well.
export const breath = () => new Promise(go => { requestAnimationFrame(() => setTimeout(go)); setTimeout(go, 60) })
export function loading(share, what) {
  if (bar) { bar.style.transform = `translateX(${Math.round(share * 100) - 100}%)`; if (word.textContent !== what) word.textContent = what }
  return breath()
}
// Work that stops now and then and says how far it is: goes on with it, from `a` to `b` on the bar.
export async function piecemeal(work, a, b, what) {
  await loading(a, what)
  for (let rest = now(); ;) {
    const { done, value } = work.next()
    if (done) return value
    if (now() - rest > 30) { await loading(a + (b - a) * value, what); rest = now() }
  }
}
// Takes the card, or the still picture of the title, away once a few pictures came one after the other without a hitch,
// or soon anyway. `drawn` tells how many there are.
export function arrive(drawn, soon = 2500) {
  const start = now()
  let last = start, smooth = 0, seen = 0
  const look = () => {
    const t = now(), n = drawn()
    if (n > seen) { smooth = t - last < 60 ? smooth + 1 : 0; last = t; seen = n }
    if (n >= 2 && (smooth >= 6 || t - start > soon)) { loading(1, 'Welcome'); body.classList.remove('making', 'loading'); return }
    requestAnimationFrame(look)
  }
  look()
}
