import { createPrivateKey, createPublicKey, generateKeyPairSync, sign as put } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { base58, base64, bytes as unbase64 } from '../src/game/chain.js'
import { SYSTEM, sign, signers, toSign, transaction } from '../src/game/pot.js'
import { CONFIG, PROGRAM, agreed, assetAt, deedOf, designAt, edits, isBurned, lays, ownerOf, parts, placeOf, planOf, readConfig, readDesign, readRecord, recordAt, say, standsAt } from '../src/game/buildings.js'
import { triangles, unfold, weigh } from '../src/game/works.js'
import { plot } from '../src/game/land.js'
import { plotAt } from '../src/game/deeds.js'
import { Patience } from './solana.js'

// Every building is an NFT on Solana (contracts/building), and the chain has the say about it: whose it is, where it stands,
// how it looks, who may change it. Here the book of the office is kept as the chain is: each building is looked at now and then, and
// at once after a deed. The office has a key of its own. With it alone nobody can build, change or take anything: a building
// changes only with the signature of whoever may change it, and the office signs beside it that the pieces were read and there is
// room. Then it brings the design to the chain, piece by piece, paid for by whoever built; and it packs away what stands on land
// that its owner has no more, and sweeps up what was burned. Both anybody may.
//
// What was built stands as soon as Solana has the record of it. Its design may still be on its way then: until it is complete there
// the office alone has it, so it is in the book before the deed is sent (`orders`).
const LOOKS = 15, TOGETHER = 48                               // seconds between two looks, and how many buildings are looked at each time
const BOTH = 12, ROUNDS = 40                                  // parts of a design on their way at once, and how often it is tried before the next look
const AGAIN = 120, LOST = 600                                 // seconds: before something that failed is tried again, and after which a signed deed will never come
const LEAST = 1e6, TIRED = 5e6                                // lamports: what stays in a wallet, and below which the office needs some
const DOES = new Set(['build', 'move', 'editors', 'scrap'])
const hex = b => Buffer.from(b).toString('hex')
const none = a => a === null || a.owner === SYSTEM && a.data[0] === ''
const addressOf = key => base58(createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(12))

// The key of the office: made on the first start, and never anywhere but in this file. Without a folder it lasts as long as the process.
export function keyIn(folder) {
  const file = folder && join(folder, 'office-key.pem')
  if (file) try { return createPrivateKey(readFileSync(file, 'utf8')) } catch (e) { if (e.code !== 'ENOENT') throw Error('the key of the office cannot be read: ' + (e.code ?? 'it is none')) }
  const { privateKey } = generateKeyPairSync('ed25519')
  // Of two that start at once the first one writes, and the other reads that.
  if (file) try { writeFileSync(file, privateKey.export({ format: 'pem', type: 'pkcs8' }), { mode: 0o600, flag: 'wx' }) } catch (e) { if (e.code === 'EEXIST') return keyIn(folder); throw Error('the key of the office cannot be written: ' + e.code) }
  return privateKey
}

