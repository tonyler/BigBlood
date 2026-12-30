// Some of the dots that differ with and without hiding are the graphics chip's own mistakes: a far face
// seen exactly from its edge gets a wrong depth and shines, one dot small, through the wall before it.
// Without hiding that dot is wrong, with hiding it is right. So whoever finds a dot that differs asks
// here, by plain geometry and without the chip: can a straight line from the eye through that dot, or
// the dots beside it, reach a box that was left out before it meets a face that hides? Every doubt says yes.
//
// `line(x, y)`: which way the eye looks through this point of the picture, in dots. `veils`: the lists of
// faces that hide, see src/graphics/cover.js. `boxes`: low and high corner of all that was left out.
export function open(x, y, eye, line, veils, boxes) {
  const [ex, ey, ez] = eye, FACE = 15, step = 0.125, wide = 1.5
  const reach = (d, b) => {
    let from = 0, to = Infinity
    for (let i = 0; i < 3; i++) {
      if (d[i] === 0) { if (eye[i] < b[i] || eye[i] > b[i + 3]) return Infinity; continue }
      const p = (b[i] - eye[i]) / d[i], q = (b[i + 3] - eye[i]) / d[i]
      from = Math.max(from, Math.min(p, q)); to = Math.min(to, Math.max(p, q))
    }
    return from <= to ? from : Infinity
  }
  const meets = (d, l, k) => {
    const nx = l[k + 12], ny = l[k + 13], nz = l[k + 14], down = d[0] * nx + d[1] * ny + d[2] * nz
    if (down >= 0) return Infinity
    const t = ((l[k] - ex) * nx + (l[k + 1] - ey) * ny + (l[k + 2] - ez) * nz) / down
    if (!(t > 0)) return Infinity
    const hx = ex + d[0] * t, hy = ey + d[1] * t, hz = ez + d[2] * t, n = l[k + 9] === l[k + 9] ? 4 : 3
    for (let j = 0; j < n; j++) {
      const a = k + j * 3, b = k + (j + 1) % n * 3, ux = l[b] - l[a], uy = l[b + 1] - l[a + 1], uz = l[b + 2] - l[a + 2], vx = hx - l[a], vy = hy - l[a + 1], vz = hz - l[a + 2]
      if ((uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz < 0) return Infinity
    }
    return t
  }
  // The face that stopped the last line mostly stops the next one too.
  let last = null, at = 0
  for (let v = -wide; v <= wide; v += step) for (let u = -wide; u <= wide; u += step) {
    const d = line(x + 0.5 + u, y + 0.5 + v)
    if (!d) continue
    let near = Infinity
    for (const b of boxes) near = Math.min(near, reach(d, b))
    if (near === Infinity || last && meets(d, last, at) < near) continue
    last = null
    for (const l of veils) { for (let k = 0; k < l.length; k += FACE) if (meets(d, l, k) < near) { last = l; at = k; break } if (last) break }
    if (!last) return true
  }
  return false
}
