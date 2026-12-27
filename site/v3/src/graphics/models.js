import { BufferAttribute, BufferGeometry, SphereGeometry, Vector3 } from 'three'
import { dice } from './textures.js'

// Shapes that are planted many times over.
const { sin, cos, PI, sqrt } = Math
function build(index, attributes) {
  const g = new BufferGeometry()
  for (const [name, [data, size]] of Object.entries(attributes)) g.setAttribute(name, new BufferAttribute(new Float32Array(data), size))
  g.setIndex(index)
  return g
}

// A lobe of a crown: leaf cards seated around a dark leafy core. `seat` holds a card's
// direction and size; size 0 marks the core, whose `position` is a point on a unit ball.
export function puff(cards, size, core) {
  const position = [], seat = [], index = [], roll = dice(5)
  const ball = new SphereGeometry(1, core[0], core[1]), p = ball.attributes.position
  for (let k = 0; k < p.count; k++) { position.push(p.getX(k), p.getY(k), p.getZ(k)); seat.push(0, 0, 0, 0) }
  index.push(...ball.index.array)
  for (let j = 0; j < cards; j++) {
    const y = 1 - 2 * (j + 0.5) / cards, r = sqrt(1 - y * y), a = j * 2.39996, turn = roll(), k = position.length / 3
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { position.push(u, v, turn); seat.push(r * sin(a), y, r * cos(a), size) }
    index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
  }
  return build(index, { position: [position, 3], seat: [seat, 4] })
}

// Trunks, limbs, roots and logs: [turn 0..1, along -1..1, 2 on the wall / 1 and 0 on the end caps].
export function tube(sides, rings, caps) {
  const position = [], index = [], n = sides + 1
  for (let j = 0; j <= rings; j++) for (let k = 0; k < n; k++) position.push(k / sides, j / rings * 2 - 1, 2)
  for (let j = 0; j < rings; j++) for (let k = 0; k < sides; k++) { const a = j * n + k; index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1) }
  if (caps) for (const end of [-1, 1]) {
    const middle = position.length / 3
    position.push(0, end, 0)
    for (let k = 0; k < n; k++) position.push(k / sides, end, 1)
    for (let k = 0; k < sides; k++) index.push(middle, middle + 1 + k, middle + 2 + k)
  }
  return build(index, { position: [position, 3] })
}

