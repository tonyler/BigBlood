// The contract of the buildings on the made-up Devnet (devnet.js), as the real one does it (contracts/building), with its numbers.
//   net.tokens      { asset: owner }, null is burned
//   net.records     { asset: { maker, made, changed, turn, edition, whole, paid, plan, place, of, editors } }
//   net.designs     { address: { asset, edition, payer, plan, raw } }
import { createHash } from 'node:crypto'
import { base58, base64, unbase58 } from '../src/game/chain.js'
import { COLLECTION, CONFIG, CORE, PROGRAM, assetAt, designAt, recordAt, say } from '../src/game/buildings.js'

const hex = b => Buffer.from(b).toString('hex'), unhex = h => [...Buffer.from(h, 'hex')], u32 = n => [...new Uint8Array(new Uint32Array([n]).buffer)], u64 = n => [...new Uint8Array(new BigUint64Array([BigInt(n)]).buffer)], key = a => a ? [...unbase58(a)] : Array(32).fill(0)
const PLAN = { print: '00'.repeat(32), length: 1, size: [1, 1, 1] }, A = COLLECTION, SPOT = { plot: null, at: [0, 0], turn: 0, title: 'x' }, any = { by: A, who: A, office: A, purse: A, land: A, asset: A, record: A, design: A, maker: A, turn: 0, sum: 1e6, id: '00'.repeat(16), place: SPOT, plan: PLAN, editors: [], offset: 0, bytes: new Uint8Array(1) }
// What each step is called, from how the page says it.
const NAMES = Object.fromEntries(['build', 'rebuild', 'alter', 'editors', 'scrap', 'pack', 'seal', 'sweep', 'write'].map(n => [hex(say[n](any).data.subarray(0, 8)), n]))
const no = Custom => { throw { InstructionError: [0, { Custom }] } }, need = (ok, n) => { if (!ok) no(6000 + n) }
export const rent = bytes => (128 + bytes) * 2575

