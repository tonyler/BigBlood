import { CHAIN, DENOM, FAUCET, REST, RPC, UNIT, base64, bytes, sealed, sendDoc } from './game/chain.js'

// Keplr, or Huallet, which speaks the same language: who it is, a letter signed, a payment. Fetched only when
// somebody opens it. The wallet asks its owner every time, and no key ever comes here.
// What goes wrong is thrown as one word of land.js.
const HUAHUA = { coinDenom: 'HUAHUA', coinMinimalDenom: DENOM, coinDecimals: 6 }
const NET = {
  chainId: CHAIN, chainName: 'Chihuahua Testnet', rpc: RPC, rest: REST, isTestnet: true, bip44: { coinType: 118 },
  bech32Config: Object.fromEntries(Object.entries({ AccAddr: '', AccPub: 'pub', ValAddr: 'valoper', ValPub: 'valoperpub', ConsAddr: 'valcons', ConsPub: 'valconspub' }).map(([k, end]) => ['bech32Prefix' + k, 'chihuahua' + end])),
  currencies: [HUAHUA], stakeCurrency: HUAHUA, feeCurrencies: [{ ...HUAHUA, gasPriceStep: { low: 500, average: 750, high: 1000 } }], features: ['cosmwasm', 'ibc-transfer', 'ibc-go']
}
const QUIET = { preferNoSetFee: true, preferNoSetMemo: true }
const found = () => window.keplr ?? window.huallet
// It is put into the page a moment after the page itself.
export const there = async () => { for (let i = 0; i < 10 && !found(); i++) await new Promise(r => setTimeout(r, 100)); return !!found() }
const asks = async does => { try { return await does() } catch (e) { throw Error(/reject|denied|cancel/i.test(e?.message ?? '') ? 'refused' : 'wallet') } }
const reads = async (url, what) => {
  try {
    const a = await fetch(url, { signal: AbortSignal.timeout(12000), ...what && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(what) } })
    return a.ok || a.status === 404 ? await a.json() : null
  } catch { throw Error('away') }
}

export async function meets() {
  const w = found()
  if (!w) throw Error('no keplr')
  return asks(async () => { await w.experimentalSuggestChain(NET); await w.enable(CHAIN); const k = await w.getKey(CHAIN); return { w, address: k.bech32Address, key: k.pubKey } })
}
export async function signs(text) {
  const { w, address } = await meets(), s = await asks(() => w.signArbitrary(CHAIN, address, text))
  return { address, pubkey: s.pub_key.value, signature: s.signature }
}
export async function has(address) { const a = await reads(`${REST}/cosmos/bank/v1beta1/balances/${address}/by_denom?denom=${DENOM}`); return Math.floor(+(a?.balance?.amount ?? 0) / UNIT) }
// Test coins, as a present from the network.
export async function gift(address) { const a = await reads(FAUCET + '/api/claim', { address }); if (!a?.txhash) throw Error('no gift') }

// Pays an order of the land office. `sure(tx)` is told the payment's number before it leaves, so that it can be asked for again whatever happens.
export async function pays({ from, to, amount, memo }, sure) {
  const { w, address, key } = await meets()
  if (address !== from) throw Error('other wallet')
  const { account } = await reads(`${REST}/cosmos/auth/v1beta1/accounts/${from}`)
  if (!account) throw Error('no coins')
  const about = { from, to, amount, memo, number: account.account_number, sequence: account.sequence }
  const [tried, params] = await Promise.all([reads(REST + '/cosmos/tx/v1beta1/simulate', { tx_bytes: base64(sealed(sendDoc({ ...about, gas: 0, fee: 0 }), key, new Uint8Array(64))) }), reads(REST + '/chihuahua/feeburn/params')])
  if (!tried?.gas_info) throw Error('no coins')
  // A payment needs a bit more than the trial says; the price of it is the least the network takes.
  const gas = Math.ceil(+tried.gas_info.gas_used * 1.6) + 30000, price = +(params?.params?.min_gas_prices?.find(c => c.denom === DENOM)?.amount ?? 500)
  const { signed, signature } = await asks(() => w.signAmino(CHAIN, from, sendDoc({ ...about, gas, fee: Math.ceil(gas * price) }), QUIET))
  const raw = sealed(signed, bytes(signature.pub_key.value), bytes(signature.signature)), tx = [...new Uint8Array(await crypto.subtle.digest('SHA-256', raw))].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase()
  sure(tx)
  const sent = await reads(REST + '/cosmos/tx/v1beta1/txs', { tx_bytes: base64(raw), mode: 'BROADCAST_MODE_SYNC' })
  if (sent?.tx_response?.code !== 0) { sure(null); throw Error(sent?.tx_response?.code === 5 ? 'no coins' : 'not sent') }
  return tx
}
