// For checks on a phone: `?speed` at the end of the address shows in a corner how fast the game runs
// and what it waits for. think: the game's own sums; draw: the graphics chip, where the browser tells.
export class Speed {
  constructor(view, grade) {
    this.view = view; this.grade = grade; this.sums = []; this.asked = []; this.chip = []
    const gl = this.gl = view.renderer.getContext()
    this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
    this.box = document.body.appendChild(document.createElement('pre'))
    this.box.style.cssText = 'position:fixed;left:50%;top:0;transform:translateX(-50%);margin:0;padding:3px 9px;z-index:99;background:#241a2ecc;color:#fff3d6;font:11px/1.35 monospace;pointer-events:none;border-radius:0 0 8px 8px'
  }
  before() {
    this.at = performance.now()
    const { gl, ext } = this
    if (!ext || this.asked.length > 3) return
    this.open = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, this.open)
  }
  after(dt) {
    const { gl, ext, view } = this
    if (this.open) { gl.endQuery(ext.TIME_ELAPSED_EXT); this.asked.push(this.open); this.open = null }
    while (this.asked.length && gl.getQueryParameter(this.asked[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = this.asked.shift()
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) this.chip.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6)
      gl.deleteQuery(q)
    }
    this.sums.push([dt * 1000, performance.now() - this.at])
    if (this.sums.length < 40) return
    const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0, { render } = view.renderer.info
    const frame = mean(this.sums.map(s => s[0])), worst = Math.max(...this.sums.map(s => s[0]))
    this.box.textContent = `${(1000 / frame).toFixed(0)} fps, worst ${worst.toFixed(0)} ms\nthink ${mean(this.sums.map(s => s[1])).toFixed(1)}  draw ${this.chip.length ? mean(this.chip).toFixed(1) : '?'} ms\n${this.grade} ${view.pace?.step ?? '-'}  ${view.width}x${view.height}\n${render.calls} strokes, ${Math.round(render.triangles / 1000)}k`
    this.sums = []; this.chip = []
  }
}
