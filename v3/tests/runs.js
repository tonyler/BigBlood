import test from 'node:test'
import assert from 'node:assert/strict'
import { MAPS } from '../src/world/parkour.js'
import { runs } from './runner.js'
// Every third map, so that three files share the work.
export const all = n => { for (const m of MAPS.filter((_, i) => i % 3 === n)) test(`${m.name}: a dog can finish it, in about the time it is said to take`, () => { const r = runs(m, { start: 1234.5, tries: 30000 }); assert.ok(r.done, 'stuck at ' + r.stuck); assert.ok(r.time > m.par * 0.5 && r.time < m.par * 1.75, r.time + ' for ' + m.par) }) }
