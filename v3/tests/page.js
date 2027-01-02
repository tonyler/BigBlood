// As much of a page as the sheets of the game need, for tests without a browser: things in things, words, buttons and fields.
// It has no looks and no sizes; for those there is check/.
const fits = (e, one) => { const m = /^([a-z][a-z0-9]*)?(#[\w-]+)?((?:\.[\w-]+)*)((?:\[[^\]]+\])*)$/.exec(one); return !!m && (!m[1] || e.tag === m[1]) && (!m[2] || e.id === m[2].slice(1)) && m[3].split('.').filter(Boolean).every(c => e.className.split(' ').includes(c)) && [...m[4].matchAll(/\[([\w-]+)=([^\]]+)\]/g)].every(([, k, v]) => e.getAttribute(k) === v) }
class Thing {
  constructor(tag) { Object.assign(this, { tag, kids: [], dataset: {}, marks: {}, className: '', classList: { toggle() {} }, id: '', value: '', disabled: false, parent: null, scrollTop: 0, selectionStart: 0, selectionEnd: 0 }) }
  get textContent() { return this.kids.map(k => typeof k === 'string' ? k : k.textContent).join('') }
  set textContent(t) { this.replaceChildren(...t === '' ? [] : [String(t)]) }
  set innerHTML(t) { this.replaceChildren() }
  get childElementCount() { return this.kids.filter(k => k.tag).length }
  get lastChild() { return this.kids.at(-1) ?? null }
  get isConnected() { return this === document.body || !!this.parent?.isConnected }
  append(...all) { for (const k of all) { if (k.tag) { k.remove(); k.parent = this } this.kids.push(k) } }
  insertBefore(k, before) { k.remove(); k.parent = this; const i = this.kids.indexOf(before); if (i < 0) throw Error('not in here'); this.kids.splice(i, 0, k); return k }
  replaceChildren(...all) { for (const k of this.kids) if (k.tag) k.parent = null; this.kids = []; this.append(...all) }
  replaceWith(k) { this.parent.insertBefore(k, this); this.remove() }
  // What leaves the page is no longer where one writes.
  remove() { if (this.parent) { this.parent.kids.splice(this.parent.kids.indexOf(this), 1); this.parent = null } }
  setAttribute(k, v) { this.marks[k] = String(v) }
  getAttribute(k) { return this.marks[k] ?? null }
  contains(e) { for (; e; e = e.parent) if (e === this) return true; return false }
  matches(q) { const way = q.split(' '); if (!fits(this, way.pop())) return false; for (let e = this.parent; e && way.length; e = e.parent) if (fits(e, way.at(-1))) way.pop(); return !way.length }
  querySelectorAll(q) { const all = [], goes = e => { for (const k of e.kids) if (k.tag) { if (k.matches(q)) all.push(k); goes(k) } }; goes(this); return all }
  querySelector(q) { return this.querySelectorAll(q)[0] ?? null }
  focus() { document.at = this } blur() { document.at = null } scrollIntoView() {} setSelectionRange(a, b) { this.selectionStart = a; this.selectionEnd = b }
}
export const document = { at: null, get activeElement() { return this.at?.isConnected ? this.at : this.body }, createElement: tag => new Thing(tag), body: new Thing('body'), head: new Thing('head') }
// Hands the tests a page: `document`, a place for what is kept, and where wallets make themselves known.
export function opens({ origin = 'http://localhost:8080' } = {}) {
  const kept = new Map(), window = new EventTarget()
  Object.assign(globalThis, { document, window, location: { origin, pathname: '/' }, matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, localStorage: { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: k => kept.delete(k) } })
  return { kept, window }
}
