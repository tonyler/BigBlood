import { BufferAttribute, BufferGeometry } from '../../vendor/three.core.js'
import { PAINTS } from '../world/kit.js'
import { plain } from './plain.js'
import { Stowed } from './stowed.js'

// Which houses, cars and planes are drawn how finely: up close as they were built, further away with
// far fewer triangles. Only where `quality.close` says that the graphics chip needs it, on phones.
export const STEPS = [[24, 0.08], [80, 0.3], [200, 0.8]]    // from so many metres on corners this close together are one
// Shadows are thrown by a shape of their own, which only says where things are; it is one step more.
const CAST = STEPS.length + 1, SOLE = 0.2
export const WRITTEN = ['sign', 'screen'].map(k => PAINTS.indexOf(k))
function put(g, { position, normal, tint, look, index }, bare) {
  const out = new BufferGeometry()
  out.setAttribute('position', new BufferAttribute(position, 3))
  if (!bare) {
    out.setAttribute('normal', new BufferAttribute(normal, 3, true))
    out.setAttribute('tint', new BufferAttribute(tint, 4, true)); out.setAttribute('look', new BufferAttribute(look, 4))
  }
  out.setIndex(new BufferAttribute(index, 1))
  out.boundingSphere = g.boundingSphere; out.boundingBox = g.boundingBox
  // The chip keeps its own copy.
  for (const a of [...Object.values(out.attributes), out.index]) a.onUpload(() => { a.array = null })
  return out
}
// Several shapes in the same place as one.
export function joined(all) {
  const out = {}
  for (const k of ['position', 'normal', 'tint', 'look']) {
    const list = out[k] = new all[0][k].constructor(all.reduce((n, l) => n + l[k].length, 0)); let at = 0
    for (const l of all) { list.set(l[k], at); at += l[k].length }
  }
  const index = out.index = new Uint32Array(all.reduce((n, l) => n + l.index.length, 0)); let at = 0, from = 0
  for (const l of all) { for (let i = 0; i < l.index.length; i++) index[at + i] = from + l.index[i]; at += l.index.length; from += l.position.length / 3 }
  return out
}
export class Plainer {
  constructor(on) {
    this.on = on; this.full = new WeakMap(); this.made = new WeakMap(); this.asked = new Map(); this.count = 0; this.worker = null
    this.stowed = new Stowed()        // who keeps the shapes, see built.js
    if (on && typeof document === 'object' && typeof Worker === 'function') try {
      this.worker = new Worker(new URL('./planer.js', import.meta.url), { type: 'module' })
      this.worker.onmessage = ({ data: [n, out] }) => { const [g, step] = this.asked.get(n) ?? [], made = this.made.get(g); this.asked.delete(n); if (made) made[step] = this.stowed.keep(put(g, out, step === CAST)) }
      this.worker.onerror = () => { this.worker = null; this.on = false }
    } catch { this.on = false }
  }
  // Gives a mesh the shape that suits its distance. Until that one is ready it keeps a finer one.
  // `blind`: a second mesh of the same paint, which from the last step on is part of the first: one call less.
  // `mesh.whole` says that it is, so that nobody draws it twice.
  suit(mesh, away, blind) {
    if (!this.on) return
    if (!this.full.has(mesh)) this.full.set(mesh, mesh.geometry)
    const g = this.full.get(mesh), now = mesh.plain ?? 0
    // A little later back than there, so that standing at the border nothing changes to and fro.
    let step = 0
    STEPS.forEach(([from], k) => { if (away > from - (now > k ? 3 : 0)) step = k + 1 })
    this.wear(mesh, g, step, blind)
  }
  // Gives a mesh that only throws a shadow the shape for that; until it is ready the finest one does it.
  cast(mesh) {
    if (!this.on) return
    if (!this.full.has(mesh)) this.full.set(mesh, mesh.geometry)
    this.wear(mesh, this.full.get(mesh), CAST)
  }
  wear(mesh, g, step, blind) {
    let made = this.made.get(g)
    if (step && !made) this.made.set(g, made = [g])
    if (step && !made[step]) this.make(g, step, step === STEPS.length && blind ? this.full.get(blind) ?? blind.geometry : null)
    if (step === CAST && !made[step]) return
    while (step && !made[step]) step--
    mesh.plain = step
    const fits = step ? made[step] : g
    // A plain one is called for as long as it is worn, for it may have been put away meanwhile.
    if ((step || mesh.geometry !== fits) && this.stowed.ready(fits)) mesh.geometry = fits
    mesh.whole = !!blind && !!made && mesh.geometry === made[STEPS.length]
  }
  // The mesh goes for good, and all shapes made for it.
  forget(mesh) {
    const g = this.full.get(mesh) ?? mesh.geometry
    for (const made of this.made.get(g)?.slice(1) ?? []) if (made) this.stowed.forget(made)
    this.made.delete(g); this.full.delete(mesh)
    for (const [n, [h]] of this.asked) if (h === g) this.asked.delete(n)
    return g
  }
  make(g, step, too) {
    if (this.asked.size > 3) return           // a few at a time
    for (const [h, k] of this.asked.values()) if (h === g && k === step) return
    const bare = step === CAST, cell = bare ? SOLE : STEPS[step - 1][1]
    if (!this.worker) { this.both(g, too, lists => { const made = this.made.get(g); if (made) made[step] = this.stowed.keep(put(g, plain(lists, cell, WRITTEN, bare), bare)) }); return }
    const n = ++this.count
    this.asked.set(n, [g, step])
    this.both(g, too, (lists, own) => this.worker.postMessage([n, lists, cell, WRITTEN, bare], own ? Object.values(lists).map(l => l.buffer) : []))
  }
  // The lists of one shape, or of two as if they were one.
  both(g, too, what) {
    if (!too) { this.stowed.lists(g, what); return }
    this.stowed.lists(g, (a, own) => {
      // They may be pressed while the others are fetched, so they are copied.
      if (!own) a = Object.fromEntries(Object.entries(a).map(([k, l]) => [k, l.slice()]))
      this.stowed.lists(too, b => what(joined([a, b]), true))
    })
  }
}
