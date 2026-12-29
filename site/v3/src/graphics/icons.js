import { Color, Euler, Matrix4, OrthographicCamera, Quaternion, Scene, Vector2, Vector3, WebGLRenderTarget } from '../../vendor/three.core.js'
import { KINDS } from '../game/kinds.js'
import { partOf } from '../character/paws.js'
import { tinted } from './small.js'

// Little pictures of the items for the backpack's bar, painted once from the same shapes the
// valley shows. A new item in kinds.js gets its picture by itself.
const SIZE = 96, FINE = 4, EDGE = 0.07
// Seen from the sunny side, a little from above, far over the hills where no shade falls.
const HIGH = 60, FROM = new Vector3(0.55, 0.62, 0.62).normalize()

export class Icons {
  constructor(renderer, small) {
    this.renderer = renderer; this.small = small
    this.scene = new Scene()
    this.scene.background = new Color(1, 0, 1)
    this.camera = new OrthographicCamera()
    this.made = new Map()
  }
  // A picture address for an <img>.
  of({ kind, bites = 0, hue = 0xffffff }) {
    const key = kind + ':' + bites + ':' + hue
    if (!this.made.has(key)) this.made.set(key, this.paint(KINDS[kind], bites, hue))
    return this.made.get(key)
  }
  paint(kind, bites, hue) {
    const { renderer, small } = this, wide = SIZE * FINE, part = partOf(kind)
    const t = this.thing ??= small.thing(this.scene), target = this.target ??= new WebGLRenderTarget(wide, wide)
    const back = FROM, right = new Vector3(0, 1, 0).cross(back).normalize(), up = back.clone().cross(right)
    const turn = new Quaternion().setFromEuler(new Euler(...kind.icon ?? [0, 0, 0], 'ZYX'))
    const frame = new Matrix4().makeRotationFromQuaternion(turn).setPosition(0, HIGH, 0)
    // How far the shape reaches to each side, so it fills the square.
    const g = small.geometry[part], { position } = g.attributes, order = g.index.array, p = new Vector3()
    let l = Infinity, r = -Infinity, d = Infinity, u = -Infinity
    for (let i = g.drawRange.start; i < g.drawRange.start + g.drawRange.count; i++) {
      p.fromBufferAttribute(position, order[i]).applyMatrix4(frame)
      const x = p.dot(right), y = p.dot(up)
      l = Math.min(l, x); r = Math.max(r, x); d = Math.min(d, y); u = Math.max(u, y)
    }
    const half = Math.max(r - l, u - d) / 2 * (1 + 2 * EDGE), x = (l + r) / 2, y = (d + u) / 2, z = back.y * HIGH
    const lens = new Matrix4().set(
      right.x / half, right.y / half, right.z / half, -x / half,
      up.x / half, up.y / half, up.z / half, -y / half,
      -back.x / 2, -back.y / 2, -back.z / 2, z / 2,
      0, 0, 0, 1)
    small.show(t, part, frame, false, FINE * 2.4)
    t.uniforms.bites.value = bites
    tinted(t.uniforms.tint.value, hue)
    for (const m of [t.body, t.ink]) {
      const w = m.material.uniforms
      w.lens = { value: lens }; w.from = { value: new Vector3(0, HIGH, 0).addScaledVector(back, 2) }
      w.viewport = { value: new Vector2(wide, wide) }
      m.material.uniformsNeedUpdate = true
    }
    const pixels = new Uint8Array(wide * wide * 4), was = renderer.getRenderTarget()
    renderer.setRenderTarget(target)
    renderer.render(this.scene, this.camera)
    renderer.readRenderTargetPixels(target, 0, 0, wide, wide, pixels)
    renderer.setRenderTarget(was)
    return this.shrink(pixels, wide)
  }
  // Drawn four times too big; where nothing was painted it is see-through.
  shrink(pixels, wide) {
    const [big, out] = [wide, SIZE].map(size => Object.assign(document.createElement('canvas'), { width: size, height: size }))
    const page = big.getContext('2d'), data = page.createImageData(wide, wide)
    for (let y = 0; y < wide; y++) for (let x = 0; x < wide; x++) {
      const a = ((wide - 1 - y) * wide + x) * 4, b = (y * wide + x) * 4
      if (pixels[a] === 255 && pixels[a + 1] === 0 && pixels[a + 2] === 255) continue
      data.data.set([pixels[a], pixels[a + 1], pixels[a + 2], 255], b)
    }
    page.putImageData(data, 0, 0)
    const pen = out.getContext('2d')
    pen.imageSmoothingQuality = 'high'
    pen.drawImage(big, 0, 0, SIZE, SIZE)
    return out.toDataURL()
  }
}
