// The contract of the special clothes on the made-up Devnet (devnet.js), as far as players use it, with its rules in its order.
// `net.pieces`: { id: { price, sale, most, sold } }; `net.owned`: 'id wallet' -> serial; `net.shut`: the shop is paused.
import { createHash } from 'node:crypto'
import { base64, unbase58 } from '../src/game/chain.js'
import { SYSTEM } from '../src/game/pot.js'
import { PROGRAM, SHOP, ownedAt, pieceAt, readWare } from '../src/game/wares.js'
import { SPECIAL } from '../src/character/looks.js'
import { devnet } from './devnet.js'

const small = (n, size) => Array.from({ length: size }, (_, i) => Math.floor(n / 256 ** i) % 256), head = (name, ...d) => [...createHash('sha256').update('account:' + name).digest().subarray(0, 8), 1, 255, ...d], word = id => [...Buffer.from(id.padEnd(16, '\0'))], key = a => [...unbase58(a)]
const no = Custom => { throw { InstructionError: [0, { Custom }] } }
export const DEPOSIT = 2575 * (62 + 128)

export async function stylenet({ wallets, pieces, ...more }) {
  const net = await devnet({ rich: wallets, ...more }), old = net.account, where = {}, lies = d => ({ owner: PROGRAM, lamports: 2575 * (128 + d.length), executable: false, data: [base64(Uint8Array.from(d)), 'base64'] })
  net.pieces = pieces ?? Object.fromEntries(Object.keys(SPECIAL).map(id => [id, { price: 5e7, sale: true, most: 50, sold: 6 }])); net.owned = new Map(); net.shut = false
  for (const id of Object.keys(SPECIAL)) { where[await pieceAt(id)] = { piece: id }; for (const w of wallets) where[await ownedAt(id, w)] = { id, w } }
  net.account = (a, firm) => {
    if (a in net.odd) return net.odd[a]
    if (a === SHOP) return lies(head('Config', net.shut ? 1 : 0, ...key(net.ADMIN), ...key(SYSTEM), ...key(net.TREASURY)))
    const it = where[a]; if (!it) return old(a, firm)
    const p = net.pieces[it.piece], n = net.owned.get(it.id + ' ' + it.w)
    return p ? lies(head('Piece', ...word(it.piece), ...small(p.price, 8), p.sale ? 1 : 0, ...small(p.most, 4), ...small(p.sold, 4))) : n ? lies(head('Owned', ...word(it.id), ...key(it.w), ...small(n, 4))) : null
  }
  net.rules = tx => {
    const d = readWare(tx), money = net.has.get(d.who); if (!d) no(6000)
    if (d.do === 'buy') {
      const id = where[d.piece].piece, p = net.pieces[id], mine = id + ' ' + d.who
      if (net.shut) no(6001); if (net.owned.has(mine)) no(0); if (!p.sale) no(6005); if (p.sold >= p.most) no(6006); if (p.price > d.most) no(6007); if (money < p.price + DEPOSIT + 5000) no(1)
      net.has.set(d.who, money - p.price - DEPOSIT - 5000); net.has.set(d.treasury, net.has.get(d.treasury) + p.price); net.owned.set(mine, ++p.sold)
    } else {
      const { id, w } = where[d.owned], n = net.owned.get(id + ' ' + w); if (!n) no(3012); if (net.owned.has(id + ' ' + d.to)) no(0); if (!net.has.has(d.to)) no(6010)
      net.owned.delete(id + ' ' + w); net.owned.set(id + ' ' + d.to, n)
    }
    net.base++
  }
  return net
}
