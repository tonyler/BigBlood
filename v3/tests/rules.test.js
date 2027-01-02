// The speed rules in AGENTS.md hold for everything that comes later. Here is checked that nobody takes
// their teeth out on the way: the budget, the check in Chrome, and the gate before anything goes live.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

test('Nothing goes live without the tests, the budget and the build that matches', () => {
  const plan = read('.github/workflows/pages.yml'), at = what => { const i = plan.indexOf(what); assert.ok(i > 0, `pages.yml lost: ${what}`); return i }
  const order = ['run: npm ci', 'run: npm test', 'run: npm run build', 'git status --porcelain -- ../site', 'actions/upload-pages-artifact', 'run: npm run check ${{ matrix.quality }}', 'needs: [check, budget]', 'actions/deploy-pages'].map(at)
  assert.deepEqual(order, [...order].sort((a, b) => a - b))
  assert.doesNotMatch(plan, /continue-on-error|SAY[=:]|npm test *\|\||check *\|\|/)
  assert.deepEqual(plan.match(/quality: \[(.*)\]/)[1].split(', '), Object.keys(JSON.parse(read('v3/check/budget.json')).levels), 'every quality with a budget is played')
  assert.equal(JSON.parse(read('v3/package.json')).scripts.check, 'node check/browser.mjs')
})
test('Every place has a budget on every level for phones', () => {
  const { levels } = JSON.parse(read('v3/check/budget.json')), places = ['village', 'square', 'jungle', 'snow', 'in the caves', 'pyramids', 'sky village', 'over the valley', 'village from afar']
  for (const level of ['pocket', 'phone']) {
    const { objects, lists, places: all } = levels[level]
    assert.ok(objects > 0 && objects <= 60 && lists > 0 && lists <= 185, `${level}: memory`)
    for (const place of places) { const [calls, k] = all[place] ?? []; assert.ok(calls > 0 && calls <= 400 && k > 0 && k <= 1500, `${level}, ${place}`) }
  }
})
test('The rules stand where everybody who works on the game reads them', () => {
  const rules = read('AGENTS.md')
  assert.match(rules, /## Speed rules \(owner decision/)
  for (const word of ['budget.json', 'cover.js', 'stowed.js', 'things.js', 'npm run check']) assert.ok(rules.includes(word), word)
})
