// The same thing with far fewer triangles, for when it is so small in the picture that nobody can tell:
// corners closer together than `cell` metres which look the same way and are painted alike become one.
// Bevels, thin bars and the like fall flat. `written`: the kinds of paint whose corners stay as they are.
// `bare`: only where things are, not which way they look nor how they are painted. That is enough to throw a shadow.
// Only lists of numbers go in and out, so that it can work in a thread of its own, see planer.js.
export function plain({ position: p, normal: n, tint: t, look: l, index: e }, cell, written = [], bare = false) {
  const { round, abs, imul, max, hypot } = Math, count = p.length / 3, slots = 1 << Math.ceil(Math.log2(count * 2 + 2)), kept = new Set(written)
  const table = new Int32Array(slots).fill(-1), one = new Int32Array(count), two = new Int32Array(count), rough = cell > 0.2 ? 5 : 4, to = new Int32Array(count), first = new Int32Array(count), many = new Int32Array(count)
  const at = new Float32Array(count * 3), way = new Float32Array(count * 3)
  let used = 0
  for (let i = 0; i < count; i++) {
    const a = i * 3, b = i * 4, x = round(p[a] / cell), y = round(p[a + 1] / cell), z = round(p[a + 2] / cell)
    const ax = abs(n[a]), ay = abs(n[a + 1]), az = abs(n[a + 2]), side = ax > ay && ax > az ? n[a] > 0 ? 0 : 1 : ay > az ? n[a + 1] > 0 ? 2 : 3 : n[a + 2] > 0 ? 4 : 5
    // Its paint: the side, the kind and the colour in 16 steps, or 8 for what is far off. Two numbers, for by chance one may be the same.
    const paint = bare ? 0 : (side + 6 * l[b]) * 4096 + ((t[b] >> rough) << 8 | (t[b + 1] >> rough) << 4 | t[b + 2] >> rough) ^ t[b + 3] << 22, own = !bare && kept.has(l[b]) ? i + 1 : 0
    let u = imul(x, 73856093) ^ imul(y, 19349663) ^ imul(z, 83492791) ^ imul(paint, 5915587) ^ imul(own, 1640531527), w = imul(imul(imul(imul(x, 31337) + y, 40503) + z, 65599) + paint, 69069) + own | 0
    let s = (u ^ u >>> 15) & slots - 1
    while (table[s] >= 0 && (one[table[s]] !== u || two[table[s]] !== w)) s = s + 1 & slots - 1
    let c = table[s]
    if (c < 0) { c = table[s] = used++; one[c] = u; two[c] = w; first[c] = i }
    to[i] = c; many[c]++
    for (let k = 0; k < 3; k++) { at[c * 3 + k] += p[a + k]; way[c * 3 + k] += n[a + k] }
  }
  // What has fallen flat is gone, and what now lies twice in the same place is there once.
  const list = [], seen = new Set()
  for (let i = 0; i < e.length; i += 3) {
    let a = to[e[i]], b = to[e[i + 1]], c = to[e[i + 2]]
    if (a === b || b === c || c === a) continue
    while (a > b || a > c) [a, b, c] = [b, c, a]
    if (bare && b > c) [b, c] = [c, b]
    const key = (a * used + b) * used + c
    if (!seen.has(key)) { seen.add(key); list.push(a, b, c) }
  }
  // What throws a shadow lies a little inside the thing, or walls and pipes would stand in their own.
  const sink = bare ? cell * 0.5 / 127 : 0
  const position = new Float32Array(used * 3), normal = new Int8Array(used * 3), tint = new Uint8Array(used * 4), look = new Int16Array(used * 4)
  for (let c = 0; c < used; c++) {
    const i = first[c], long = 127 / max(1e-6, hypot(way[c * 3], way[c * 3 + 1], way[c * 3 + 2]))
    for (let k = 0; k < 3; k++) { position[c * 3 + k] = (at[c * 3 + k] - way[c * 3 + k] * sink) / many[c]; normal[c * 3 + k] = way[c * 3 + k] * long; }
    for (let k = 0; k < 4; k++) { tint[c * 4 + k] = t[i * 4 + k]; look[c * 4 + k] = l[i * 4 + k] }
  }
  return { position, normal, tint, look, index: used < 65536 ? Uint16Array.from(list) : Uint32Array.from(list) }
}
