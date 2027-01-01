import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

test('how high the houses and trees lie under the rounds of Air Mail is still what was measured', () => {
  const { status, stdout } = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/mailground.mjs', import.meta.url)), '--check'], { encoding: 'utf8' })
  assert.equal(status, 0, stdout)
})
