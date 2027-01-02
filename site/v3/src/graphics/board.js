import { CanvasTexture, DataTexture, GLSL3, LinearFilter, LinearMipmapLinearFilter, Mesh, PlaneGeometry, ShaderMaterial } from '../../vendor/three.core.js'
import { face } from './letters.js'

// The board over the stage of the Town Howl, in front of the moon. It hangs there only while a quiz is on: on the
// left what is asked, on the right all the time who is ahead. Its picture is painted when something new is on it, and goes away with the quiz.
// In a Cup Night the same board shows what tally.js paints.
const WIDE = 7.39, HIGH = 1.72, AT = [0, 2.74, -14.86]
export const W = 1024, LIST = 352, ALL = W + LIST, H = 320, NIGHT = '#1d2b4a', CREAM = '#fff3d0', GOLD = '#e0a83c'
const GREEN = '#4f9a5c'
// A long text in as many lines as it needs, as large as fits.
function fits(g, text, font, w, h, most) {
  for (let size = most; ; size -= 2) {
    g.font = font(size)
    const lines = ['']
    for (const word of text.split(' ')) { const one = lines.at(-1), both = one ? one + ' ' + word : word; if (one && g.measureText(both).width > w) lines.push(word); else lines[lines.length - 1] = both }
    if (size <= 14 || lines.length * size * 1.16 <= h && lines.every(l => g.measureText(l).width <= w)) return { lines, size }
  }
}
export function text(g, words, x, y, w, h, most, { colour = CREAM, left = false, title = false } = {}) {
  const font = size => title ? face('book', size) : `700 ${size}px "Alegreya Sans",system-ui,sans-serif`, { lines, size } = fits(g, words, font, w, h, most)
  g.font = font(size); g.fillStyle = colour; g.textAlign = left ? 'left' : 'center'; g.textBaseline = 'middle'
  lines.forEach((l, i) => g.fillText(l, left ? x : x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * size * 1.16 + size * 0.04))
}
export const box = (g, x, y, w, h, colour, rim) => { g.beginPath(); g.roundRect(x, y, w, h, 12); g.fillStyle = colour; g.fill(); if (rim) { g.strokeStyle = rim; g.lineWidth = 3; g.stroke() } }

const nth = (top, n) => 1 + top.filter(([, k]) => k > n).length, who = (name, id) => name(id) === 'You' ? 'you' : name(id)
// Who is ahead. Before the first points: who is in.
function ahead(g, now, name) {
  const x = W + 18, w = LIST - 46
  g.fillStyle = '#16213a'; g.fillRect(W, 0, LIST, H)
  text(g, now.phase === 'open' ? 'In the quiz' : now.phase === 'end' ? 'The best noses' : 'Who is ahead', x, 20, w, 40, 34, { colour: GOLD, left: true, title: true })
  if (!now.top.length) text(g, 'Nobody yet', x, 72, w, 40, 32, { left: true, colour: '#aab4cc' })
  now.top.forEach(([id, n], i) => {
    const y = 68 + i * 47, colour = name(id) === 'You' ? '#ffe2a0' : CREAM
    if (name(id) === 'You') box(g, x - 9, y + 2, w + 18, 43, '#33477a')
    if (now.phase === 'open') { text(g, name(id), x, y, w, 46, 34, { colour, left: true }); return }
    text(g, nth(now.top, n) + '.', x, y, 34, 46, 32, { colour: GOLD, left: true }); text(g, name(id), x + 38, y, w - 128, 46, 34, { colour, left: true }); text(g, String(n), x + w - 84, y, 84, 46, 34, { colour })
  })
}