export function masons(net, { office, treasury }) {
  Object.assign(net, { tokens: {}, records: {}, designs: {}, spots: {}, office, site: 'https://example.org/building/' })
  const words = s => [...u32(Buffer.byteLength(s)), ...Buffer.from(s)], lies = (kind, ...d) => ({ owner: PROGRAM, lamports: 1, executable: false, data: [base64(Uint8Array.from([...unhex(kind), 1, 255, ...d.flat()])), 'base64'] }), full = (a, n) => { const b = Buffer.alloc(n); b.set(Buffer.from(a.data[0], 'base64')); return { ...a, data: [b.toString('base64'), 'base64'] } }
  const plan = p => [...unhex(p.print), ...u32(p.length), ...p.size.flatMap(u32)], i32 = n => u32(n >>> 0)
  net.building = a => {
    if (a === CONFIG) return net.office && full(lies('9b0caae01efacc82', net.paused ? 1 : 0, key(A), key(), key(treasury), key(net.office), words(net.site)), 239)
    if (a in net.tokens) { const o = net.tokens[a]; return { owner: CORE, lamports: 1, executable: false, data: [base64(Uint8Array.from(o ? [1, ...key(o), ...Array(200).fill(0)] : [0])), 'base64'] } }
    const d = net.designs[a]; if (d) return lies('d4cb17d30dcd1936', key(d.asset), u32(d.edition), key(d.payer), plan(d.plan), [...d.raw])
    const asset = net.spots[a], r = net.records[asset]
    return r ? full(lies('fee975fc4ca6928b', key(asset), key(r.maker), u64(r.made), u64(r.changed), u64(r.turn), u32(r.edition), u32(r.whole), u64(r.paid), plan(r.plan), [...Buffer.from((r.place.plot ?? '').padEnd(16, '\0'))], ...r.place.at.map(i32), r.place.turn, words(r.place.title), key(r.of), u32(r.editors.length), r.editors.flatMap(key)), 643) : undefined
  }
  net.kin = () => Object.keys(net.records).map(a => ({ pubkey: a, account: { data: [base64(Uint8Array.from(key(a))), 'base64'] } }))
  // One step of it; `by`: who pays for the transaction. Answers false if it is none of ours.
  net.lays = async ({ program, keys, data }, signers) => {
    if (program !== PROGRAM) return false
    const does = NAMES[hex(data.subarray(0, 8))], a = keys.map(k => k.address), v = new DataView(data.buffer, data.byteOffset), now = net.now; let i = 8
    const take = n => data.subarray(i, i += n), n32 = () => { take(4); return v.getUint32(i - 4, true) }, s32 = () => { take(4); return v.getInt32(i - 4, true) }, n64 = () => { take(8); return Number(v.getBigUint64(i - 8, true)) }, plot = () => Buffer.from(take(16)).toString().replace(/\0+$/, '') || null
    const place = () => ({ plot: plot(), at: [s32(), s32()], turn: take(1)[0], title: Buffer.from(take(n32())).toString() }), design = () => ({ print: hex(take(32)), length: n32(), size: [n32(), n32(), n32()] })
    const signs = n => need(signers.includes(a[n]), 0), has = a => net.has.get(a) ?? 0, pays = (from, to, sum) => { if (has(from) < sum) no(1); net.has.set(from, has(from) - sum); if (to) net.has.set(to, has(to) + sum) }
    const holds = id => { const p = net.plots[id]; return p.guest && p.until > now ? p.guest : p.owner }
    const may = (r, asset, by, to, land) => { const owner = net.tokens[asset]; need(by === owner || r.of === owner && r.editors.includes(by), 0); need(by === owner || r.place.plot && to.plot === r.place.plot, 0); if (land === PROGRAM) need(!to.plot, 3); else need(net.at[to.plot] === land && holds(to.plot) === owner, 3) }
    const turns = (r, turn) => { need(r.turn === turn, 2); r.turn++; r.changed = now }, back = (at, to) => { const d = net.designs[at]; need(d && d.payer === to, 12); net.has.set(to, has(to) + rent(126 + d.plan.length)); delete net.designs[at] }
    const opens = (at, asset, edition, by, p, sum) => { net.designs[at] = { asset, edition, payer: by, plan: p, raw: new Uint8Array(0) }; pays(by, treasury, sum); pays(by, net.office, (Math.ceil(p.length / 900) + 4) * 5000); pays(by, null, rent(126 + p.length)) }
    const clears = async (asset, r, by, whole, wholeBack, open, openBack) => { need((whole !== PROGRAM) === !!r.whole && (open !== PROGRAM) === (r.edition !== r.whole), 10); if (r.whole) back(whole, wholeBack); if (r.edition !== r.whole) back(open, openBack); net.has.set(by, has(by) + rent(643)); delete net.records[asset] }
    if (does === 'build') {
      const [, land, , asset, record, at, by, , purse] = a, id = hex(take(16)), to = place(), p = design(), sum = n64(); signs(6); signs(7)
      if (net.tokens[asset] !== undefined) no(0); need(asset === await assetAt(id) && record === await recordAt(asset) && at === await designAt(asset, 1), 11); need(!net.paused, 1); need(a[7] === net.office && purse === treasury, 13); need(net.at[to.plot] === land && holds(to.plot) === by, 3); need(sum >= 1e6 && sum <= 5e9, 4)
      opens(at, asset, 1, by, p, sum); pays(by, null, 1.5e6 + rent(643) + rent(600)); net.tokens[asset] = by; net.spots[record] = asset; net.records[asset] = { maker: by, made: now, changed: now, turn: 1, edition: 1, whole: 0, paid: sum, plan: p, place: to, of: by, editors: [] }
    } else if (does === 'rebuild') {
      const [, land, , asset, , at, stale, staleBack, by, , purse] = a, r = net.records[asset], turn = n64(), to = place(), p = design(), sum = n64(); signs(8); signs(9)
      need(!net.paused, 1); need(a[9] === net.office && purse === treasury, 13); need(sum >= 1e6 && sum <= 5e9, 4); may(r, asset, by, to, land); turns(r, turn); need((stale !== PROGRAM) === (r.edition !== r.whole), 10)
      if (stale !== PROGRAM) back(stale, staleBack); r.edition++; need(at === await designAt(asset, r.edition), 11); opens(at, asset, r.edition, by, p, sum); Object.assign(r, { plan: p, place: to, paid: r.paid + sum })
    } else if (does === 'alter') { const [, land, , asset, , by] = a, r = net.records[asset], turn = n64(), to = place(); signs(5); signs(6); need(a[6] === net.office, 13); may(r, asset, by, to, land); turns(r, turn); r.place = to }
    else if (does === 'editors') { const [asset, , by] = a, r = net.records[asset], turn = n64(), list = Array.from({ length: n32() }, () => base58(take(32))); signs(2); need(net.tokens[asset] === by, 0); need(list.length <= 8 && !list.includes(by) && new Set(list).size === list.length, 8); turns(r, turn); Object.assign(r, { of: by, editors: list }) }
    else if (does === 'scrap') { const [, asset, , whole, wholeBack, open, openBack, by] = a, r = net.records[asset]; signs(7); need(net.tokens[asset] === by, 0); turns(r, n64()); net.tokens[asset] = null; await clears(asset, r, by, whole, wholeBack, open, openBack) }
    else if (does === 'sweep') { const [, asset, , whole, wholeBack, open, openBack, , maker] = a, r = net.records[asset]; need(net.tokens[asset] === null, 0); need(maker === r.maker, 12); await clears(asset, r, maker, whole, wholeBack, open, openBack) }
    else if (does === 'pack') { const [, land, , asset] = a, r = net.records[asset], owner = net.tokens[asset], p = net.plots[r.place.plot]; need(p && net.at[r.place.plot] === land, 3); need(p.owner !== owner && !(p.guest === owner && now < p.until), 15); turns(r, r.turn); r.place = { ...r.place, plot: null } }
    else if (does === 'write') {
      const [, record, at, by] = a, d = net.designs[at], r = net.records[net.spots[record]], offset = n32(), part = take(n32()), end = offset + part.length; signs(3); need(by === net.office, 0); if (!d) no(3012); need(r.edition === d.edition && r.whole !== d.edition, 10); need(end <= d.plan.length, 5)
      if (end > d.raw.length + 10240) no(6014); if (end > d.raw.length) { const more = new Uint8Array(end); more.set(d.raw); d.raw = more } d.raw.set(part, offset)
    } else if (does === 'seal') {
      const [record, at, old, oldBack] = a, d = net.designs[at], r = net.records[net.spots[record]]; if (!d) no(3012); need(r.edition === d.edition && r.whole !== d.edition, 10); need(d.raw.length === d.plan.length && createHash('sha256').update(d.raw).digest('hex') === d.plan.print, 9); need((old !== PROGRAM) === !!r.whole, 10)
      if (r.whole) back(old, oldBack); r.whole = r.edition; turns(r, r.turn)
    } else throw Error('no such step')
    net.base++; return true
  }
}
