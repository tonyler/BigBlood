// Close by, signs can be read and looked at like real ones. The sheet with all of them has room for some ninety points to
// the metre; whoever stands before one sees three to eight times as many. So the few that one is near to are
// painted once more, large, by a thread (signwriter.js), and laid on a second sheet; a small table tells the shader where.
// It costs a look into that table and one more picture per sign, and nothing is done unless one walks somewhere else.
import { ClampToEdgeWrapping, DataTexture, FloatType, LinearFilter, LinearMipmapLinearFilter, NearestFilter, Texture, Vector2 } from '../../vendor/three.core.js'

const { ceil, floor, max, min, sqrt, tan } = Math
// The sheet is given out in squares of CELL points; RIM points around each picture keep its neighbours out of it.
export const CELL = 32, RIM = 8, LEVELS = 4, DENSE = 420
const SQUARE = 16, OFTEN = 8, FADE = 0.3            // metres, frames, seconds
const key = (x, z) => floor(x / SQUARE) * 65536 + floor(z / SQUARE)

// How large a sign is painted on a sheet of `size`: the closer it can be read the better, but no more than its share.
export function cell({ w, h }, size) {
  const k = min(DENSE, sqrt(size * size / 7 / (w * h)), (size - 2 * RIM) / w, (size - 2 * RIM) / h), wide = floor(w * k), tall = floor(h * k)
  return { w: wide, h: tall, rim: RIM, wide: ceil((wide + 2 * RIM) / CELL) * CELL, tall: ceil((tall + 2 * RIM) / CELL) * CELL, levels: LEVELS }
}
// From a place on the sheet of all signs to the same place on this one: add xy to it times zw.
export function shift(sign, to, size, all = 2048) {
  const along = (x, wide, at, w) => { const k = (w - 1) / (wide - 1) * all / size; return [(at + RIM + 0.5) / size - (x + 0.5) / all * k, k] }
  const [x, z] = along(sign.x, sign.pw, to.x, to.w), [y, w] = along(sign.y, sign.ph, to.y, to.h)
  return [x, y, z, w]
}
// Which squares of a sheet are taken.
export class Room {
  constructor(size) { this.n = size / CELL; this.taken = new Uint8Array(this.n * this.n) }
  fill(x, y, wide, tall, to) { for (let j = y / CELL; j < (y + tall) / CELL; j++) this.taken.fill(to, j * this.n + x / CELL, j * this.n + (x + wide) / CELL) }
  // The first place that is free, from the top.
  find(wide, tall) {
    const { n, taken } = this, w = wide / CELL, h = tall / CELL
    for (let y = 0; y + h <= n; y++) next: for (let x = 0; x + w <= n; x++) {
      for (let j = y; j < y + h; j++) for (let i = x + w - 1; i >= x; i--) if (taken[j * n + i]) { x = i; continue next }
      return { x: x * CELL, y: y * CELL }
    }
    return null
  }
}