export class Buildings {
  #key; #rest; #turn = 0; #bringing = new Set(); #told = new Map(); #slots = new Map(); #looking = null
  // `office`: whose book it is (land.js). `page`: where the game is played, for what the tokens say about themselves.
  constructor({ chain, key, page = 'https://tonyler.github.io/BigBlood/', clock = () => Date.now() / 1000, log = () => {} }) {
    Object.assign(this, { chain, page, clock, log, me: addressOf(key), office: null, config: null, purse: 0, rate: null, at: -Infinity }); this.#key = key; this.#rest = new Patience(clock)
  }
  starts() {
    this.looks(); this.finds(); this.timer = setInterval(() => this.looks(), LOOKS * 1000); this.timer.unref()
    this.seeks = setInterval(() => this.finds(), 3600e3); this.seeks.unref(); return this
  }
  get book() { return this.office.book }
  get all() { return Object.values(this.book.works).filter(w => w.asset) }
  of(asset) { return this.book.nft(asset)?.[1] ?? null }
  // Is it this office that the contract knows, and was it heard lately?
  get ready() { return !!this.config && this.config.office === this.me && !!this.rate && this.clock() - this.at < 60 }
  shows() { return { ready: this.ready, ...this.config?.paused && { paused: 1 }, ...this.rate && { rate: this.rate } } }
  health() { return { ready: this.ready, key: this.me, purse: this.purse >= TIRED ? 'enough' : 'low', nfts: this.all.length, writing: this.all.filter(w => w.whole !== w.edition).length, ...this.#rest.why && { trouble: this.#rest.why } } }
  // The same trouble is said once an hour.
  #says(what) { const now = this.clock(); if (now - (this.#told.get(what) ?? -Infinity) > 3600) { if (this.#told.size > 200) this.#told.clear(); this.#told.set(what, now); this.log('trouble', 'buildings: ' + what) } }

  // ---- Looking ----
  looks() { return this.#looking ??= this.#looks().finally(() => { this.#looking = null }) }
  async #looks() {
    // Who stands where depends on whose the land is, so that is heard first.
    if (this.#rest.rests || this.office.deeds && !this.office.deeds.last) return
    const all = [...new Set([...this.all.map(w => w.asset), ...Object.values(this.book.orders).filter(o => o.asset).map(o => o.asset)])], from = this.#turn < all.length ? this.#turn : 0, some = all.slice(from, from + TOGETHER)
    this.#turn = from + TOGETHER
    try { await this.sees(some); this.#rest.fine() } catch (e) { if (e.message !== 'behind') { this.#rest.fails(e); this.#says('the chain does not answer: ' + e.message) } return }
    for (const [key, o] of Object.entries(this.book.orders)) if (this.clock() - o.time > LOST) { delete this.book.orders[key]; this.book.n++; this.office.keeps() }
    for (const w of this.all) if (w.whole !== w.edition) this.brings(w.asset)
    this.clears()
  }
  // Asks for these, and puts them into the book as they are.
  async sees(assets) {
    const at = this.clock()
    if (!this.rate) { const [nothing, more] = await Promise.all([this.chain.rent(0), this.chain.rent(1000)]); this.rate = { none: nothing, byte: (more - nothing) / 1000 } }
    const records = await Promise.all(assets.map(a => recordAt(a))), { slot, all: [config, purse, ...lies] } = await this.chain.accounts([CONFIG, this.me, ...assets.flatMap((a, i) => [a, records[i]])]), c = readConfig(config)
    if (!c) { this.config = null; throw Error(none(config) ? 'there is no contract' : 'odd contract') }
    if (c.office !== this.me) this.#says(`the contract knows another office than ${this.me}`)
    Object.assign(this, { config: c, purse: purse?.lamports ?? 0, at })
    if (this.purse < TIRED) this.#says(`the office ${this.me} has hardly any SOL left for its errands`)
    let changed = false
    for (const [i, asset] of assets.entries()) if (!(slot < this.#slots.get(asset))) { this.#slots.set(asset, slot); changed = await this.#takes(asset, lies[2 * i], lies[2 * i + 1]) || changed }
    if (changed) this.office.stood()
    return slot
  }
  async #takes(asset, token, lies) {
    const { book } = this, had = book.nft(asset), record = readRecord(lies, asset), owner = ownerOf(token), n = book.n
    if (none(lies)) {
      // Gone for good is only what is settled as gone.
      if (!had || !none((await this.chain.accounts([await recordAt(asset)], { settled: true })).all[0])) return false
      delete book.works[had[0]]; book.n++; this.log('land', `building ${asset} is gone`); return true
    }
    if (!record || !owner) {
      if (record && isBurned(token)) { this.#sweeps(asset, record); if (had) { delete book.works[had[0]]; book.n++; return true } }
      else this.#says(`${asset} cannot be read`)
      return false
    }
    const w = had?.[1], { edition, whole, turn, plan, maker, made } = record, orders = Object.entries(book.orders).filter(([, o]) => o.asset === asset)
    // What is there has come, and what was signed before it never will.
    const done = () => { for (const [key, o] of orders) if (o.edition <= edition) { delete book.orders[key]; book.n++ } }
    if (w && w.turn === turn && w.by === owner && w.print === plan.print) { if (w.whole !== whole) { w.whole = whole; book.n++ } done(); return book.n !== n }
    const look = w?.print === plan.print ? w : orders.map(o => o[1]).find(o => o.print === plan.print) ?? await this.#reads(asset, edition, plan)
    if (!look) { this.#says(`the design of ${asset} is nowhere`); return false }
    const { plot: lies_, ...place } = standsAt(record.place), { data, many, walls } = look
    book.sets({
      asset, by: owner, ...place, lies: lies_, size: plan.size.map(v => v / 1000), data, many, walls, print: plan.print, turns: turn, edition, whole, maker, made,
      editors: record.editorsOf === owner ? record.editors : [], ...w?.away && w.print === plan.print && { away: 1 }
    }, this.#now())
    done(); return true
  }
  // For whoever holds which land the clock of the office counts.
  #now() { const { deeds } = this.office; return deeds ? deeds.when ?? 0 : this.clock() }
  // A design the book does not know, off the chain: weighed like any other, for the chain keeps whatever was signed.
  async #reads(asset, edition, plan) {
    const { all: [lies] } = await this.chain.accounts([await designAt(asset, edition)]), d = await readDesign(lies, asset, edition)
    if (!d?.bytes || d.plan.print !== plan.print) return null
    try {
      const data = base64(d.bytes), room = triangles([0, 0, 1e3, 1e3]), made = weigh(await unfold(data), plan.size.map(v => v / 1000), room, room)
      return made.wrong.length ? null : { data, many: made.triangles, walls: made.solids }
    } catch { return null }
  }
  // Buildings the book has never heard of: after a book was lost, or when one came here in another way.
  async finds() {
    try {
      const all = (await this.chain.kin(PROGRAM, 'fee975fc4ca6928b', 10)).filter(a => !this.book.nft(a))
      for (let i = 0; i < all.length; i += TOGETHER) { await this.sees(all.slice(i, i + TOGETHER)); await this.chain.sleep(1) }
    } catch (e) { this.#says('the list of all: ' + e.message) }
  }

  // ---- A deed ----
  // `o`: { do, as, editors } and what is to stand there, `work` and `had` as in the book, `sum`. `who` is allowed to, as far as the book
  // knows. Answers { tx, sum, until, step, facts, asset, edition, turn }, or in one word why not. `facts`: what the page needs beside what it knows, to make the same step itself.
  async paper(who, o) {
    if (!DOES.has(o.do)) return 'nonsense'
    if (!this.ready) return 'not known'
    if (this.config.paused && o.do === 'build') return 'paused'
    const { treasury: purse, office } = this.config, { had, work } = o
    try {
      let ask, sum = 0, room = 0
      const plan = o.do === 'build' ? await planOf(work.data, work.size) : null, place = work && placeOf(work)
      if (!had) {
        const id = hex(crypto.getRandomValues(new Uint8Array(16)))
        ask = { do: 'build', who, office, purse, id, place, plan, sum: o.sum }; sum = o.sum; room = lays(plan.length, this.rate, true)
      } else {
        // As it is at this moment, or else nothing is signed.
        const { asset } = had, two = had.whole !== had.edition, { all: [token, lies, whole, open] } = await this.chain.accounts([asset, await recordAt(asset), ...had.whole ? [await designAt(asset, had.whole)] : [CONFIG], ...two ? [await designAt(asset, had.edition)] : []])
        const r = readRecord(lies, asset), owner = ownerOf(token)
        if (!r || !owner) return 'not known'
        if (r.turn !== had.turns || owner !== had.by || r.edition !== had.edition || r.whole !== had.whole) { await this.sees([asset]); return 'changed' }
        if (!(o.do === 'build' || o.do === 'move' ? edits(r, owner, who) : who === owner)) return 'not yours'
        const back = async (a, n) => n ? (await readDesign(a, asset, n))?.payer ?? null : null, facts = { asset, turn: r.turn, edition: r.edition }, paid = await back(whole, r.whole), late = two ? await back(open, r.edition) : null
        if (r.whole && !paid || two && !late) return 'not known'
        if (o.do === 'build') { ask = { do: 'rebuild', who, office, purse, ...facts, stale: late, place, plan, sum: o.sum }; sum = o.sum; room = lays(plan.length, this.rate, false) }
        else if (o.do === 'move') ask = { do: 'alter', who, office, ...facts, place }
        else if (o.do === 'editors') ask = { do: 'editors', who, ...facts, editors: o.editors }
        else ask = { do: 'scrap', who, ...facts, wholeEdition: r.whole, whole: paid, open: late }
      }
      const step = await deedOf(ask), { all: [mine] } = await this.chain.accounts([who])
      if (!mine || mine.lamports < sum + room + LEAST) return 'poor'
      if (mine.owner !== SYSTEM || mine.executable || mine.data[0] !== '') return 'no wallet'
      const { blockhash, until } = await this.chain.newest(), { place: a, plan: b, editors: c, ...facts } = ask, asset = had?.asset ?? await assetAt(ask.id)
      return { tx: base64(transaction({ payer: who, steps: [step], blockhash })), sum, until, step, facts, asset, edition: o.do === 'build' ? (had?.edition ?? 0) + 1 : 0, turn: had?.turns ?? 0 }
    } catch (e) { this.#says('a paper: ' + e.message); return 'not known' }
  }
  // Is it still just that step? Then the office signs beside the player, if it has to. Null if not.
  signs(tx, step, who) { return agreed(tx, step, who) && this.#puts(tx) }
  #puts(tx) { return signers(tx).includes(this.me) ? sign(tx, this.me, put(null, toSign(tx), this.#key)) : tx }
  // After a deed: waits until the book has it, and answers whether it does.
  async ends({ asset, turn }, slot = 0) {
    for (let i = 0; i < 10; i++) {
      const seen = await this.sees([asset]).catch(() => 0), w = this.of(asset)
      if (seen >= slot && (w ? w.turns > turn : turn > 0)) { if (w && w.whole !== w.edition) this.brings(asset); this.clears(); return true }
      await this.chain.sleep(1.5)
    }
    return false
  }

  // ---- Errands of the office ----
  async #goes(step) {
    const { blockhash, until } = await this.chain.newest()
    return this.chain.send(this.#puts(transaction({ payer: this.me, steps: [step], blockhash })), until)
  }
  // Brings the design to the chain, where it goes on after a stop. Nothing there is trusted: every part is compared. An account
  // grows by 10,240 bytes at most in one step, so its end is pushed on by one part after the other, and the rest comes together.
  async brings(asset) {
    if (this.#bringing.has(asset) || this.#bringing.size > 3) return
    this.#bringing.add(asset)
    try {
      for (let i = 0; i < ROUNDS; i++) {
        const w = this.of(asset); if (!w || w.whole === w.edition) return
        const design = await designAt(asset, w.edition), record = await recordAt(asset), old = w.whole ? await designAt(asset, w.whole) : null, { all: [lies, before] } = await this.chain.accounts([design, ...old ? [old] : []]), d = await readDesign(lies, asset, w.edition)
        if (!d) { await this.sees([asset]); await this.chain.sleep(2); continue }
        const want = unbase64(w.data), there = d.raw.length
        if (d.plan.print !== w.print) return void await this.sees([asset])
        let ends
        if (d.bytes) {
          const back = old ? (await readDesign(before, asset, w.whole))?.payer : null
          if (old && !back) throw Error('the old design cannot be read')
          if (this.office.deeds?.signing(asset)) { await this.chain.sleep(3); continue }
          ends = [await this.#goes(say.seal({ by: this.me, record, design, old: old && { at: old, back } }))]
          if (ends[0].how === 'done') { await this.ends({ asset, turn: w.turns }, ends[0].slot); this.log('land', `the design of ${asset} is whole on the chain`); return }
        } else {
          const open = parts(want).filter(p => p.offset + p.bytes.length > there || !p.bytes.every((b, k) => b === d.raw[p.offset + k])), grows = open.findLast(p => p.offset + p.bytes.length > there && p.offset + p.bytes.length <= there + 10240)
          ends = await Promise.all([...open.filter(p => p.offset + p.bytes.length <= there).slice(0, BOTH), ...grows ? [grows] : []].map(p => this.#goes(say.write({ office: this.me, record, design, ...p }))))
        }
        const no = ends.find(e => e.how === 'refused'); if (no) { await this.sees([asset]); if (this.of(asset)?.turns === w.turns) throw Error(JSON.stringify(no.err)) }
      }
    } catch (e) { this.#says(`the design of ${asset}: ${e.message}`) } finally { this.#bringing.delete(asset) }
  }
  // What lies on land its owner has lost is packed away on the chain too.
  clears() {
    const { deeds } = this.office; if (deeds && !deeds.known) return
    for (const w of this.all) {
      if (!w.lies || w.plot) continue
      const s = this.book.at(w.lies, this.#now())
      if (s.owner === w.by || s.guest === w.by) { if (!w.away && !this.book.space({ ...w, plot: w.lies }, this.book.nft(w.asset)[0])) { this.book.sets(w, this.#now()); this.office.stood() } continue }
      this.#once('pack ' + w.asset, async () => { await this.#goes(say.pack({ by: this.me, land: await plotAt(w.lies), asset: w.asset, record: await recordAt(w.asset) })); await this.sees([w.asset]) })
    }
  }
  #sweeps(asset, r) {
    this.#once('sweep ' + asset, async () => {
      const at = await Promise.all([r.whole, r.edition === r.whole ? 0 : r.edition].map(n => n ? designAt(asset, n) : null)), { all } = await this.chain.accounts(at.map(a => a ?? CONFIG))
      const [whole, open] = await Promise.all(at.map(async (a, i) => a && { at: a, back: (await readDesign(all[i], asset, i ? r.edition : r.whole))?.payer }))
      await this.#goes(say.sweep({ by: this.me, maker: r.maker, asset, record: await recordAt(asset), whole, open }))
    })
  }
  // One such errand at a time, and not again for a while.
  #tried = new Map()
  #once(what, does) {
    const now = this.clock(); if (now - (this.#tried.get(what) ?? -Infinity) < AGAIN) return
    if (this.#tried.size > 500) this.#tried.clear()
    this.#tried.set(what, now); does().catch(e => this.#says(`${what}: ${e.message}`))
  }

  // ---- What a token says about itself ----
  // Wallets and shops ask for it: the address stands in the token. Answers whether that was one of ours.
  hand(q, a) {
    const name = /^\/valley\/building\/([1-9A-HJ-NP-Za-km-z]{32,44}|collection)\.json$/.exec(q.url?.split('?')[0])?.[1]; if (!name || !['GET', 'HEAD'].includes(q.method)) return false
    const it = name === 'collection' ? { name: 'Sunvale buildings', description: 'Everything players have built in the village of Sunvale. Each one is theirs, and its whole design is on Solana.' } : this.says(name)
    const head = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff', 'cache-control': 'public, max-age=60' }
    a.writeHead(it ? 200 : 404, head).end(q.method === 'HEAD' ? '' : JSON.stringify(it ? { ...it, image: this.page + 'title.webp', external_url: this.page } : {})); return true
  }
  says(asset) {
    const w = this.of(asset); if (!w) return null
    const [wide, high, deep] = w.size, trait = (trait_type, value) => ({ trait_type, value }), land = plot(w.lies)
    return {
      name: w.title, description: `A building in the village of Sunvale, ${wide} m wide, ${deep} m deep and ${high} m high. Its whole design is on Solana, and so is who may change it.`,
      attributes: [trait('Plot', land?.name ?? 'Packed away'), trait('Width in metres', wide), trait('Height in metres', high), trait('Depth in metres', deep), trait('Edition', w.edition), trait('First built by', w.maker), trait('First built on', new Date(w.made * 1000).toISOString().slice(0, 10)), trait('Design SHA-256', w.print)]
    }
  }
}
// With the key in the folder that lasts.
export function buildings({ chain, folder, log = () => {}, ...more }) {
  try { return new Buildings({ chain, key: keyIn(folder), log, ...more }) } catch (e) { log('trouble', 'no buildings: ' + e.message); return null }
}
