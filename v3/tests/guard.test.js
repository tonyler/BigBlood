import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { guarded, marks } from '../scripts/guard.mjs'

const site = name => readFileSync(new URL('../../site/' + name, import.meta.url), 'utf8'), rules = html => /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(html)?.[1]

test('The published page runs only its own scripts, and says so before the first of them', () => {
  const html = site('index.html'), own = rules(html), run = /script-src ([^;]*)/.exec(own)[1].split(' ')
  assert.deepEqual(run, ["'self'", ...marks(html)], 'each script that stands in the page is known by its mark'); assert.equal(marks(html).length >= 2, true)
  assert.ok(html.indexOf('Content-Security-Policy') < html.indexOf('<link') && html.indexOf('Content-Security-Policy') < html.indexOf('<script'))
  assert.ok(!/unsafe-eval|script-src[^;]*unsafe-inline|script-src[^;]*\*/.test(own)); assert.ok(!/\son[a-z]+="/.test(html), 'nothing to run in an attribute')
  assert.deepEqual(/connect-src ([^;]*)/.exec(own)[1].split(' ').filter(w => !/^'self'$|^(data|blob):$/.test(w)), ['wss:', 'https://api.anthropic.com', 'https://commons.wikimedia.org', 'https://en.wikipedia.org', 'https://upload.wikimedia.org', 'https://thumb.wikimedia.org'], 'the referee, the relays, Claude, and the pictures it may look at')
  assert.equal(guarded(html), html, 'writing it again changes nothing')
  assert.match(rules(site('faq.html')), /default-src 'none'/)
})
test('A script that somebody slips in has no mark', () => {
  const html = site('index.html'), more = html.replace('</body>', '<script>alert(1)</script></body>')
  assert.ok(!rules(more).includes(marks(more).at(-1)))
})
