import test from 'node:test'
import assert from 'node:assert/strict'
import { MAPS, layOut } from '../src/world/parkour.js'
import { runs } from './runner.js'
// Every third map, so that three files share the work.
export const all = n => { for (const m of MAPS.filter((m, i) => !m.crowd && i % 3 === n)) test(`${m.name}: a dog can finish it, in about the time it is said to take`, () => { const r = runs(m, { start: 1234.5, tries: 30000 }); assert.ok(r.done, 'stuck at ' + r.stuck); assert.ok(r.time > m.par * 0.5 && r.time < m.par * 1.75, r.time + ' for ' + m.par) }) }
// The big maps part into several ways side by side: every one of them leads to the end, and none is a trap.
export const lanes = n => {
  for (const m of MAPS.filter((m, i) => m.crowd && i % 2 === n)) test(`${m.name}: every way through it leads to the end`, () => {
    for (let lane = 0, of = Math.max(...layOut(m).decks.map(d => d.of ?? 1)); lane < of; lane++) { const r = runs(m, { start: 1234.5, tries: 30000, lane }); assert.ok(r.done, `way ${lane} stuck at ${r.stuck}`); assert.ok(r.time > m.par * 0.75 && r.time < m.par * 1.75, `way ${lane}: ${r.time} for ${m.par}`) }
  })
}
