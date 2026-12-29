// What the library behind net.js takes for granted and phones before 2024 lack (iPhones before iOS 17.4,
// Chrome before 119): without these they would play alone without knowing why. See tests/older.test.js.
Promise.withResolvers ??= function () { let resolve, reject; const promise = new this((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }
AbortSignal.any ??= signals => {
  const all = new AbortController(), list = [...signals], over = list.find(s => s.aborted)
  if (over) all.abort(over.reason)
  else for (const s of list) s.addEventListener('abort', () => all.abort(s.reason), { once: true, signal: all.signal })
  return all.signal
}
for (const [name, how] of [['toSorted', function (f) { return [...this].sort(f) }], ['toReversed', function () { return [...this].reverse() }]]) {
  if (!Array.prototype[name]) Object.defineProperty(Array.prototype, name, { value: how, writable: true, configurable: true })
}
