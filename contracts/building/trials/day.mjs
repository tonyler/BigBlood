// One day of building against a real validator on this computer, with the whole office behind it (v3/server): land is bought, something
// is built on it, moved, lent and changed, the land is given away, and in the end it is taken down. The chain has the last word.
//   node trials/day.mjs http://127.0.0.1:8899 <throwaway key file that may upgrade both programs>
// It goes nowhere else: any other address is refused, and the keys of the players are made up and forgotten again.
import assert from 'node:assert/strict'
import { base64, bytes } from '../../../v3/src/game/chain.js'
import { CONFIG, COLLECTION, designAt, ownerOf, readConfig, readDesign, readRecord, recordAt, say } from '../../../v3/src/game/buildings.js'
import { plotAt, say as land } from '../../../v3/src/game/deeds.js'
import { sign as put, toSign } from '../../../v3/src/game/pot.js'
import { letter } from '../../../v3/src/game/letter.js'
import { builds, changes, press, weigh } from '../../../v3/src/game/works.js'
import { PLOTS } from '../../../v3/src/world/plots.js'
import { Buildings, keyIn } from '../../../v3/server/buildings.js'
import { Deeds } from '../../../v3/server/deeds.js'
import { Office } from '../../../v3/server/land.js'
import { Registry } from '../../../v3/server/registry.js'
import { Solana } from '../../../v3/server/solana.js'
import { opens } from '../../../v3/tests/page.js'
import { keyOf, near, stranger } from '../../land/trials/near.mjs'

// What the button in the game does, without a page round it.
opens(); const { checks } = await import('../../../v3/src/proof.js')

const [url, file] = process.argv.slice(2), { ask, purse, does, sendsMoney, passes } = near(url), SITE = 'https://tonyler.is-not-a.dev/sunvale/valley/building/', PAGE = 'http://localhost:8080', rest = ms => new Promise(r => setTimeout(r, ms))
const ok = (what, is, should = null) => { assert.equal(is, should, `${what}: ${JSON.stringify(is)}`); console.log('ok   ', what) }, no = (what, is, why) => { assert.equal(is, why, `${what}: ${JSON.stringify(is)}`); console.log('no   ', what, '|', why) }
const admin = keyOf(file), [ann, bob, cat, treasury] = [1, 2, 3, 4].map(stranger), key = keyIn(null), [one, two] = PLOTS, ids = [one.id, two.id]

// ---- Both contracts are set up, as they are on Devnet ----
const chain = new Solana({ rpc: url, fetch: passes }), log = (...a) => console.log('      ', ...a), registry = new Registry({ ids, chain }), buildings = new Buildings({ chain, key, log }), office = { at: buildings.me }
ok('money for everybody', await does([admin], ...[ann, bob, cat, treasury].map(p => sendsMoney(admin, p, 3e9)), sendsMoney(admin, office, 5e7)))
ok('the land book', await does([admin], land.initialize({ admin: admin.at, treasury: treasury.at })))
ok('two plots', await does([admin], ...await Promise.all(ids.map(async id => land.make({ admin: admin.at, at: await plotAt(id), id, sale: 2e8, rent: 4e6 })))))
assert.ok(await does([ann], say.initialize({ admin: ann.at, treasury: treasury.at, office: office.at, site: SITE })), 'a stranger set it up'); console.log('no    a stranger sets up the buildings')
ok('the book of buildings', await does([admin], say.initialize({ admin: admin.at, treasury: treasury.at, office: office.at, site: SITE })))
const lies = async a => (await ask('getAccountInfo', a, { encoding: 'base64', commitment: 'confirmed' })).value, config = readConfig(await lies(CONFIG)); assert.deepEqual([config.admin, config.treasury, config.office, config.site, config.paused], [admin.at, treasury.at, office.at, SITE, false]); assert.ok(await lies(COLLECTION))
// What is settled for good is heard first, and that takes some seconds.
for (let i = 0; i < 90; i++) { const { value } = await ask('getMultipleAccounts', await Promise.all(ids.map(id => plotAt(id))), { encoding: 'base64', commitment: 'finalized' }); if (value.every(Boolean)) break; await rest(1000) }

// ---- The office opens, and three show their wallets ----
const deeds = new Deeds({ registry, log, buildings }), village = new Office({ deeds }); await deeds.looks(); await buildings.looks(); assert.ok(deeds.known, 'the office does not know the land: ' + registry.why); assert.ok(buildings.ready, 'the office is not ready for buildings')
const people = { Ann: ann, Bob: bob, Cat: cat }, asks = (name, m) => { deeds.asked = []; return village.hears({ key: name[0].toLowerCase().repeat(32), ...m }, name, 'home of ' + name) }
for (const [name, p] of Object.entries(people)) { const { once, now } = await asks(name, { do: 'once' }), at = Math.round(now), a = await asks(name, { do: 'sign', once, at, page: PAGE, address: p.at, signature: base64(p.signs(new TextEncoder().encode(letter({ page: PAGE, address: p.at, once, at })))) }); assert.ok(!a.no, a.no) }
// A wallet signs for itself; where the office has to sign as well it does so later. Paper, wallet, sent, and how it ended.
const signs = (tx, p) => put(tx, p.at, p.signs(toSign(tx)))
const plays = async (name, ask) => {
  const { paper, no } = await asks(name, { do: 'paper', ask }); if (no) return no
  const s = await asks(name, { do: 'send', tx: base64(signs(bytes(paper.tx), people[name])) }); if (s.no) return s.no
  for (let i = 0; i < 240; i++, await rest(500)) { const { deed } = (await asks(name, { do: 'look' })).book.chain; if (deed?.how !== 'writing') return deed?.how }
  return 'never'
}
const brings = async (name, parts, ask) => { const data = await press(parts), of = Math.ceil(data.length / 3500); for (let i = 0; i < of; i++) await asks(name, { do: 'part', i, of, text: data.slice(i * 3500, i * 3500 + 3500) }); return plays(name, { do: 'build', plot: one.id, at: [0, 0], turn: 0, title: 'Hut', size: SIZE, ...ask }) }
const book = () => Object.entries(village.book.works)[0], calm = async () => { for (let i = 0; i < 120 && !buildings.all.every(w => w.whole === w.edition && (w.plot || !w.lies)); i++) { await rest(1000); await deeds.looks(); await buildings.looks() } return buildings.all.every(w => w.whole === w.edition && (w.plot || !w.lies)) }