// `name(id)`: how a dog is called here, 'You' for this player.
export function paint(g, now, name) {
  g.fillStyle = NIGHT; g.fillRect(0, 0, ALL, H)
  ahead(g, now, name)
  g.strokeStyle = GOLD; g.lineWidth = 10; g.strokeRect(5, 5, ALL - 10, H - 10)
  if (now.phase === 'open' || now.phase === 'ready') {
    text(g, now.title, 40, 30, W - 80, 130, 110, { title: true, colour: '#ffe2a0' })
    text(g, now.phase === 'ready' ? 'Get ready!' : `${now.of === 1 ? '1 question' : now.of + ' questions'}${now.maker ? ' by ' + who(name, now.maker) : ''}. Take a seat!`, 40, 180, W - 80, 80, 56); return
  }
  if (now.phase === 'end') {
    const top = now.top.filter(([, n]) => n > 0).slice(0, 3)
    text(g, top.length ? `${name(top[0][0])} ${name(top[0][0]) === 'You' ? 'win' : 'wins'}!` : 'Thank you all!', 40, 26, W - 80, 110, 92, { title: true, colour: '#ffe2a0' })
    top.forEach(([id, n], i) => text(g, `${nth(now.top, n)}. ${name(id)}: ${n}`, 40, 140 + i * 50, W - 80, 48, 42, { colour: i ? CREAM : '#ffe2a0' }))
    return
  }
  const over = now.phase === 'show'
  text(g, `${now.n}/${now.of}`, 24, 20, 90, 40, 34, { colour: GOLD, left: true })
  text(g, now.q, 120, 18, W - 240, 112, 52, { title: true })
  now.a.forEach((a, i) => {
    const x = 28 + (i % 2) * 490, y = 138 + (i >> 1) * 76, right = over && i === now.right
    box(g, x, y, 478, 66, right ? GREEN : over ? '#26365a' : '#33477a', right ? CREAM : null)
    text(g, String(i + 1), x + 16, y, 30, 66, 40, { colour: right ? CREAM : GOLD, left: true })
    text(g, a, x + 56, y + 2, over ? 350 : 410, 62, 42, { left: true, colour: over && !right ? '#aab4cc' : CREAM })
    if (over) text(g, String(now.votes[i]), x + 410, y, 60, 66, 38, { colour: right ? CREAM : '#aab4cc' })
  })
}

export class Board {
  // The board itself is there from the start, unseen, so that its paint is ready when a quiz begins.
  constructor(valley, houses) {
    const { h } = houses.find(({ h }) => h.key === 'townhall'), [s, c] = [[0, 1], [1, 0], [0, -1], [-1, 0]][h.turn], [x, y, z] = AT
    Object.assign(this, { sharp: valley.quality.sharp, blank: new DataTexture(new Uint8Array(4), 1, 1), map: null, shown: '', tally: null }); this.blank.needsUpdate = true
    const mesh = this.mesh = new Mesh(new PlaneGeometry(WIDE, HIGH), new ShaderMaterial({
      glslVersion: GLSL3, uniforms: { page: { value: this.blank }, left: { value: 0 } },
      vertexShader: 'out vec2 at;void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      // It shines by itself. Along its lower edge runs the time that is left.
      fragmentShader: `uniform sampler2D page;uniform float left;in vec2 at;out vec4 color;
void main(){vec3 c=texture(page,at).rgb;if(left>=0.&&at.y>.035&&at.y<.065&&at.x>.02&&at.x<.724)c=mix(vec3(.2,.28,.45),vec3(1.,.8,.3),step((at.x-.02)/.704,left));color=vec4(c,0.);}`
    }))
    mesh.position.set(h.x + x * c + z * s, 1.05 + y, h.z - x * s + z * c); mesh.rotation.y = Math.atan2(s, c)
    mesh.updateMatrixWorld(); mesh.matrixAutoUpdate = mesh.visible = false
    valley.scene.add(mesh); valley.lowly.push(mesh)
  }
  hangs() {
    const page = document.createElement('canvas')
    page.width = ALL; page.height = H
    this.pen = page.getContext('2d'); this.map = new CanvasTexture(page)
    this.map.minFilter = LinearMipmapLinearFilter; this.map.magFilter = LinearFilter; this.map.anisotropy = this.sharp
    this.mesh.material.uniforms.page.value = this.map; this.mesh.visible = true
  }
  // The picture goes, here and on the chip.
  falls() {
    this.mesh.visible = false; this.mesh.material.uniforms.page.value = this.blank
    this.map.dispose(); this.map.image.width = this.map.image.height = 0
    this.map = this.pen = null; this.shown = ''; if (this.tally) this.tally.shown = ''
  }
  // A Cup Night, for who is in the hall.
  counts(night) {
    if (!this.tally) { this.asks ??= import('./tally.js').then(m => { this.tally = new m.Tally() }, () => { setTimeout(() => { this.asks = null }, 9000) }); return }
    if (!this.map) this.hangs()
    if (this.tally.update(this.pen, night)) this.map.needsUpdate = true
    this.mesh.material.uniforms.left.value = this.tally.left(night)
  }
  update(quiz, night) {
    if (!quiz?.on && night?.on && quiz?.hall.inside) { this.counts(night); return }
    if (!quiz?.on) { if (this.map) this.falls(); return }
    if (this.tally?.shown) this.tally.shown = this.shown = ''
    if (!this.map) this.hangs()
    const { now } = quiz, name = id => quiz.hall.name(id), key = JSON.stringify([now.phase, now.n, now.votes, now.title, now.top.map(([id, n]) => [name(id), n])])
    if (key !== this.shown) { this.shown = key; paint(this.pen, now, name); this.map.needsUpdate = true }
    this.mesh.material.uniforms.left.value = now.phase === 'open' ? -1 : Math.min(1, quiz.left / quiz.whole)
  }
}
