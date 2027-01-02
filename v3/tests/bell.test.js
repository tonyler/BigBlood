import test from 'node:test'
import assert from 'node:assert/strict'
import { Bell } from '../src/bell.js'

// A page with a tab, a screen that can be kept on, and a phone that may be asked.
const page = ({ permission = 'default', lock = true } = {}) => {
  const on = {}, outside = [], locks = [], said = []
  const at = {
    document: { hidden: false, title: 'Game', addEventListener: (k, f) => { on[k] = f } },
    addEventListener: (k, f) => { on[k] = f }, removeEventListener: (k, f) => { if (on[k] === f) delete on[k] },
    Notification: { permission, async requestPermission() { this.permission = 'granted' } },
    navigator: {
      serviceWorker: { register: async () => ({ active: { state: 'activated' }, showNotification: async (...a) => { outside.push(a) } }) },
      wakeLock: { async request() { if (!lock) throw Error('empty'); const l = { released: false, async release() { this.released = true } }; locks.push(l); return l } }
    }
  }
  return { at, on, outside, locks, said, bell: new Bell(t => said.push(t), at), sees: yes => { at.document.hidden = !yes; on.visibilitychange() } }
}
test('whoever is in the game hears it there, and only there', async () => {
  const { bell, said, outside, at } = page({ permission: 'granted' }); await bell.rings('Ready')
  assert.deepEqual(said, ['Ready']); assert.equal(outside.length, 0); assert.equal(at.document.title, 'Game')
})
test('whoever is elsewhere sees it on the tab, and in the game on the way back, once', async () => {
  const { bell, said, outside, at, sees } = page(); sees(false); await bell.rings('Ready')
  assert.deepEqual(said, []); assert.equal(outside.length, 0, 'nobody allowed it'); assert.match(at.document.title, /Ready/)
  sees(true); sees(false); sees(true); assert.deepEqual(said, ['Ready']); assert.equal(at.document.title, 'Game')
})
test('outside the game it rings for whoever asked for that', async () => {
  const { bell, outside, sees } = page(); assert.equal(bell.asks, true); await bell.ask(); assert.equal(bell.asks, false)
  sees(false); await bell.rings('Ready'); assert.equal(outside.length, 1); assert.equal(outside[0][1].body, 'Ready')
})
test('the screen stays on as long as it takes, also after a look elsewhere', async () => {
  const { bell, locks, on, sees } = page(); await bell.wakes(); assert.equal(locks.length, 1); assert.ok(on.beforeunload, 'and leaving is asked about')
  locks[0].released = true; sees(false); sees(true); await new Promise(setImmediate); assert.equal(locks.length, 2)
  bell.rests(); assert.ok(locks.every(l => l.released)); assert.equal(on.beforeunload, undefined)
  sees(false); sees(true); assert.equal(locks.length, 2)
})
test('a phone that can do none of it is no trouble', async () => {
  const { bell, said, at } = page({ lock: false }); delete at.Notification; await bell.wakes(); bell.rests(); delete at.navigator.wakeLock; await bell.wakes(); bell.rests()
  assert.equal(bell.asks, false); await bell.ask(); await bell.rings('Ready'); assert.deepEqual(said, ['Ready'])
})