// ---- And now the day ----
const SIZE = [6.4, 5, 5.4], HUT = [{ do: 'box', at: [0, -1, 0], size: [6, 1.1, 5], paint: 'blocks b8a98a' }, { do: 'box', at: [0, 0.1, 0], size: [5, 2.6, 4], paint: 'plaster fff6e0' }], MORE = [...HUT, { do: 'ball', at: [2.5, 0.5, 1.9], r: 0.3, paint: 'leaf 5f9a57' }], cost = builds(weigh(HUT, SIZE).parts)
no('building on land of somebody else', await brings('Ann', HUT, { price: cost }), 'not yours')
ok('Ann buys the land', await plays('Ann', { do: 'buy', plot: one.id, price: (await asks('Ann', { do: 'look' })).book.plots[one.id].sale, turn: 0 }), 'done')
let had = await purse(ann), income = await purse(treasury)
ok('and builds a hut on it', await brings('Ann', HUT, { price: cost }), 'done'); assert.equal(await purse(treasury) - income, cost, 'the purse of the game got another sum'); console.log('ok    the game got its price and nothing else; beside it lie', (had - await purse(ann) - cost) / 1e9, 'SOL')
const [work, w] = book(), { asset } = w, record = async () => readRecord(await lies(await recordAt(asset)), asset)
ok('its pieces come to the chain', await calm(), true); let r = await record(), d = await readDesign(await lies(await designAt(asset, 1)), asset, 1)
assert.equal(base64(d.bytes), await press(HUT)); assert.equal(ownerOf(await lies(asset)), ann.at); assert.deepEqual([r.maker, r.edition, r.whole, r.place.plot, r.place.title], [ann.at, 1, 1, one.id, 'Hut'])
const proves = async () => { const it = (await asks('Ann', { do: 'works', plot: one.id })).standing.find(x => x.asset === asset); return (await checks({ ...it, plot: one.id }, it.data, (u, o) => fetch(url, o))).how }
ok('the button in the game finds it piece for piece', await proves(), 'same')
ok('Ann moves it', await plays('Ann', { do: 'move', work, plot: one.id, at: [0.5, 0.5], turn: 2, title: 'Hut by the gate' }), 'done'); r = await record(); assert.deepEqual([r.place.at, r.place.turn, r.place.title], [[500, 500], 2, 'Hut by the gate'])
no('Bob changes it', await plays('Bob', { do: 'move', work, plot: one.id, at: [0, 0], turn: 0, title: 'Mine' }), 'not yours')
ok('Ann puts Bob on the list', await plays('Ann', { do: 'editors', work, editors: [bob.at] }), 'done'); assert.deepEqual((await record()).editors, [bob.at])
had = await purse(bob); const dear = changes(weigh(HUT, SIZE).parts, weigh(MORE, SIZE).parts)
ok('Bob builds something on to it', await brings('Bob', MORE, { work, price: dear, title: 'Hut with a bush' }), 'done'); ok('and that comes to the chain', await calm(), true); r = await record(); assert.deepEqual([r.edition, r.whole, r.maker], [2, 2, ann.at]); assert.equal(await lies(await designAt(asset, 1)), null, 'the old design is still there'); ok('which the button finds as well', await proves(), 'same')
no('Bob packs it away', await plays('Bob', { do: 'move', work, plot: null }), 'not yours'); no('Cat changes it', await plays('Cat', { do: 'move', work, plot: one.id, at: [0, 0], turn: 0, title: 'Mine' }), 'not yours'); no('Bob takes it down', await plays('Bob', { do: 'scrap', work }), 'not yours')
ok('the land goes to Cat', await plays('Ann', { do: 'give', plot: one.id, to: cat.at, turn: (await asks('Ann', { do: 'look' })).book.plots[one.id].turn }), 'done'); ok('and the office packs the hut away', await calm(), true); assert.equal((await record()).place.plot, null); assert.equal(book()[1].by, ann.at); assert.equal(ownerOf(await lies(asset)), ann.at)
// The office begins anew with nothing but its key, and finds on the chain what was built.
const late = new Buildings({ chain, key, log }), again = new Office({ deeds: new Deeds({ registry: new Registry({ ids, chain }), log, buildings: late }) }); await again.deeds.looks(); await late.looks(); await late.finds(); const found = Object.values(again.book.works)[0]; assert.deepEqual([found?.asset, found?.by, found?.data], [asset, ann.at, await press(MORE)]); console.log('ok    an office without its book finds it again')
had = await purse(ann); const bobs = await purse(bob)
ok('Ann takes it down', await plays('Ann', { do: 'scrap', work }), 'done'); assert.ok(await purse(ann) > had, 'nothing came back'); assert.ok(await purse(bob) > bobs, 'Bob did not get back what he had laid down'); assert.equal(await lies(await recordAt(asset)), null); assert.equal(await lies(await designAt(asset, 2)), null)
console.log('ok    everybody has back what lay there:', (await purse(ann) - had) / 1e9, 'and', (await purse(bob) - bobs) / 1e9, 'SOL'); console.log('The day is over.'); process.exit(0)