// A boulder cut by flat planes, with a bevel along each edge. `worn` rises to 1 at the edges.
export function rock(seed, count = 15) {
  const roll = dice(seed), planes = []
  const add = (x, y, z, d) => planes.push({ n: new Vector3(x, y, z).normalize(), d })
  for (let j = 0; j < count; j++) {
    const y = 1 - 2 * (j + 0.5) / count, r = sqrt(1 - y * y), a = j * 2.39996 + seed
    add(r * cos(a) + (roll() - 0.5) * 0.5, y + (roll() - 0.5) * 0.45, r * sin(a) + (roll() - 0.5) * 0.5, 0.74 + 0.2 * roll())
  }
  add((roll() - 0.5) * 0.4, 1, (roll() - 0.5) * 0.4, 0.66)
  // Corners are where three planes meet and no other cuts them off.
  const corners = [], m = planes.length
  for (let a = 0; a < m; a++) for (let b = a + 1; b < m; b++) for (let c = b + 1; c < m; c++) {
    const [A, B, C] = [planes[a], planes[b], planes[c]], bc = B.n.clone().cross(C.n), det = A.n.dot(bc)
    if (Math.abs(det) < 1e-4) continue
    const at = bc.multiplyScalar(A.d).addScaledVector(C.n.clone().cross(A.n), B.d).addScaledVector(A.n.clone().cross(B.n), C.d).divideScalar(det)
    if (planes.every(q => q.n.dot(at) < q.d + 1e-6)) corners.push({ at, of: [a, b, c] })
  }
  const position = [], normal = [], worn = [], index = [], seats = new Map()
  const vertex = (p, n, w) => { position.push(p.x, p.y, p.z); normal.push(n.x, n.y, n.z); worn.push(w); return worn.length - 1 }
  // Turn every triangle to face away from the middle.
  const face = (a, b, c) => {
    const at = k => new Vector3(...position.slice(k * 3, k * 3 + 3)), p = at(a)
    index.push(...(at(b).sub(p).cross(at(c).sub(p)).dot(p) < 0 ? [a, c, b] : [a, b, c]))
  }
  planes.forEach((plane, f) => {
    const mine = corners.map((c, k) => ({ ...c, k })).filter(c => c.of.includes(f))
    if (mine.length < 3) return
    const middle = mine.reduce((s, c) => s.add(c.at), new Vector3()).divideScalar(mine.length)
    const u = mine[0].at.clone().sub(middle).normalize(), v = plane.n.clone().cross(u)
    const turn = c => { const d = c.at.clone().sub(middle); return Math.atan2(d.dot(v), d.dot(u)) }
    mine.sort((a, b) => turn(a) - turn(b))
    const hub = vertex(middle, plane.n, 0)
    const rim = mine.map(c => {
      const d = middle.clone().sub(c.at), k = vertex(c.at.clone().addScaledVector(d, Math.min(0.4, 0.075 / d.length())), plane.n, 1)
      seats.set(f + ':' + c.k, k)
      return k
    })
    rim.forEach((k, j) => face(hub, k, rim[(j + 1) % rim.length]))
  })
  const seat = (f, c) => seats.get(f + ':' + c)
  for (let a = 0; a < m; a++) for (let b = a + 1; b < m; b++) {
    const ends = corners.flatMap((c, k) => c.of.includes(a) && c.of.includes(b) ? [k] : [])
    if (ends.length !== 2 || ends.some(e => seat(a, e) === undefined || seat(b, e) === undefined)) continue
    const [p, q] = ends
    face(seat(a, p), seat(a, q), seat(b, p)); face(seat(b, p), seat(a, q), seat(b, q))
  }
  corners.forEach((c, k) => { const t = c.of.map(f => seat(f, k)); if (t.every(x => x !== undefined)) face(...t) })
  return build(index, { position: [position, 3], normal: [normal, 3], worn: [worn, 1] })
}

// Three crossed cards of drawn grass: [side, height, which card].
export function tuft() {
  const position = [], index = []
  for (let j = 0; j < 3; j++) { position.push(-1, 0, j, 1, 0, j, -1, 1, j, 1, 1, j); index.push(j * 4, j * 4 + 1, j * 4 + 2, j * 4 + 2, j * 4 + 1, j * 4 + 3) }
  return build(index, { position: [position, 3] })
}

// Three flowers on stems. `part`: which flower, 0 stem / 1 petal / 2 heart.
export function flower() {
  const position = [], part = [], index = []
  for (let f = 0; f < 3; f++) {
    let k = part.length / 2
    for (const [x, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { position.push(x, y, 0); part.push(f, 0) }
    index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
    for (let j = 0; j < 7; j++) {
      const a = j / 7 * 2 * PI, at = (r, t, y) => { position.push(r * sin(a + t), y, r * cos(a + t)); part.push(f, 1) }
      k = part.length / 2
      at(0.12, 0, 0); at(0.72, -0.33, 0.16); at(0.72, 0.33, 0.16); at(1, 0, 0.1)
      index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
    }
    k = part.length / 2
    position.push(0, 0.22, 0); part.push(f, 2)
    for (let j = 0; j < 6; j++) { const a = j / 6 * 2 * PI; position.push(0.27 * sin(a), 0.1, 0.27 * cos(a)); part.push(f, 2); index.push(k, k + 1 + j, k + 1 + (j + 1) % 6) }
  }
  return build(index, { position: [position, 3], part: [part, 2] })
}
