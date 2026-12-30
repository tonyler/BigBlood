// The five basins in the hall in the heart of the mountain, see world/ages.js, and the gate behind them.
// Nothing here knows what belongs in them. A verse lies sealed below, and only the five right things in
// their basins make the key to it; that it opens is the proof. As everybody sees the same things lying in
// the same places, every player's own computer comes to the same answer, and nobody has to be told.
import { KINDS } from './kinds.js'
import { HELD, STOWED, WORN } from './items.js'
import { things } from './things.js'
import { BASINS, GATE } from '../world/ages.js'
import { SEALED } from '../world/verse.js'

const { abs, max, min } = Math, KEY = 'sunvale-verse'
const kept = () => { try { return localStorage.getItem(KEY) ?? '' } catch { return '' } }
const keep = v => { try { localStorage.setItem(KEY, v) } catch { /* private windows may refuse */ } }
export const STAY = 60                      // seconds the gate stays open once the things are gone again
const EVERY = 0.25, SETTLED = 1.2, NEAR = 2.4 // how often it looks; how long all five must lie still; nobody closer is shut in
const bytes = text => Uint8Array.from(atob(text), c => c.charCodeAt(0))
const name = o => KINDS[o.kind].name.toLowerCase()

// The key takes a while to make, on purpose, but not in the picture's time: the browser does it beside.
export async function unseal(names, sealed = SEALED) {
  const { subtle } = globalThis.crypto ?? {}
  if (!subtle || !sealed) return null
  const [salt, iv, body] = sealed.split('.').map(bytes)
  const raw = await subtle.importKey('raw', new TextEncoder().encode(names.join('|')), 'PBKDF2', false, ['deriveKey'])
  const key = await subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, raw, { name: 'AES-GCM', length: 256 }, false, ['decrypt'])
  try { return new TextDecoder().decode(await subtle.decrypt({ name: 'AES-GCM', iv }, key, body)) } catch { return null }
}

export class Ages {
  constructor(walls, open = unseal) {
    const { x, y, z, half, high, thick } = GATE
    this.leaf = [x - half - 0.3, z - thick / 2, x + half + 0.3, z + thick / 2, y - 0.5, y + high + 0.1, 0, 0]
    walls?.blocks.add(this.leaf)
    this.unseal = open
    this.held = BASINS.map(() => null)      // what lies in each, by name
    this.verse = kept()                     // what the stone in the vault says, for whoever was there when it opened
    this.asked = ''; this.right = ''        // the last five that were tried, and the five that were right
    this.time = 0; this.next = 0; this.since = 0; this.until = 0; this.up = 0; this.sulk = 0
    this.events = []
  }
  get full() { return this.held.every(Boolean) }
  // Which lamps burn: a basin's own as soon as something lies in it, but none for a while after a wrong try.
  lit(n) { return !!this.held[n] && this.time > this.sulk }
  look(items) {
    const held = BASINS.map(() => null)
    for (const o of things(items).roused) {
      if (abs(o.at.x - GATE.x) > 24 || o.state === HELD || o.state === STOWED || o.state === WORN || abs(o.speed.y) > 0.4) continue
      const n = BASINS.findIndex(b => abs(o.at.x - b.x) < b.half + 0.05 && abs(o.at.z - b.z) < b.half + 0.05 && o.at.y > b.y - 0.1 && o.at.y < b.y + 0.7)
      if (n >= 0) held[n] = held[n] ? 'too much' : name(o)
    }
    return held
  }
  // What is written on a stone: [who says it, what]. The last line of the verse is not for eyes: where it leads.
  read(stone) {
    const [lines, place] = this.verse.split('\n#')
    if (stone === 'verse') return ['The old king', lines || 'The letters are too worn to read. The five must know you first.']
    if (!place) return ['A stone', 'A paw, and a crown above it. It says nothing to you.']
    return stone === `paw ${place}` ? ['The old king', 'You found it! So you can read, and think, and drive. My next riddle is still being carved. Come back soon.'] : ['A stone', 'You lay your paw on it. It stays cold. This is not the place.']
  }
  update(dt, items, all = []) {
    const t = this.time += dt, { x, y, z } = GATE
    // Only whoever is in the mountain has to look.
    if (t >= this.next) {
      this.next = t + EVERY
      if (all.some(o => abs(o.x - x) < 45 && abs(o.z - z) < 70 && o.foot < y + 20)) this.see(this.look(items))
    }
    let close = false
    for (const o of all) if (abs(o.x - x) < 2.4 && abs(o.foot - y) < 4 && abs(o.z - z) < NEAR) close = true
    if (close && this.up > 0) this.until = max(this.until, t + 0.4)
    const open = t < this.until, was = this.up
    this.up = open ? min(1, this.up + dt / 3) : max(0, this.up - dt / 3)
    if (was === 0 && this.up > 0) this.events.push(['gate', x, z])
    if (!open && was === 1) this.events.push(['close', x, z])
    this.leaf[4] = y - 0.5 + this.up * (GATE.high + 0.4)
  }
  see(held) {
    const { time } = this, now = held.join('|')
    held.forEach((h, n) => { if (h && !this.held[n]) this.events.push(['lay', BASINS[n].x, BASINS[n].z]) })
    if (now !== this.held.join('|')) this.since = time
    this.held = held
    if (!this.full) { this.asked = ''; return }
    if (now === this.right) { this.until = max(this.until, time + STAY); return }
    if (now === this.asked || time - this.since < SETTLED) return
    this.asked = now
    this.unseal(held).then(verse => {
      if (verse) { this.right = now; this.verse = verse; keep(verse); this.until = this.time + STAY } else { this.sulk = this.time + 6; this.events.push(['wrong', GATE.x, GATE.z]) }
    })
  }
}