export class Closer {
  constructor(signs, size, writer) {
    this.size = size; this.writer = writer; this.squares = new Map(); this.here = new Map(); this.room = new Room(size); this.job = null; this.frame = 0
    // Many signs may share a picture; the first of them stands for all.
    this.pictures = new Map(); this.most = 0
    for (const s of signs) {
      const k = key(s.spot[0], s.spot[2])
      if (!this.pictures.has(s.nr)) { const { kit, at, spot, way, ...sign } = s; this.pictures.set(s.nr, { sign, k: s.pw / s.w, how: cell(s, size) }) }
      if (!this.squares.has(k)) this.squares.set(k, [])
      this.squares.get(k).push(s)
    }
    const table = this.table = new DataTexture(new Float32Array(64 * 16 * 4), 64, 16, undefined, FloatType)
    table.minFilter = table.magFilter = NearestFilter; table.needsUpdate = true
    // It gets its place on the chip at the start, and pictures one by one.
    const close = this.close = new DataTexture(null, size, size)
    close.mipmaps = Array.from({ length: LEVELS }, (_, i) => ({ data: null, width: size >> i, height: size >> i }))
    close.source.dataReady = false; close.minFilter = LinearMipmapLinearFilter; close.magFilter = LinearFilter; close.wrapS = close.wrapT = ClampToEdgeWrapping; close.needsUpdate = true
    this.uniforms = { where: { value: table }, close: { value: close }, fresh: { value: new Vector2(0, 1) } }
  }
  // Once a picture: `high` points tall it is.
  update(renderer, camera, high, dt) {
    const { fresh } = this.uniforms, { job } = this
    if (fresh.value.y < 1) fresh.value.y = min(1, fresh.value.y + dt / FADE)
    if (job?.all) this.lay(renderer, job)
    else if (!job && this.writer?.worker && ++this.frame % OFTEN === 0) this.look(camera, high / 2 / tan(camera.fov * Math.PI / 360))
  }
  // Which pictures are looked at from so near that they would be better larger: [number, how much of the view], most first.
  // `sharp`: points of the screen for a metre at a metre's distance.
  wanted({ x, y, z }, ahead, sharp) {
    const far = min(90, sharp / 75), found = new Map()
    for (let i = floor((x - far) / SQUARE); i <= floor((x + far) / SQUARE); i++) for (let j = floor((z - far) / SQUARE); j <= floor((z + far) / SQUARE); j++) for (const s of this.squares.get(i * 65536 + j) ?? []) {
      const a = s.spot[0] - x, b = s.spot[1] - y, c = s.spot[2] - z, off = -(a * s.way[0] + b * s.way[1] + c * s.way[2])
      if (off <= 0.02) continue                       // from behind
      const r = sqrt(s.w * s.w + s.h * s.h) / 2, all = a * a + b * b + c * c, near = sqrt(off * off + max(0, sqrt(max(0, all - off * off)) - r) ** 2), dense = sharp / max(0.3, near), { k } = this.pictures.get(s.nr)
      if (dense < 1.15 * k) continue
      const seen = a * ahead.x + b * ahead.y + c * ahead.z > 0.5 * sqrt(all) - r ? 1 : 0.2, much = dense * sqrt(s.w * s.h * off / max(off, near)) * seen * (this.here.has(s.nr) ? 1.3 : 1)
      if (much > (found.get(s.nr) ?? 0)) found.set(s.nr, much)
    }
    return [...found].sort((a, b) => b[1] - a[1])
  }
  look(camera, sharp) {
    const e = camera.matrixWorld.elements, all = this.wanted(camera.position, { x: -e[8], y: -e[9], z: -e[10] }, sharp), keep = new Set()
    // As many as the sheet can well hold.
    let room = this.size * this.size * 0.75, next = 0
    for (const [nr] of all) { const { wide, tall } = this.pictures.get(nr).how; if (wide * tall > room) break; room -= wide * tall; keep.add(nr); if (!next && !this.here.has(nr)) next = nr }
    if (!next) return
    const { sign, how } = this.pictures.get(next)
    let at = this.room.find(how.wide, how.tall)
    // Those nobody is near to any more make room, the longest there first.
    for (const nr of [...this.here.keys()]) { if (at) break; if (!keep.has(nr)) { this.drop(nr); at = this.room.find(how.wide, how.tall) } }
    if (!at) return
    this.room.fill(at.x, at.y, how.wide, how.tall, 1)
    const job = this.job = { nr: next, sign, how, at, all: null, level: 0 }
    this.writer.near(sign, how).then(all => { if (all) job.all = all; else { this.room.fill(at.x, at.y, how.wide, how.tall, 0); this.job = null } })
  }
  // One size in each frame goes to the chip; then the table tells of it.
  lay(renderer, job) {
    const { nr, sign, how, at, all, level } = job, one = new Texture(all[level]), { fresh } = this.uniforms
    one.generateMipmaps = false
    renderer.copyTextureToTexture(one, this.close, null, new Vector2(at.x >> level, at.y >> level), 0, level)
    one.dispose(); all[level].close()
    if (++job.level < LEVELS) return
    this.table.image.data.set(shift(sign, { ...at, w: how.w, h: how.h }, this.size), nr * 4); this.table.needsUpdate = true
    this.here.set(nr, { ...at, ...how }); fresh.value.set(nr, 0); this.job = null
  }
  drop(nr) {
    const { x, y, wide, tall } = this.here.get(nr)
    this.here.delete(nr); this.room.fill(x, y, wide, tall, 0)
    this.table.image.data.fill(0, nr * 4, nr * 4 + 4); this.table.needsUpdate = true
  }
}
